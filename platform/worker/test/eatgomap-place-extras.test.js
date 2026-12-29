import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import { preview } from '../src/eatgomap-web-links.js'

const base = 'https://example.test'
const partnerBase = 'https://partner.test/api/v1'
let mf, otherMf, db

// 模擬合作方：token-tako → user 1、token-julie → user 2；Place 12 為收藏、13 已取消收藏、其他不存在
const users = { 'Bearer token-tako': { id: 1, display_name: 'Tako', avatar_code: 'tako' }, 'Bearer token-julie': { id: 2, display_name: 'Julie', avatar_code: 'julie' } }
let partnerCalls = []
let partnerDown = false
function publicDns() {
  return Response.json({ Status: 0, Answer: [{ type: 1, data: '104.21.63.82' }] })
}
async function partner(request) {
  if (request.url === 'https://www.threads.com/share/abc') return new Response('<meta property="og:title" content="網站原標題"><meta property="og:description" content="分享文章"><meta name="twitter:image:src" content="/map.jpg">', { headers: { 'content-type': 'text/html' } })
  if (request.url.startsWith('https://cloudflare-dns.com/')) return publicDns()
  const url = new URL(request.url)
  if (url.hostname === 'demo.pixnet.net') return new Response('<html><head><meta property="og:title" content="人氣拉麵"><meta property="og:image" content="/cover.jpg"></head></html>', { headers: { 'content-type': 'text/html; charset=utf-8' } })
  const authorization = request.headers.get('authorization')
  if (url.origin === new URL(partnerBase).origin) partnerCalls.push(`${url.pathname} ${authorization}`)
  if (partnerDown) return new Response('down', { status: 503 })
  if (url.pathname === '/api/v1/auth/tokens') {
    const { avatar_code, device_name } = await request.json()
    const token = device_name === 'session-test' ? 'token-web-session' : 'token-' + avatar_code
    return Response.json({ data: { token, user: users['Bearer ' + token] } }, { status: 201 })
  }
  if (!users[authorization]) return Response.json({ message: 'Unauthenticated.' }, { status: 401 })
  if (url.pathname === '/api/v1/me') return Response.json({ data: users[authorization] })
  // 打卡查詢：Tako（user 1）在 Place 30 有評分打卡（吃過）、在 Place 31 只打卡沒評分；其餘皆無
  if (url.pathname === '/api/v1/check-ins') {
    const place = url.searchParams.get('place_id')
    const isTako = users[authorization].id === 1 && url.searchParams.get('user_id') === '1'
    const data = isTako && place === '30' ? [{ id: 900, personal_rating: 4.5 }]
      : isTako && place === '31' ? [{ id: 901, personal_rating: null }] : []
    return Response.json({ data, meta: { total: data.length } })
  }
  const match = url.pathname.match(/^\/api\/v1\/places\/(\d+)$/)
  if (match && match[1] === '12') return Response.json({ data: { id: 12, check_ins_count: 0, is_archived: false } })
  if (match && match[1] === '13') return Response.json({ data: { id: 13, check_ins_count: 2, is_archived: true } })
  // 20～29：已打卡的現存收藏，供排行與投票測試
  if (match && (match[1] === '30' || match[1] === '31')) return Response.json({ data: { id: Number(match[1]), check_ins_count: 1, is_archived: false } })
  if (match && Number(match[1]) >= 20 && Number(match[1]) <= 29) return Response.json({ data: { id: Number(match[1]), check_ins_count: 1, is_archived: false } })
  return Response.json({ message: 'Not found' }, { status: 404 })
}

const modules = ['index.js', 'auth.js', 'credentials.js', 'employees.js', 'response.js', 'eatgomap-favorites.js', 'eatgomap-partner.js', 'eatgomap-place-extras.js', 'eatgomap-web-links.js', 'eatgomap-avatars.js', 'eatgomap-member-access.js', 'eatgomap-meetup-time.js', 'eatgomap-meetups.js', 'eatgomap-meetup-text.js', 'eatgomap-web-push.js', 'eatgomap-notifications.js', 'eatgomap-calendar.js', 'yi-ly-corpus.js', 'indexeddb-backups.js'].map(name => ({
  type: 'ESModule', path: fileURLToPath(new URL(`../src/${name}`, import.meta.url)),
}))

before(async () => {
  const options = project => convertV4MiniflareOptions({
    modules,
    compatibilityDate: '2026-10-19',
    compatibilityFlags: ['nodejs_compat'],
    bindings: { PROJECT_ID: project, EATGOMAP_PARTNER_API_BASE_URL: partnerBase },
    d1Databases: ['DB'],
    outboundService: partner,
  })
  mf = new Miniflare(options('eatGoMap'))
  otherMf = new Miniflare(options('dineCore'))
  db = await mf.getD1Database('DB')
  const dir = new URL('../migrations/eatgomap/', import.meta.url)
  for (const file of (await readdir(dir)).filter(name => name.endsWith('.sql')).sort()) {
    const statements = (await readFile(new URL(file, dir), 'utf8')).split(';').map(value => value.trim()).filter(Boolean)
    await db.batch(statements.map(statement => db.prepare(statement)))
  }
  for (const token of ['token-tako', 'token-julie']) {
    assert.equal((await signIn(token.slice(6))).status, 201)
  }
})

