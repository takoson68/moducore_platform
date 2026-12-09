import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'

const base = 'https://example.test'
const partnerBase = 'https://partner.test/api/v1'
let mf, otherMf, db

// 模擬合作方：token-tako → user 1、token-julie → user 2；Place 12 為收藏、13 已取消收藏、其他不存在
const users = { 'Bearer token-tako': { id: 1, display_name: 'Tako', avatar_code: 'tako' }, 'Bearer token-julie': { id: 2, display_name: 'Julie', avatar_code: 'julie' } }
let partnerCalls = []
let partnerDown = false
function partner(request) {
  const url = new URL(request.url)
  const authorization = request.headers.get('authorization')
  partnerCalls.push(`${url.pathname} ${authorization}`)
  if (partnerDown) return new Response('down', { status: 503 })
  if (!users[authorization]) return Response.json({ message: 'Unauthenticated.' }, { status: 401 })
  if (url.pathname === '/api/v1/me') return Response.json({ data: users[authorization] })
  const match = url.pathname.match(/^\/api\/v1\/places\/(\d+)$/)
  if (match && match[1] === '12') return Response.json({ data: { id: 12, check_ins_count: 0, is_archived: false } })
  if (match && match[1] === '13') return Response.json({ data: { id: 13, check_ins_count: 2, is_archived: true } })
  return Response.json({ message: 'Not found' }, { status: 404 })
}

const modules = ['index.js', 'auth.js', 'credentials.js', 'employees.js', 'response.js', 'eatgomap-favorites.js', 'eatgomap-partner.js', 'eatgomap-place-extras.js', 'yi-ly-corpus.js', 'indexeddb-backups.js'].map(name => ({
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
})

after(async () => { await Promise.all([mf?.dispose(), otherMf?.dispose()]) })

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

test('兩人可分別標記同一間店，店只有一筆、標記各自一列', async () => {
  const tako = await call('/api/eatgomap/place-marks', { method: 'PUT', token: 'token-tako', body: { placeId: 12, kind: 'want' } })
  assert.equal(tako.status, 200)
  const takoBody = await tako.json()
  assert.equal(takoBody.created, true)
  assert.deepEqual(takoBody.item.marks.want.map(mark => mark.user_id), [1])

  const again = await (await call('/api/eatgomap/place-marks', { method: 'PUT', token: 'token-tako', body: { placeId: 12, kind: 'want' } })).json()
  assert.equal(again.created, false, '重複標記視為成功但不新增')

  const julie = await (await call('/api/eatgomap/place-marks', { method: 'PUT', token: 'token-julie', body: { placeId: '12', kind: 'recommend' } })).json()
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
  assert.deepEqual(await columns('eatgomap_place_extras'), ['place_id', 'extra', 'created_at', 'updated_at'])
  assert.deepEqual(await columns('eatgomap_place_marks'), ['place_id', 'user_id', 'kind', 'created_at'])
  await assert.rejects(db.prepare("INSERT INTO eatgomap_place_marks (place_id, user_id, kind) VALUES (12, 1, 'love')").run())
  await assert.rejects(db.prepare("INSERT INTO eatgomap_place_extras (place_id, extra) VALUES (50, 'not json')").run())
})
