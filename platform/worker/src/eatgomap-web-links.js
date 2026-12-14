import { HttpError, json, readJson } from './response.js'
import { requireEatGoMapUser } from './eatgomap-partner.js'

function parseUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) throw new HttpError(422, 'INVALID_URL', '請輸入有效網址')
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
  return links.results.map(item => ({ ...item, tags: byId.get(item.id) || [] }))
}

const PREVIEW_HOSTS = ['pixnet.net', 'blogspot.com', 'medium.com', 'wordpress.com', 'instagram.com', 'threads.net', 'threads.com', 'facebook.com', 'niniyeh.com', 'smiletaiwan.cw.com.tw']
// 只有 IG、FB、Threads 的分享短網址會先轉址到實際貼文；起點與每一站都必須仍在這三個平台內。
const REDIRECT_HOSTS = ['instagram.com', 'facebook.com', 'threads.net', 'threads.com']
const MAX_PREVIEW_REDIRECTS = 3
// Worker 預設不帶 User-Agent，IG／FB 會改回「更新瀏覽器」頁；以誠實的通用識別取得公開預覽。
const PREVIEW_USER_AGENT = 'Mozilla/5.0 (compatible; eatGoMapPreview/1.0)'

function hostIn(list, host) {
  return list.some(domain => host === domain || host.endsWith('.' + domain))
}

function allowedPreviewHost(host) {
  return hostIn(PREVIEW_HOSTS, host)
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
    if (html.toLowerCase().includes('</head>')) break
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
  let title = ''
  let image = ''
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const name = (htmlAttribute(tag, 'property') || htmlAttribute(tag, 'name')).toLowerCase()
    const content = decodeEntities(htmlAttribute(tag, 'content')).trim()
    if (!title && ['og:title', 'twitter:title'].includes(name)) title = content.slice(0, 255)
    if (!image && ['og:image', 'twitter:image'].includes(name)) image = content
  }
  if (!title) title = decodeEntities(html.match(/<title\b[^>]*>([^<]*)<\/title>/i)?.[1] || '').trim().slice(0, 255)
  title = title.replace(/\s+/g, ' ').trim()
  try {
    const candidate = new URL(image, base)
    image = candidate.protocol === 'https:' && !candidate.username && !candidate.password ? candidate.href.slice(0, 2048) : ''
  } catch { image = '' }
  return { title, image }
}

function allowedPreviewUrl(url) {
  return url.protocol === 'https:' && !url.username && !url.password && allowedPreviewHost(url.hostname.toLowerCase())
}

// 只擷取明列來源的公開頁面；僅 IG／FB／Threads 在平台內 HTTPS 轉址，其他網址仍可無圖收錄。
export async function preview(url, fetcher = fetch) {
  const host = url.hostname.toLowerCase()
  if (!['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(host)) {
    const empty = { title: '', image: '', source: host }
    if (!allowedPreviewUrl(url)) return empty
    try {
      const signal = AbortSignal.timeout(3500)
      let current = url
      for (let hop = 0; hop <= MAX_PREVIEW_REDIRECTS; hop++) {
        const response = await fetcher(current.href, { signal, redirect: 'manual', headers: { accept: 'text/html', 'user-agent': PREVIEW_USER_AGENT } })
        if (response.status >= 300 && response.status < 400) {
          const location = response.headers.get('location')
          await response.body?.cancel().catch(() => {})
          if (!location || hop === MAX_PREVIEW_REDIRECTS || !hostIn(REDIRECT_HOSTS, current.hostname.toLowerCase())) return empty
          const next = new URL(location, current)
          if (!allowedPreviewUrl(next) || !hostIn(REDIRECT_HOSTS, next.hostname.toLowerCase())) return empty
          current = next
          continue
        }
        if (!response.ok || !/^text\/html\b/i.test(response.headers.get('content-type') || '')) return empty
        const meta = pageMeta(await limitedHeadText(response, 131072), current)
        // 不存在的貼文可能把頁面本身填為 og:image，這不是圖片，不保存。
        if (meta.image === current.href || meta.image === url.href) meta.image = ''
        return { ...meta, source: host }
      }
      return empty
    } catch { return empty }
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
  await requireEatGoMapUser(request, env)
  return json({ items: await readItems(env) })
}

export async function createWebLink(request, env) {
  const user = await requireEatGoMapUser(request, env)
  const body = await readJson(request)
  const url = parseUrl(body.url)
  const title = text(body.title, 255)
  const note = text(body.note, 1000)
  const tagList = tags(body.tags || [])
  const intent = level(body.intent_level ?? 4)
  if (await env.DB.prepare('SELECT id FROM eatgomap_web_links WHERE normalized_url=?').bind(url.normalized).first()) throw new HttpError(409, 'DUPLICATE_URL', '這個網址已在清單')
  const meta = await preview(url.url)
  const row = await env.DB.prepare('INSERT INTO eatgomap_web_links (url, normalized_url, title, note, preview_image_url, source_label, intent_level, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id')
    .bind(url.original, url.normalized, title || meta.title, note, meta.image, meta.source, intent, user.id).first()
  if (tagList.length) await env.DB.batch(tagList.map(tag => env.DB.prepare('INSERT INTO eatgomap_web_link_tags (link_id, tag) VALUES (?, ?)').bind(row.id, tag)))
  return json({ items: await readItems(env), created_id: row.id }, 201)
}

export async function updateWebLink(request, env) {
  await requireEatGoMapUser(request, env)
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
  await requireEatGoMapUser(request, env)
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
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href
  } catch {}
  throw new HttpError(422, 'INVALID_IMAGE_URL', '圖片須使用 HTTPS 網址')
}

export async function refreshWebLinkPreview(request, env) {
  await requireEatGoMapUser(request, env)
  const id = idFrom(request)
  const item = await env.DB.prepare('SELECT * FROM eatgomap_web_links WHERE id=?').bind(id).first()
  if (!item) throw new HttpError(404, 'NOT_FOUND', '找不到項目')
  const meta = await preview(new URL(item.url))
  await env.DB.prepare("UPDATE eatgomap_web_links SET title=CASE WHEN title='' OR instr(title, char(65533))>0 THEN ? ELSE title END, preview_image_url=CASE WHEN ?='' THEN preview_image_url ELSE ? END, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id=?")
    .bind(meta.title, meta.image, meta.image, id).run()
  return json({ items: await readItems(env), preview_found: Boolean(meta.image) })
}

export async function deleteWebLink(request, env) {
  await requireEatGoMapUser(request, env)
  const id = idFrom(request)
  await env.DB.batch([
    env.DB.prepare('DELETE FROM eatgomap_web_link_tags WHERE link_id=?').bind(id),
    env.DB.prepare('DELETE FROM eatgomap_web_links WHERE id=?').bind(id)
  ])
  return json({ items: await readItems(env) })
}