after(async () => { await Promise.all([mf?.dispose(), otherMf?.dispose()]) })

function signIn(avatar_code, device_name = 'test') {
  return call('/api/eatgomap/member-login', { method: 'POST', body: { avatar_code, device_name } })
}

function call(path, { method = 'GET', body, token } = {}, worker = mf) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  return worker.dispatchFetch(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
}

test('未登入或 token 失效不能讀寫標記', async () => {
  assert.equal((await call('/api/eatgomap/place-extras')).status, 401)
  assert.equal((await call('/api/eatgomap/place-extras', { token: 'token-unknown' })).status, 401)
  assert.equal((await call('/api/eatgomap/place-marks', { method: 'PUT', body: { placeId: 12, kind: 'want' } })).status, 401)
})

test('網路收集由兩人共用、可共同編輯與移除，標籤跟隨項目', async () => {
  const path = '/api/eatgomap/web-links'
  assert.equal((await call(path)).status, 401)
  const created = await call(path, { method: 'POST', token: 'token-tako', body: {
    url: 'https://example.com/ramen#section', title: '拉麵文章', note: '', intent_level: 2, tags: ['拉麵', '深夜食堂']
  } })
  assert.equal(created.status, 201)
  const id = (await created.json()).created_id
  const julieList = await (await call(path, { token: 'token-julie' })).json()
  assert.equal(julieList.items[0].created_by, 1)
  assert.equal(julieList.items[0].title, '拉麵文章')
  assert.deepEqual(julieList.items[0].tags, ['拉麵', '深夜食堂'].sort())
  const updated = await call(path + '?id=' + id, { method: 'PUT', token: 'token-julie', body: {
    title: '一起去吃', note: '週末', intent_level: 3, tags: ['拉麵']
  } })
  assert.equal(updated.status, 200)
  assert.equal((await updated.json()).items[0].intent_level, 3)
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM eatgomap_web_link_tags WHERE link_id=?').bind(id).first()).n, 1)
  const deleted = await call(path + '?id=' + id, { method: 'DELETE', token: 'token-julie' })
  assert.equal(deleted.status, 200)
  assert.deepEqual((await deleted.json()).items, [])
})

test('文章可對應多家收藏，兩人都能解除，移除文章時一併清除', async () => {
  const path = '/api/eatgomap/web-links'
  const id = (await (await call(path, { method: 'POST', token: 'token-tako', body: { url: 'https://example.com/places' } })).json()).created_id
  const link = (body, token = 'token-tako', target = id) => call(`${path}/places?id=${target}`, { method: 'PUT', token, body })
  const places = async response => (await response.json()).items.find(item => item.id === id).places
  assert.equal((await link({ place_id: 12 }, null)).status, 401)
  assert.equal((await link({ place_id: 12 }, 'token-tako', 99999)).status, 404)
  for (const place_id of [0, -1, 1.5, '12', null]) assert.equal((await link({ place_id })).status, 422)
  assert.deepEqual(await places(await call(path, { token: 'token-tako' })), [])
  assert.deepEqual(await places(await link({ place_id: 12 })), [{ place_id: 12, created_by: 1 }])
  assert.deepEqual(await places(await link({ place_id: 12 }, 'token-julie')), [{ place_id: 12, created_by: 1 }], '重複送出不改變加入者')
  assert.equal((await places(await link({ place_id: 20 }))).length, 2)
  const removal = `${path}/places?id=${id}&place_id=12`
  assert.equal((await call(removal, { method: 'DELETE' })).status, 401)
  assert.equal((await call(`${path}/places?id=${id}`, { method: 'DELETE', token: 'token-julie' })).status, 422)
  assert.deepEqual(await places(await call(removal, { method: 'DELETE', token: 'token-julie' })), [{ place_id: 20, created_by: 1 }])
  assert.equal((await call(removal, { method: 'DELETE', token: 'token-julie' })).status, 200)
  assert.equal((await call(`${path}?id=${id}`, { method: 'DELETE', token: 'token-tako' })).status, 200)
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM eatgomap_web_link_places').first()).n, 0)
})

test('網路收集拒絕危險網址、重複網址、非法標籤與跨 Project 請求', async () => {
  const path = '/api/eatgomap/web-links'
  const input = { url: 'https://example.com/one', intent_level: 1, tags: [] }
  assert.equal((await call(path, { method: 'POST', token: 'token-tako', body: { ...input, url: 'javascript:alert(1)' } })).status, 422)
  assert.equal((await call(path, { method: 'POST', token: 'token-tako', body: { ...input, tags: ['重複', '重複'] } })).status, 422)
  assert.equal((await call(path, { method: 'POST', token: 'token-tako', body: input })).status, 201)
  assert.equal((await call(path, { method: 'POST', token: 'token-julie', body: { ...input, url: input.url + '#fragment' } })).status, 409)
  assert.equal((await call(path, { token: 'token-tako' }, otherMf)).status, 404)
})

