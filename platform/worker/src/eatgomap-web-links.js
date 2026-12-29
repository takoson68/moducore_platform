import { HttpError, json, readJson } from './response.js'
import { requireWebUser } from './eatgomap-partner.js'

function parseUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) throw new HttpError(422, 'INVALID_URL', '請輸入有效網址')
  const parts = value.trim().split(/\s+(?=https?:\/\/)/i)
  if (new Set(parts).size !== 1) throw new HttpError(422, 'INVALID_URL', '一次請貼上一個網址')
  value = parts[0]
  let url
  try { url = new URL(value.trim()) } catch { throw new HttpError(422, 'INVALID_URL', '請輸入有效網址') }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new HttpError(422, 'INVALID_URL', '只接受 HTTP／HTTPS 網址')
  url.hash = ''
  return { original: value.trim(), normalized: url.href, url }
}

function text(value, max) {
  if (value == null) return ''
  if (typeof value !== 'string' || value.trim().length > max) throw new HttpError(422, 'INVALID_TEXT', '文字超過長度限制')
  return value.trim()
}

function tags(value) {
  if (!Array.isArray(value) || value.length > 12) throw new HttpError(422, 'INVALID_TAGS', '標籤最多 12 個')
  const result = value.map(item => text(item, 24).replace(/^#+/, '').trim())
  if (result.some(item => !item) || new Set(result.map(item => item.toLocaleLowerCase())).size !== result.length) throw new HttpError(422, 'INVALID_TAGS', '標籤不可空白或重複')
  return result
}

function level(value) {
  if (!Number.isInteger(value) || value < 1 || value > 4) throw new HttpError(422, 'INVALID_LEVEL', '狀態必須為觀望、想吃、超想吃或一定要吃')
  return value
}

function idFrom(request) {
  const raw = new URL(request.url).searchParams.get('id') || ''
  const id = Number(raw)
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(id) || id < 1) throw new HttpError(422, 'INVALID_ID', '請指定有效項目')
  return id
}

async function readItems(env) {
  const links = await env.DB.prepare('SELECT * FROM eatgomap_web_links ORDER BY created_at DESC, id DESC').all()
  const rows = await env.DB.prepare('SELECT link_id, tag FROM eatgomap_web_link_tags ORDER BY tag').all()
  const byId = new Map()
  for (const row of rows.results) {
    if (!byId.has(row.link_id)) byId.set(row.link_id, [])
    byId.get(row.link_id).push(row.tag)
  }
  const pairs = await env.DB.prepare('SELECT link_id, place_id, created_by FROM eatgomap_web_link_places ORDER BY created_at, place_id').all()
  const placesById = Map.groupBy(pairs.results, row => row.link_id)
  return links.results.map(item => ({
    ...item,
    url: item.url.replace(/^(https?:\/\/\S+)\s+\1$/i, '$1'),
    // 新增後暫時缺圖的社群連結等五分鐘再於下次開啟補抓一次。
    needs_preview: item.needs_preview && Date.now() - Date.parse(item.created_at) >= 300000 ? 1 : 0,
    manual_title: item.title,
    title: blockedTitle(item.preview_title) ? item.title : item.preview_title || item.title,
    preview_title: blockedTitle(item.preview_title) ? '' : item.preview_title,
    preview_description: blockedTitle(item.preview_title) ? '' : item.preview_description,
    tags: byId.get(item.id) || [],
    places: (placesById.get(item.id) || []).map(({ place_id, created_by }) => ({ place_id, created_by }))
  }))
}

const THREADS = ['threads.net', 'threads.com']
const REDIRECT_HOSTS = ['instagram.com', 'facebook.com', 'threads.net', 'threads.com']
const MAX_PREVIEW_REDIRECTS = 3
// Worker 預設不帶 User-Agent，IG／FB 會改回「更新瀏覽器」頁；以誠實的通用識別取得公開預覽。
const PREVIEW_USER_AGENT = 'Mozilla/5.0 (compatible; eatGoMapPreview/1.0)'

function hostIn(list, host) {
  return list.some(domain => host === domain || host.endsWith('.' + domain))
}

async function limitedText(response, limit) {
  const reader = response.body?.getReader()
  if (!reader) return ''
  const chunks = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > limit) { await reader.cancel(); return '' }
    chunks.push(value)
  }
  const data = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { data.set(chunk, offset); offset += chunk.length }
  return new TextDecoder().decode(data)
}