test('新連結預設觀望，右上角狀態只更新程度且保留標題與標籤', async () => {
  const path = '/api/eatgomap/web-links'
  const response = await call(path, { method: 'POST', token: 'token-tako', body: { url: 'https://example.com/watch', title: '待觀望', tags: ['小吃'] } })
  assert.equal(response.status, 201)
  const id = (await response.json()).created_id
  let item = (await (await call(path, { token: 'token-julie' })).json()).items.find(row => row.id === id)
  assert.equal(item.intent_level, 4)
  assert.equal((await call(path + '/intent?id=' + id, { method: 'PUT', token: 'token-julie', body: { intent_level: 0 } })).status, 422)
  const updated = await call(path + '/intent?id=' + id, { method: 'PUT', token: 'token-julie', body: { intent_level: 3 } })
  assert.equal(updated.status, 200)
  item = (await updated.json()).items.find(row => row.id === id)
  assert.equal(item.intent_level, 3)
  assert.equal(item.title, '待觀望')
  assert.deepEqual(item.tags, ['小吃'])
})

test('分享短網址只在 IG／FB／Threads 平台內跟隨 HTTPS 轉址', async () => {
  const html = '<html><head><meta property="og:title" content="滷肉\n  飯"><meta property="og:image" content="https://cdn.example/cover.jpg"></head></html>'
  const visited = []
  const redirectThenPage = async href => {
    visited.push(href)
    if (href.includes('/share/')) return new Response(null, { status: 302, headers: { location: '/reel/123/' } })
    return new Response(html, { headers: { 'content-type': 'text/html' } })
  }
  const item = await preview(new URL('https://www.instagram.com/share/abc'), redirectThenPage)
  assert.deepEqual(visited, ['https://www.instagram.com/share/abc', 'https://www.instagram.com/reel/123/'])
  assert.equal(item.title, '滷肉 飯')
  assert.equal(item.image, 'https://cdn.example/cover.jpg')
  assert.equal(item.source, 'www.instagram.com')

  // 轉址到白名單外、非 HTTPS 或轉址過多時，不繼續請求也不保存預覽。
  for (const location of ['https://evil.example/page', 'http://www.facebook.com/reel/1', 'https://10.0.0.1/', 'https://demo.pixnet.net/post']) {
    const calls = []
    const result = await preview(new URL('https://www.facebook.com/share/r/x'), async href => { calls.push(href); return new Response(null, { status: 302, headers: { location } }) })
    assert.equal(calls.length, 1)
    assert.deepEqual([result.title, result.image], ['', ''])
  }
  let loops = 0
  const endless = await preview(new URL('https://www.facebook.com/a'), async () => { loops++; return new Response(null, { status: 301, headers: { location: '/a' } }) })
  assert.equal(loops, 4)
  assert.equal(endless.image, '')

  // 一般網站遇到私人位址立即停止。
  const blogCalls = []
  const blog = await preview(new URL('https://demo.pixnet.net/old'), async href => { if (href.includes('dns-query')) return publicDns(); blogCalls.push(href); return new Response(null, { status: 301, headers: { location: 'https://10.0.0.1/new' } }) })
  assert.equal(blogCalls.length, 1)
  assert.equal(blog.image, '')

  // Threads 新舊網域皆可。
  const threadsVisited = []
  const threads = await preview(new URL('https://www.threads.net/@demo/post/1'), async href => {
    threadsVisited.push(href)
    if (href.includes('threads.net')) return new Response(null, { status: 301, headers: { location: 'https://www.threads.com/@demo/post/1' } })
    return new Response(html, { headers: { 'content-type': 'text/html' } })
  })
  assert.equal(threadsVisited.length, 2)
  assert.equal(threads.image, 'https://cdn.example/cover.jpg')

  // 不存在的貼文把頁面本身當 og:image 時，不保存成圖片。
  const selfImage = await preview(new URL('https://www.instagram.com/p/missing/'), async () => new Response('<meta property="og:title" content="Instagram"><meta property="og:image" content="https://www.instagram.com/p/missing/">', { headers: { 'content-type': 'text/html' } }))
  assert.equal(selfImage.image, '')
})

test('公開部落格新增後擷取 og 縮圖與標題', async () => {
  const fetcher = async href => href.includes('dns-query') ? publicDns() : new Response('<html><head><meta property="og:title" content="人氣拉麵"><meta property="og:image" content="/cover.jpg"></head></html>', { headers: { 'content-type': 'text/html; charset=utf-8' } })
  const item = await preview(new URL('https://demo.pixnet.net/post/ramen'), fetcher)
  assert.equal(item.title, '人氣拉麵')
  assert.equal(item.image, 'https://demo.pixnet.net/cover.jpg')
  assert.equal((await preview(new URL('https://twobunnytravel.tw/ramen'), fetcher)).title, '人氣拉麵')
  const created = await call('/api/eatgomap/web-links', { method: 'POST', token: 'token-tako', body: { url: 'https://demo.pixnet.net/post/ramen', tags: [] } })
  assert.equal(created.status, 201)
  const saved = (await created.json()).items.find(row => row.url.includes('demo.pixnet.net'))
  assert.equal(saved.title, '人氣拉麵')
  assert.equal(saved.preview_image_url, 'https://demo.pixnet.net/cover.jpg')
})

test('既有項目可重新擷取 YouTube 縮圖，也可手動設定圖片', async () => {
  const path = '/api/eatgomap/web-links'
  const created = await call(path, { method: 'POST', token: 'token-tako', body: { url: 'https://www.youtube.com/watch?v=MDftMTwcRcg', tags: [] } })
  assert.equal(created.status, 201)
  const id = (await created.json()).created_id
  const refreshed = await call(path + '/preview?id=' + id, { method: 'POST', token: 'token-julie' })
  assert.equal(refreshed.status, 200)
  assert.equal((await refreshed.json()).items.find(item => item.id === id).preview_image_url, 'https://i.ytimg.com/vi/MDftMTwcRcg/hqdefault.jpg')
  const updated = await call(path + '?id=' + id, { method: 'PUT', token: 'token-julie', body: { title: '影片', note: '', intent_level: 1, tags: [], preview_image_url: 'https://example.com/cover.jpg' } })
  assert.equal((await updated.json()).items.find(item => item.id === id).preview_image_url, 'https://example.com/cover.jpg')
  assert.equal((await call(path + '?id=' + id, { method: 'PUT', token: 'token-julie', body: { title: '影片', note: '', intent_level: 1, tags: [], preview_image_url: 'http://localhost/cover.jpg' } })).status, 422)
})

test('兩人可分別標記同一間店，店只有一筆、標記各自一列', async () => {
  const tako = await call('/api/eatgomap/place-marks', { method: 'PUT', token: 'token-tako', body: { placeId: 12, kind: 'want' } })
  assert.equal(tako.status, 200)
  const takoBody = await tako.json()
  assert.equal(takoBody.created, true)
  assert.deepEqual(takoBody.item.marks.want.map(mark => mark.user_id), [1])

  const again = await (await call('/api/eatgomap/place-marks', { method: 'PUT', token: 'token-tako', body: { placeId: 12, kind: 'want' } })).json()
  assert.equal(again.created, false, '重複標記視為成功但不新增')

  const julie = await (await call('/api/eatgomap/place-marks', { method: 'PUT', token: 'token-julie', body: { placeId: '12', kind: 'recommend', level: 2 } })).json()
  assert.deepEqual(julie.item.marks.recommend.map(mark => mark.user_id), [2])
  assert.deepEqual(julie.item.marks.want.map(mark => mark.user_id), [1])

  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM eatgomap_place_extras WHERE place_id=12').first()).n, 1)
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM eatgomap_place_marks WHERE place_id=12').first()).n, 2)

  const list = await (await call('/api/eatgomap/place-extras', { token: 'token-julie' })).json()
  const place = list.items.find(item => item.place_id === 12)
  assert.deepEqual(place.marks.want.map(mark => mark.user_id), [1])
  assert.deepEqual(place.marks.recommend.map(mark => mark.user_id), [2])
  assert.match(place.marks.want[0].created_at, /^\d{4}-\d{2}-\d{2}T/)
})

test('user id 由 token 決定，前端無法冒充他人', async () => {
  const response = await call('/api/eatgomap/place-marks', { method: 'PUT', token: 'token-tako', body: { placeId: 12, kind: 'recommend', userId: 2 } })
  assert.equal(response.status, 400)
})

test('只能取消自己的標記，店的資料保留', async () => {
  const notMine = await (await call('/api/eatgomap/place-marks?placeId=12&kind=want', { method: 'DELETE', token: 'token-julie' })).json()
  assert.equal(notMine.deleted, false)
  assert.deepEqual(notMine.item.marks.want.map(mark => mark.user_id), [1])

  const mine = await (await call('/api/eatgomap/place-marks?placeId=12&kind=want', { method: 'DELETE', token: 'token-tako' })).json()
  assert.equal(mine.deleted, true)
  assert.deepEqual(mine.item.marks.want, [])
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM eatgomap_place_extras WHERE place_id=12').first()).n, 1)
})

test('只能標記合作方現存的收藏；參數錯誤回 400；合作方無法使用回 503', async () => {
  assert.equal((await call('/api/eatgomap/place-marks', { method: 'PUT', token: 'token-tako', body: { placeId: 13, kind: 'want' } })).status, 404)
  assert.equal((await call('/api/eatgomap/place-marks', { method: 'PUT', token: 'token-tako', body: { placeId: 99, kind: 'want' } })).status, 404)
  assert.equal((await call('/api/eatgomap/place-marks', { method: 'PUT', token: 'token-tako', body: { placeId: 12, kind: 'love' } })).status, 400)
  assert.equal((await call('/api/eatgomap/place-marks', { method: 'PUT', token: 'token-tako', body: { placeId: 'abc', kind: 'want' } })).status, 400)
  assert.equal((await call('/api/eatgomap/place-marks?placeId=12&kind=nope', { method: 'DELETE', token: 'token-tako' })).status, 400)
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM eatgomap_place_extras WHERE place_id IN (13, 99)').first()).n, 0)

  partnerDown = true
  try {
    const response = await call('/api/eatgomap/place-marks', { method: 'PUT', token: 'token-tako', body: { placeId: 12, kind: 'want' } })
    assert.equal(response.status, 503)
    assert.ok(response.headers.get('x-trace-id'))
  } finally {
    partnerDown = false
  }
})

test('身分驗證快取：同一 token 連續呼叫只問合作方 /me 一次', async () => {
  partnerCalls = []
  await call('/api/eatgomap/place-extras', { token: 'token-tako' })
  await call('/api/eatgomap/place-extras', { token: 'token-tako' })
  assert.ok(partnerCalls.filter(entry => entry.startsWith('/api/v1/me')).length <= 1)
})