async function limitedHeadText(response, limit) {
  const reader = response.body?.getReader()
  if (!reader) return ''
  const decoder = new TextDecoder()
  let html = ''
  while (html.length < limit) {
    const { done, value } = await reader.read()
    if (done) break
    html += decoder.decode(value, { stream: true })
    if (/<\/head>/i.test(html) && /<meta[^>]*og:image/i.test(html)) break
  }
  await reader.cancel().catch(() => {})
  return html.slice(0, limit)
}

function htmlAttribute(tag, name) {
  return tag.match(new RegExp('(?:^|\\s)' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i'))?.slice(1).find(Boolean) || ''
}

function decodeEntities(value) {
  return value.replace(/&(?:amp|quot|apos|lt|gt|#(\d+)|#x([0-9a-f]+));/gi, (entity, decimal, hex) => {
    if (decimal || hex) { const point = Number.parseInt(decimal || hex, hex ? 16 : 10); return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : entity }
    return { '&amp;': '&', '&quot;': '"', '&apos;': "'", '&lt;': '<', '&gt;': '>' }[entity.toLowerCase()] || entity
  })
}

function pageMeta(html, base) {
  const fields = new Map()
  const clean = value => decodeEntities(typeof value === 'string' ? value : '').replace(/\s+/g, ' ').trim()
  for (const tag of html.match(/<meta\b[^>]{1,8192}>/gi) || []) {
    const name = (htmlAttribute(tag, 'property') || htmlAttribute(tag, 'name')).toLowerCase()
    if (!fields.has(name)) fields.set(name, [])
    fields.get(name).push(clean(htmlAttribute(tag, 'content')))
  }
  const values = (...names) => names.flatMap(name => fields.get(name) || []).filter(Boolean)
  const articles = []
  for (const block of html.matchAll(/<script\b[^>]{0,512}application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(block[1])
      for (const node of [data].flatMap(item => item?.['@graph'] ?? item)) {
        if (node && /article|posting|recipe|webpage|videoobject|newsarticle/i.test(String(node['@type']))) articles.push(node)
      }
    } catch { /* 略過不完整的結構化資料 */ }
  }
  articles.sort((a, b) => Number(a['@type'] === 'WebPage') - Number(b['@type'] === 'WebPage'))
  const textOf = tag => clean(html.match(new RegExp('<' + tag + '\\b[^>]*>([\\s\\S]*?)</' + tag + '>', 'i'))?.[1]?.replace(/<[^>]+>/g, ' '))
  const threads = hostIn(THREADS, base.hostname)
  const usable = value => value && !(threads && /^(threads(?: by instagram)?|脆|log in(?: to threads)?|登入)$/i.test(value))
  const description = [...values('og:description', 'twitter:description', 'description'), ...articles.map(a => clean(a.description))].find(usable) || ''
  const title = [...values('og:title', 'twitter:title'), ...articles.flatMap(a => [clean(a.headline), clean(a.name)]),
    textOf('title'), textOf('h1')].find(usable) || ''
  const linked = (html.match(/<link\b[^>]{1,4096}>/gi) || []).filter(t => htmlAttribute(t, 'rel').toLowerCase() === 'image_src')
  const main = html.split(/<(?:article|main)\b/i, 2)[1] || ''
  const images = [
    ...values('og:image', 'og:image:secure_url', 'og:image:url', 'twitter:image', 'twitter:image:src'),
    ...linked.map(t => clean(htmlAttribute(t, 'href'))),
    ...articles.flatMap(a => [a.image, a.thumbnailUrl].flat()).map(i => clean(i?.url || i?.contentUrl || i)),
    ...(main.match(/<img\b[^>]{1,8192}>/gi) || []).slice(0, 5).map(t => clean(htmlAttribute(t, 'data-src') || htmlAttribute(t, 'src')))
  ]
  for (const src of images.filter(Boolean)) {
    try {
      const image = new URL(src, base)
      if (allowedPreviewUrl(image) && image.href !== base.href && image.href.length <= 2048) {
        return { title: title.slice(0, 255), image: image.href, description: description.slice(0, 500) }
      }
    } catch { /* 接著檢查其他候選圖片 */ }
  }
  return { title: title.slice(0, 255), image: '', description: description.slice(0, 500) }
}

function allowedPreviewUrl(url) {
  return url.protocol === 'https:' && !url.port && !url.username && !url.password &&
    /^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/.test(url.hostname) &&
    !hostIn(['localhost', 'local', 'internal', 'home.arpa', 'invalid', 'test', 'onion'], url.hostname)
}

// 一般網站逐站檢查 A 和 AAAA。只接受公開位址，解析失敗也不發送網頁請求。
function publicAddress(ip) {
  if (ip.includes(':')) return /^[23][0-9a-f]{3}:/i.test(ip) && !/^(2001:(?:0*:|0?db8:)|2002:|3fff:)/i.test(ip)
  const [a, b] = ip.split('.').map(Number)
  return /^\d+\.\d+\.\d+\.\d+$/.test(ip) && a > 0 && a < 224 && ![10, 127].includes(a) &&
    !(a === 100 && b >= 64 && b <= 127) && !(a === 169 && b === 254) &&
    !(a === 172 && b >= 16 && b <= 31) && !(a === 192 && [0, 168].includes(b)) &&
    !(a === 198 && [18, 19, 51].includes(b)) && !ip.startsWith('203.0.113.')
}

async function publicHost(host, fetcher, signal) {
  const answers = await Promise.all(['A', 'AAAA'].map(async type => {
    const response = await fetcher('https://cloudflare-dns.com/dns-query?name=' + host + '&type=' + type,
      { signal, redirect: 'manual', headers: { accept: 'application/dns-json' } })
    if (!response.ok) throw new Error('DNS 查詢失敗')
    const data = JSON.parse(await limitedText(response, 32768))
    if (data.Status !== 0) throw new Error('DNS 解析失敗')
    return (data.Answer || []).filter(r => r.type === 1 || r.type === 28).map(r => r.data)
  }))
  const addresses = answers.flat()
  return addresses.length > 0 && addresses.every(publicAddress)
}

function blockedTitle(title) {
  return /^(?:log ?in (?:to|on) (?:facebook|threads|instagram)|facebook (?:–|-) log in or sign up|登入\s*(?:facebook|instagram|threads)|(?:facebook|instagram|threads)\s*[–|-]\s*(?:登入|log ?in)|update your browser|更新你的瀏覽器|just a moment|security check|請稍候|checking your browser|verify you are human|你使用的瀏覽器不受支援)/i.test(title?.trim() || '')
}

function loginPage(url) {
  return /^\/(?:login(?:\.php)?|accounts\/login|checkpoint|challenge|consent|captcha)(?:\/|$)/i.test(url.pathname)
}

// 登入頁本身不抓取。若分享轉址明列同站的公開貼文，只重試該貼文，不帶登入資訊。
function publicPost(login) {
  const next = login.searchParams.get('next')
  if (!next) return null
  const post = new URL(next, login)
  const sameSite = REDIRECT_HOSTS.some(domain => hostIn([domain], login.hostname) && hostIn([domain], post.hostname))
  if (!sameSite || !allowedPreviewUrl(post) || !/^\/(?:reels?\/|watch\/?$|story\.php$|permalink\.php$|photo\.php$|p\/|[^/]+\/(?:videos|posts|post)\/)/i.test(post.pathname)) return null
  return post
}

async function fetchPage(url, fetcher, signal, state) {
  const social = hostIn(REDIRECT_HOSTS, url.hostname)
  let current = url
  for (let hop = 0; hop <= MAX_PREVIEW_REDIRECTS; hop++) {
    if (!allowedPreviewUrl(current) || (social && !hostIn(REDIRECT_HOSTS, current.hostname))) {
      state.stop = true
      return null
    }
    if (!social && !await publicHost(current.hostname, fetcher, signal)) return null
    if (social && loginPage(current)) {
      state.retryUrl = publicPost(current) || state.retryUrl
      return null
    }
    state.retryUrl = new URL(current)
    if (social) {
      for (const key of ['mibextid', 'fbclid', 'igsh']) state.retryUrl.searchParams.delete(key)
    }
    const response = await fetcher(current.href, { signal, redirect: 'manual',
      headers: { accept: 'text/html', 'accept-language': 'zh-TW,zh;q=0.9,en;q=0.7', 'user-agent': PREVIEW_USER_AGENT } })
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location')
      await response.body?.cancel().catch(() => {})
      if (!location) return null
      if (hop === MAX_PREVIEW_REDIRECTS) { state.stop = true; return null }
      current = new URL(location, current)
      continue
    }
    if (!response.ok || !/^text\/html\b/i.test(response.headers.get('content-type') || '')) {
      await response.body?.cancel().catch(() => {})
      if (response.status === 429 || response.status === 403) state.stop = true
      if (response.status >= 500) throw new Error('來源暫時無法使用')
      return null
    }
    const html = await limitedHeadText(response, 262144)
    const meta = pageMeta(html, current)
    if (blockedTitle(meta.title) || blockedTitle(html.match(/<title\b[^>]*>([^<]*)/i)?.[1]) ||
        /^(?:log in to facebook to start|log in to instagram to see)/i.test(meta.description)) return null
    if (social && /^(?:facebook|instagram|threads)$/i.test(meta.title)) meta.title = ''
    return meta
  }
  return null
}

export async function preview(url, fetcher = fetch) {
  const host = url.hostname.toLowerCase()
  if (!allowedPreviewUrl(url)) return { title: '', image: '', source: host }
  if (!['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(host)) {
    const result = { title: '', image: '', description: '', source: host }
    const social = hostIn(REDIRECT_HOSTS, host)
    const state = { retryUrl: url, stop: false }
    for (let attempt = 0; attempt < (social ? 2 : 1); attempt++) {
      try {
        const meta = await fetchPage(state.retryUrl, fetcher, AbortSignal.timeout(4500), state)
        if (meta) {
          result.title ||= meta.title
          result.description ||= meta.description
          result.image ||= meta.image
        }
        if (state.stop || (result.image && result.title)) break
      } catch { /* 社群來源暫時失敗時，最多再試一次 */ }
    }
    return result
  }
  const videoId = host === 'youtu.be' ? url.pathname.slice(1) : url.searchParams.get('v')
  if (!/^[\w-]{11}$/.test(videoId || '')) return { title: '', image: '', source: 'YouTube' }
  const thumbnail = 'https://i.ytimg.com/vi/' + videoId + '/hqdefault.jpg'
  try {
    const endpoint = 'https://www.youtube.com/oembed?url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + videoId) + '&format=json'
    const response = await fetcher(endpoint, { signal: AbortSignal.timeout(3500), redirect: 'manual' })
    if (!response.ok || Number(response.headers.get('content-length')) > 65536) return { title: '', image: thumbnail, source: 'YouTube' }
    const data = JSON.parse(await limitedText(response, 65536))
    return { title: typeof data.title === 'string' ? data.title.slice(0, 255) : '', image: thumbnail, source: 'YouTube' }
  } catch { return { title: '', image: thumbnail, source: 'YouTube' } }
}

export async function listWebLinks(request, env) {
  await requireWebUser(request, env)
  return json({ items: await readItems(env) })
}

export async function createWebLink(request, env) {
  const user = await requireWebUser(request, env)
  const body = await readJson(request)
  const url = parseUrl(body.url)
  const title = text(body.title, 255)
  const note = text(body.note, 1000)
  const tagList = tags(body.tags || [])
  const intent = level(body.intent_level ?? 4)
  if (await env.DB.prepare('SELECT id FROM eatgomap_web_links WHERE normalized_url=?').bind(url.normalized).first()) throw new HttpError(409, 'DUPLICATE_URL', '這個網址已在清單')
  const meta = await preview(url.url)
  const row = await env.DB.prepare('INSERT INTO eatgomap_web_links (url, normalized_url, title, note, preview_image_url, source_label, intent_level, created_by, preview_description, preview_title, needs_preview) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id')
    .bind(url.original, url.normalized, title, note, meta.image, meta.source, intent, user.id, meta.description || '', meta.title, !meta.image && hostIn(REDIRECT_HOSTS, url.url.hostname) ? 1 : 0).first()
  if (tagList.length) await env.DB.batch(tagList.map(tag => env.DB.prepare('INSERT INTO eatgomap_web_link_tags (link_id, tag) VALUES (?, ?)').bind(row.id, tag)))
  return json({ items: await readItems(env), created_id: row.id }, 201)
}

export async function updateWebLink(request, env) {
  await requireWebUser(request, env)
  const id = idFrom(request)
  const body = await readJson(request)
  if (!(await env.DB.prepare('SELECT id FROM eatgomap_web_links WHERE id=?').bind(id).first())) throw new HttpError(404, 'NOT_FOUND', '找不到項目')
  const title = text(body.title, 255)
  const note = text(body.note, 1000)
  const intent = level(body.intent_level)
  const tagList = tags(body.tags || [])
  const image = body.preview_image_url === undefined ? null : imageUrl(body.preview_image_url)
  await env.DB.batch([
    env.DB.prepare("UPDATE eatgomap_web_links SET title=?, note=?, intent_level=?, preview_image_url=COALESCE(?, preview_image_url), updated_at=strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id=?").bind(title, note, intent, image, id),
    env.DB.prepare('DELETE FROM eatgomap_web_link_tags WHERE link_id=?').bind(id),
    ...tagList.map(tag => env.DB.prepare('INSERT INTO eatgomap_web_link_tags (link_id, tag) VALUES (?, ?)').bind(id, tag))
  ])
  return json({ items: await readItems(env) })
}

export async function updateWebLinkIntent(request, env) {
  await requireWebUser(request, env)
  const id = idFrom(request)
  const body = await readJson(request)
  const intent = level(body.intent_level)
  const result = await env.DB.prepare("UPDATE eatgomap_web_links SET intent_level=?, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id=?")
    .bind(intent, id).run()
  if (!result.meta.changes) throw new HttpError(404, 'NOT_FOUND', '找不到項目')
  return json({ items: await readItems(env) })
}

function imageUrl(value) {
  if (value === '') return ''
  if (typeof value !== 'string' || value.length > 2048) throw new HttpError(422, 'INVALID_IMAGE_URL', '請輸入有效圖片網址')
  try {
    const url = new URL(value)
    if (allowedPreviewUrl(url)) return url.href
  } catch {}
  throw new HttpError(422, 'INVALID_IMAGE_URL', '圖片須使用 HTTPS 網址')
}

export async function refreshWebLinkPreview(request, env) {
  await requireWebUser(request, env)
  const id = idFrom(request)
  const item = await env.DB.prepare('SELECT * FROM eatgomap_web_links WHERE id=?').bind(id).first()
  if (!item) throw new HttpError(404, 'NOT_FOUND', '找不到項目')
  const automatic = new URL(request.url).searchParams.get('missing') === '1'
  if (automatic && (!item.needs_preview || item.preview_image_url)) {
    return json({ items: await readItems(env), preview_found: Boolean(item.preview_image_url) })
  }
  const meta = await preview(parseUrl(item.url).url)
  await env.DB.prepare("UPDATE eatgomap_web_links SET needs_preview=0, preview_title=COALESCE(NULLIF(?, ''), preview_title), preview_image_url=CASE WHEN ?='' OR (?=1 AND preview_image_url<>'') THEN preview_image_url ELSE ? END, preview_description=COALESCE(NULLIF(?, ''), preview_description), updated_at=strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id=?")
    .bind(meta.title, meta.image, automatic ? 1 : 0, meta.image, meta.description || '', id).run()
  return json({ items: await readItems(env), preview_found: Boolean(meta.image) })
}

function placeIdFrom(value) {
  if (!Number.isSafeInteger(value) || value < 1) throw new HttpError(422, 'INVALID_PLACE_ID', '請指定有效收藏')
  return value
}

// 只記錄文章與收藏的關聯。收藏是否存在由前端依合作方清單比對，不在此呼叫合作方。
export async function linkWebLinkPlace(request, env) {
  const user = await requireWebUser(request, env)
  const id = idFrom(request)
  const placeId = placeIdFrom((await readJson(request)).place_id)
  if (!(await env.DB.prepare('SELECT id FROM eatgomap_web_links WHERE id=?').bind(id).first())) throw new HttpError(404, 'NOT_FOUND', '這篇文章已被移除')
  await env.DB.prepare('INSERT INTO eatgomap_web_link_places (link_id, place_id, created_by) VALUES (?, ?, ?) ON CONFLICT DO NOTHING')
    .bind(id, placeId, user.id).run()
  return json({ items: await readItems(env) })
}

export async function unlinkWebLinkPlace(request, env) {
  await requireWebUser(request, env)
  const id = idFrom(request)
  const placeId = placeIdFrom(Number(new URL(request.url).searchParams.get('place_id')))
  await env.DB.prepare('DELETE FROM eatgomap_web_link_places WHERE link_id=? AND place_id=?').bind(id, placeId).run()
  return json({ items: await readItems(env) })
}

export async function deleteWebLink(request, env) {
  await requireWebUser(request, env)
  const id = idFrom(request)
  await env.DB.batch([
    env.DB.prepare('DELETE FROM eatgomap_web_link_tags WHERE link_id=?').bind(id),
    env.DB.prepare('DELETE FROM eatgomap_web_link_places WHERE link_id=?').bind(id),
    env.DB.prepare('DELETE FROM eatgomap_web_links WHERE id=?').bind(id)
  ])
  return json({ items: await readItems(env) })
}