test('非 eatGoMap 的 Worker 看不到標記路由', async () => {
  assert.equal((await call('/api/eatgomap/place-extras', { token: 'token-tako' }, otherMf)).status, 404)
})

test('Migration 只新增資料表，既有收藏表不變', async () => {
  const columns = async table => (await db.prepare(`PRAGMA table_info(${table})`).all()).results.map(row => row.name)
  assert.deepEqual(await columns('eatgomap_favorites'), ['place_id'])
  assert.deepEqual(await columns('eatgomap_place_extras'), ['place_id', 'extra', 'created_at', 'updated_at', 'ranked_by', 'ranked_at'])
  assert.deepEqual(await columns('eatgomap_place_votes'), ['place_id', 'user_id', 'votes', 'updated_at'])
  assert.deepEqual(JSON.parse((await db.prepare("SELECT value FROM eatgomap_settings WHERE key='voting'").first()).value), { votes_per_user: 20, max_votes_per_place: 5 })
  assert.deepEqual(await columns('eatgomap_place_marks'), ['place_id', 'user_id', 'kind', 'created_at', 'level'])
  await assert.rejects(db.prepare("INSERT INTO eatgomap_place_marks (place_id, user_id, kind) VALUES (12, 1, 'love')").run())
  await assert.rejects(db.prepare("INSERT INTO eatgomap_place_extras (place_id, extra) VALUES (50, 'not json')").run())
})

const rank = (placeId, token = 'token-tako') => call('/api/eatgomap/place-ranking', { method: 'PUT', token, body: { placeId } })
const vote = (placeId, votes, token = 'token-tako') => call('/api/eatgomap/place-votes', { method: 'PUT', token, body: { placeId, votes } })

test('只有打過卡的現存收藏可以加入排行，重複加入保留原加入者', async () => {
  assert.equal((await rank(12)).status, 422, '未打卡')
  assert.equal((await rank(13)).status, 404, '已取消收藏')
  const added = await (await rank(20)).json()
  assert.equal(added.item.ranking.ranked, true)
  assert.equal(added.item.ranking.ranked_by, 1)
  const again = await (await rank(20, 'token-julie')).json()
  assert.equal(again.item.ranking.ranked_by, 1, 'Julie 重複加入不改加入者')
})

test('記名投票：各自計票，0 票收回，單店與總票數上限', async () => {
  await rank(21)
  assert.equal((await vote(12, 1)).status, 422, '不在排行的店不能投票')
  assert.equal((await vote(20, 6)).status, 422, '單店超過 5 票')
  assert.equal((await vote(20, 2.5)).status, 422, '票數須為整數')

  const tako = await (await vote(20, 5)).json()
  assert.deepEqual(tako.item.ranking.votes, [{ user_id: 1, votes: 5 }])
  assert.deepEqual(tako.settings.voting, { votes_per_user: 20, max_votes_per_place: 5 })
  const julie = await (await vote(20, 3, 'token-julie')).json()
  assert.equal(julie.item.ranking.total_votes, 8)

  const updated = await (await vote(20, 4)).json()
  assert.equal(updated.item.ranking.total_votes, 7, '改票是取代不是累加')

  const list = await (await call('/api/eatgomap/place-extras', { token: 'token-tako' })).json()
  assert.equal(list.items.find(item => item.place_id === 20).ranking.total_votes, 7)
  assert.equal(list.settings.voting.votes_per_user, 20)

  const withdrawn = await (await vote(20, 0, 'token-julie')).json()
  assert.deepEqual(withdrawn.item.ranking.votes, [{ user_id: 1, votes: 4 }])
})

test('總票數上限：同時送出多筆也不會超過 20 票', async () => {
  for (const placeId of [22, 23, 24, 25, 26]) assert.equal((await rank(placeId, 'token-julie')).status, 200)
  // Julie 目前 0 票；同時對 5 間店各投 5 票（共 25），最多只能成功 4 間（20 票）
  const results = await Promise.all([22, 23, 24, 25, 26].map(placeId => vote(placeId, 5, 'token-julie')))
  const statuses = results.map(response => response.status).sort()
  assert.deepEqual(statuses, [200, 200, 200, 200, 422])
  const total = await db.prepare('SELECT SUM(votes) AS n FROM eatgomap_place_votes WHERE user_id=2').first()
  assert.equal(total.n, 20)
  const over = await (await vote(21, 1, 'token-julie')).json()
  assert.equal(over.error.code, 'VOTE_LIMIT_EXCEEDED')
})

test('移出排行：有票數不可移出，零票可移出且資料保留', async () => {
  assert.equal((await call('/api/eatgomap/place-ranking?placeId=20', { method: 'DELETE', token: 'token-julie' })).status, 422)
  const removed = await (await call('/api/eatgomap/place-ranking?placeId=21', { method: 'DELETE', token: 'token-julie' })).json()
  assert.equal(removed.item.ranking.ranked, false)
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM eatgomap_place_extras WHERE place_id=21').first()).n, 1)
  assert.equal((await vote(21, 1)).status, 422, '移出後不能投票')
})

test('設定表調整上限後立即生效，不需 Migration', async () => {
  await db.prepare(`UPDATE eatgomap_settings SET value='{"votes_per_user":40,"max_votes_per_place":5}' WHERE key='voting'`).run()
  try {
    assert.equal((await vote(21, 1, 'token-julie')).status, 422, '21 已移出排行')
    await rank(27, 'token-julie')
    assert.equal((await vote(27, 5, 'token-julie')).status, 200, '總額 40 後可再投')
  } finally {
    await db.prepare(`UPDATE eatgomap_settings SET value='{"votes_per_user":20,"max_votes_per_place":5}' WHERE key='voting'`).run()
  }
})

test('新店探索只收本人沒評分過的店；只打卡沒評分仍可加入；對方吃過不影響；推薦不限', async () => {
  const tako = await call('/api/eatgomap/place-marks', { method: 'PUT', token: 'token-tako', body: { placeId: 30, kind: 'want' } })
  assert.equal(tako.status, 422)
  assert.equal((await tako.json()).error.code, 'ALREADY_RATED')
  assert.equal((await call('/api/eatgomap/place-marks', { method: 'PUT', token: 'token-tako', body: { placeId: 31, kind: 'want' } })).status, 200, '只打卡沒評分不算吃過')
  assert.equal((await call('/api/eatgomap/place-marks', { method: 'PUT', token: 'token-julie', body: { placeId: 30, kind: 'want' } })).status, 200, 'Julie 沒去過可以加入')
  assert.equal((await call('/api/eatgomap/place-marks', { method: 'PUT', token: 'token-tako', body: { placeId: 30, kind: 'recommend', level: 3 } })).status, 200, '去過也能推薦')
})

const createTheme = (name, token = 'token-tako') => call('/api/eatgomap/themes', { method: 'POST', token, body: { name } })
const tagPlace = (placeId, themeId, token = 'token-tako') => call('/api/eatgomap/place-themes', { method: 'PUT', token, body: { placeId, themeId } })

test('主題：新增、同名不分大小寫沿用、名稱長度限制', async () => {
  const hotpot = await (await createTheme('  火鍋  ')).json()
  assert.equal(hotpot.created, true)
  assert.equal(hotpot.theme.name, '火鍋')
  assert.equal(hotpot.theme.created_by, 1)
  const again = await (await createTheme('火鍋', 'token-julie')).json()
  assert.equal(again.created, false)
  assert.equal(again.theme.id, hotpot.theme.id)
  const latin = await (await createTheme('Cafe')).json()
  assert.equal((await (await createTheme('cafe')).json()).theme.id, latin.theme.id, '不分大小寫')
  assert.equal((await createTheme('')).status, 422)
  assert.equal((await createTheme('一二三四五六七八九十一二三四五六七八九十一')).status, 422, '超過 20 字')
  assert.equal((await createTheme('一二三四五六七八九十一二三四五六七八九十')).status, 200, '剛好 20 字')
})

test('主題：替店加上與拿掉，店須為現存收藏、主題須存在，列表回傳主題清單', async () => {
  const { theme } = await (await createTheme('小吃')).json()
  assert.equal((await tagPlace(13, theme.id)).status, 404, '已取消收藏')
  assert.equal((await tagPlace(12, 99999)).status, 404, '主題不存在')
  assert.equal((await tagPlace(12, 'abc')).status, 400)
  const tagged = await (await tagPlace(12, theme.id, 'token-julie')).json()
  assert.deepEqual(tagged.item.themes, [theme.id])
  assert.equal((await tagPlace(12, theme.id)).status, 200, '重複加上視為成功')
  const list = await (await call('/api/eatgomap/place-extras', { token: 'token-tako' })).json()
  assert.ok(list.themes.some(entry => entry.id === theme.id && entry.name === '小吃'))
  assert.deepEqual(list.items.find(item => item.place_id === 12).themes, [theme.id])
  const removed = await (await call(`/api/eatgomap/place-themes?placeId=12&themeId=${theme.id}`, { method: 'DELETE', token: 'token-tako' })).json()
  assert.deepEqual(removed.item.themes, [])
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM eatgomap_themes WHERE id=?').bind(theme.id).first()).n, 1, '主題本身保留')
})

test('主題：未登入不能新增', async () => {
  assert.equal((await call('/api/eatgomap/themes', { method: 'POST', body: { name: '甜點' } })).status, 401)
})

test('推薦指數：必填 1～3，可修改；新店探索不能帶指數', async () => {
  const put = (body, token = 'token-tako') => call('/api/eatgomap/place-marks', { method: 'PUT', token, body })
  assert.equal((await put({ placeId: 20, kind: 'recommend' })).status, 422, '推薦缺指數')
  assert.equal((await put({ placeId: 20, kind: 'recommend', level: 4 })).status, 422)
  assert.equal((await put({ placeId: 20, kind: 'recommend', level: 1.5 })).status, 422)
  assert.equal((await put({ placeId: 20, kind: 'want', level: 2 })).status, 422, '新店探索不能帶指數')
  const first = await (await put({ placeId: 20, kind: 'recommend', level: 1 })).json()
  assert.equal(first.created, true)
  assert.deepEqual(first.item.marks.recommend.map(mark => [mark.user_id, mark.level]), [[1, 1]])
  const changed = await (await put({ placeId: 20, kind: 'recommend', level: 3 })).json()
  assert.equal(changed.created, false, '改指數不是新增')
  assert.deepEqual(changed.item.marks.recommend.map(mark => [mark.user_id, mark.level]), [[1, 3]])
  const julie = await (await put({ placeId: 20, kind: 'recommend', level: 2 }, 'token-julie')).json()
  assert.deepEqual(julie.item.marks.recommend.map(mark => [mark.user_id, mark.level]), [[1, 3], [2, 2]])
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM eatgomap_place_marks WHERE kind='want' AND level IS NOT NULL").first()).n, 0)
})

test('網路收集跨請求驗證：合作方休眠可讀，過期、撤銷與陌生權杖不可沿用', async () => {
  const token = 'token-web-session'
  users['Bearer ' + token] = users['Bearer token-tako']
  const session = '/api/eatgomap/web-session'
  const links = '/api/eatgomap/web-links'
  partnerCalls = []
  assert.equal((await signIn('unknown')).status, 400)
  assert.equal((await signIn('tako', 'session-test')).status, 201)
  assert.equal(partnerCalls.length, 1)
  assert.match(partnerCalls[0], /^\/api\/v1\/auth\/tokens /)
  partnerDown = true
  partnerCalls = []
  try {
    assert.equal((await call(links, { token })).status, 200)
    assert.equal((await call(links, { token, method: 'POST', body: { url: 'invalid' } })).status, 422)
    assert.equal(partnerCalls.length, 0)
    const created = await call(links, { method: 'POST', token, body: { url: 'https://www.youtube.com/watch?v=wxyz1234567', created_by: 2 } })
    assert.equal(created.status, 201)
    const { items, created_id: id } = await created.json()
    assert.equal(items.find(item => item.id === id).created_by, 1)
    assert.equal((await call(links + '?id=' + id, { method: 'PUT', token, body: { title: '共用', tags: ['測試'], intent_level: 2 } })).status, 200)
    assert.equal((await call(links + '/intent?id=' + id, { method: 'PUT', token, body: { intent_level: 1 } })).status, 200)
    assert.equal((await call(links + '/preview?id=' + id, { method: 'POST', token })).status, 200)
    assert.equal((await call(links + '?id=' + id, { method: 'DELETE', token })).status, 200)
    assert.equal((await call(links, { token: 'unverified' })).status, 409)
    const sessionKey = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('Bearer ' + token))
    const key = Buffer.from(sessionKey).toString('hex')
    const row = await db.prepare('SELECT expires_at FROM eatgomap_web_sessions WHERE token_hash = ?').bind(key).first()
    assert.equal(row.expires_at, Number.MAX_SAFE_INTEGER)
    await db.prepare('UPDATE eatgomap_web_sessions SET expires_at = ? WHERE token_hash = ?').bind(Date.now() + 60000, key).run()
    assert.equal((await call(links, { token })).status, 200)
    assert.equal((await db.prepare('SELECT expires_at FROM eatgomap_web_sessions WHERE token_hash = ?').bind(key).first()).expires_at, Number.MAX_SAFE_INTEGER)
    await db.prepare('UPDATE eatgomap_web_sessions SET expires_at = 0 WHERE token_hash = ?').bind(key).run()
    assert.equal((await call(links, { token })).status, 409)
    assert.equal((await call(links, { token, method: 'DELETE' })).status, 409)
    assert.equal(partnerCalls.length, 0)
    assert.equal((await call(session, { method: 'POST', token })).status, 405)
    assert.equal((await call(session, { method: 'DELETE', token })).status, 200)
    assert.equal((await call(links, { token })).status, 401)
  } finally {
    partnerDown = false
    delete users['Bearer ' + token]
  }
})

test('一般網站拒絕內網、含私人 DNS 回應及非標準連接埠', async () => {
  const calls = []
  const fetcher = async href => {
    calls.push(href)
    return Response.json({ Status: 0, Answer: [{ type: 1, data: '104.21.63.82' }, { type: 28, data: '::1' }] })
  }
  for (const url of ['https://localhost/', 'https://127.1/', 'https://[::1]/', 'https://example.com:8443/', 'https://host.internal/']) {
    await preview(new URL(url), fetcher)
  }
  assert.equal(calls.length, 0)
  await preview(new URL('https://mixed.example.org/'), fetcher)
  assert.equal(calls.length, 2)
  assert.ok(calls.every(href => href.startsWith('https://cloudflare-dns.com/dns-query?')))
})

test('公開頁面逐欄使用備援，拒絕私人圖片並解析 JSON-LD 與文章主圖', async () => {
  const page = html => preview(new URL('https://twobunnytravel.tw/osaka-food-guide/'), async href =>
    href.includes('dns-query') ? publicDns() : new Response(html, { headers: { 'content-type': 'text/html' } }))
  const result = await page('<meta property="og:image" content="https://127.0.0.1/private"><meta property="og:image:secure_url" content="/food.jpg"><meta name="description" content="大阪 &amp; 京都"><script type="application/ld+json">{"@graph":[{"@type":"Article","headline":"美食地圖"}]}</script>')
  assert.equal(result.image, 'https://twobunnytravel.tw/food.jpg')
  assert.equal(result.title, '美食地圖')
  assert.equal(result.description, '大阪 & 京都')
  const article = await page('<article><h1>旅行</h1><img data-src="/map.jpg"></article>')
  assert.equal(article.title, '旅行')
  assert.equal(article.image, 'https://twobunnytravel.tw/map.jpg')
})

test('Threads 同一網址貼兩次仍可補圖，保留手動內容，沒有有效資料時只多試一次', async () => {
  let count = 0
  const url = 'https://www.threads.com/share/abc'
  const meta = await preview(new URL(url), async () => {
    count++
    return new Response('<title>Threads</title><meta property="og:description" content="大阪散步">', { headers: { 'content-type': 'text/html' } })
  })
  assert.equal(count, 2)
  assert.equal(meta.title, '')
  assert.equal(meta.description, '大阪散步')
  const path = '/api/eatgomap/web-links'
  const token = 'token-tako'
  const res = await call(path, { method: 'POST', token, body: { url: url + ' ' + url, title: '我的標題', note: '保留', tags: ['自訂'] } })
  assert.equal(res.status, 201)
  const id = (await res.json()).created_id
  await db.prepare("UPDATE eatgomap_web_links SET preview_title='', preview_image_url='', preview_description='', needs_preview=1 WHERE id=?").bind(id).run()
  const refreshed = await call(path + '/preview?missing=1&id=' + id, { method: 'POST', token })
  const saved = (await refreshed.json()).items.find(row => row.id === id)
  assert.equal(saved.needs_preview, 0)
  assert.deepEqual([saved.url, saved.manual_title, saved.note, saved.tags], [url, '我的標題', '保留', ['自訂']])
  assert.equal(saved.title, '網站原標題')
  assert.equal(saved.preview_description, '分享文章')
  assert.equal(saved.preview_image_url, 'https://www.threads.com/map.jpg')
})

test('Facebook 分享被導向登入頁只重試公開貼文，不保存登入頁或夾帶授權', async () => {
  const calls = []
  const result = await preview(new URL('https://www.facebook.com/share/r/abc?mibextid=x'), async (href, options) => {
    calls.push(href)
    assert.equal(options.headers.authorization, undefined)
    if (calls.length === 1) return Response.redirect('https://www.facebook.com/login/?next=%2Freel%2F123')
    return new Response('<meta property="og:title" content="大阪散步"><meta property="og:image" content="/photo.jpg">', { headers: { 'content-type': 'text/html' } })
  })
  assert.equal(calls[1], 'https://www.facebook.com/reel/123')
  assert.equal(result.title, '大阪散步')
  assert.equal(result.image, 'https://www.facebook.com/photo.jpg')
})

test('社群登入、瀏覽器更新和驗證頁均不作為預覽，限流不連續請求', async () => {
  for (const [host, title] of [['facebook.com', 'Log in to Facebook'], ['instagram.com', '更新你的瀏覽器'], ['threads.com', 'Just a moment...']]) {
    let count = 0
    const page = await preview(new URL('https://' + host + '/x'), async () => {
      count++
      return new Response('<title>' + title + '</title><meta property="og:image" content="/logo.png"><meta name="description" content="wrong">', { headers: { 'content-type': 'text/html' } })
    })
    assert.equal(count, 2)
    assert.deepEqual([page.title, page.image, page.description], ['', '', ''])
  }
  let hits = 0
  await preview(new URL('https://www.threads.com/share/demo'), async () => {
    hits++
    return new Response(null, { status: 429 })
  })
  assert.equal(hits, 1)
})

test('會員頭像僅本人可寫，雙方可讀，版本衝突或刪除不能讀回舊圖', async () => {
  const basePath = '/api/eatgomap/avatars'
  const image = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABQb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCZAKIZ/9k=', 'base64')
  const upload = (id, v, body = image, type = 'image/jpeg') => mf.dispatchFetch(base + basePath + '/me?id=' + id + '&v=' + v, {
    method: 'PUT', headers: { authorization: 'Bearer token-tako', 'content-type': type }, body
  })
  const julie = { token: 'token-julie' }
  const read = () => call(basePath + '/image?id=1&v=1', julie)
  partnerCalls = []
  partnerDown = true
  try {
    assert.equal((await call(basePath)).status, 401)
    assert.equal((await call(basePath, julie, otherMf)).status, 404)
    assert.equal((await upload(2, 0)).status, 400)
    assert.equal((await upload(1, 0, image, 'image/png')).status, 415)
    assert.equal((await upload(1, 0, new Uint8Array(500001))).status, 413)
    assert.equal((await upload(1, 0, image.subarray(0, 100))).status, 422)
    const exif = Buffer.concat([image.subarray(0, 2), Buffer.from([255, 225, 0, 4, 1, 1]), image.subarray(2)])
    assert.equal((await upload(1, 0, exif)).status, 422)
    assert.equal((await upload(1, 0)).status, 200)
    assert.equal((await upload(1, 0)).status, 409)
    const result = await read()
    assert.equal(result.headers.get('content-type'), 'image/jpeg')
    assert.deepEqual(Buffer.from(await result.arrayBuffer()), image)
    assert.equal((await upload(1, 1)).status, 200)
    assert.equal((await read()).status, 404)
    const remove = token => call(basePath + '/me?id=1&v=2', { method: 'DELETE', token })
    assert.equal((await remove('token-julie')).status, 400)
    assert.equal((await remove('token-tako')).status, 200)
    assert.equal((await upload(1, 2)).status, 409)
    assert.deepEqual(await (await call(basePath, julie)).json(), { viewer: 2, items: [{ user_id: 1, version: 3, present: 0 }] })
    assert.equal(partnerCalls.length, 0)
  } finally { partnerDown = false }
})
