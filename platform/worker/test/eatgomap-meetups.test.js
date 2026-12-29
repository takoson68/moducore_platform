import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'

const base = 'https://example.test'
const path = '/api/eatgomap/meetups'
const members = { tako: 1, julie: 2 }
let mf, openMf, otherMf, db, sequence = 0

// 每次登入回傳不同 token，貼近合作方行為。
async function partner(request) {
  const { avatar_code, device_name } = await request.json()
  const id = device_name === 'outsider' ? 3 : members[avatar_code]
  return Response.json({ data: { token: `${avatar_code}-${++sequence}`, user: { id, avatar_code } } }, { status: 201 })
}

async function migrate(target) {
  const dir = new URL('../migrations/eatgomap/', import.meta.url)
  for (const file of (await readdir(dir)).filter(name => name.endsWith('.sql')).sort()) {
    const statements = (await readFile(new URL(file, dir), 'utf8')).split(';').map(value => value.trim()).filter(Boolean)
    await target.batch(statements.map(statement => target.prepare(statement)))
  }
}

before(async () => {
  const sources = (await readdir(new URL('../src/', import.meta.url))).filter(name => !['chat-poc.js', 'private-chat-lab.js'].includes(name))
  const modules = ['index.js', ...sources.filter(name => name !== 'index.js')]
    .map(name => ({ type: 'ESModule', path: fileURLToPath(new URL(`../src/${name}`, import.meta.url)) }))
  const create = bindings => new Miniflare(convertV4MiniflareOptions({
    modules, compatibilityDate: '2026-10-19', compatibilityFlags: ['nodejs_compat'],
    bindings: { EATGOMAP_PARTNER_API_BASE_URL: 'https://partner.test/api/v1', ...bindings }, d1Databases: ['DB'], outboundService: partner
  }))
  mf = create({ PROJECT_ID: 'eatGoMap', EATGOMAP_PASSCODE: 'test-only-passcode' })
  openMf = create({ PROJECT_ID: 'eatGoMap' })
  otherMf = create({ PROJECT_ID: 'dineCore' })
  db = await mf.getD1Database('DB')
  await migrate(db)
  await migrate(await openMf.getD1Database('DB'))
})
after(async () => { await Promise.all([mf, openMf, otherMf].map(worker => worker?.dispose())) })
beforeEach(async () => {
  await db.batch(['eatgomap_notifications', 'eatgomap_meetups', 'eatgomap_passcode_attempts'].map(table => db.prepare('DELETE FROM ' + table)))
})

function call(target, { method = 'GET', body, token } = {}, worker = mf) {
  const headers = {}
  if (body !== undefined) headers['content-type'] = 'application/json'
  if (token) headers.authorization = 'Bearer ' + token
  return worker.dispatchFetch(base + target, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
}
async function signIn(avatar_code, worker = mf, device_name = 'test') {
  return (await (await call('/api/eatgomap/member-login', { method: 'POST', body: { avatar_code, device_name } }, worker)).json()).data.token
}
async function verified(name) {
  const token = await signIn(name)
  assert.equal((await call('/api/eatgomap/passcode', { method: 'POST', token, body: { passcode: 'test-only-passcode' } })).status, 200)
  return token
}
async function expectError(response, status, code) {
  assert.equal(response.status, status)
  assert.equal((await response.json()).error.code, code)
}
const key = () => crypto.randomUUID()
const plan = (extra = {}) => ({ request_id: key(), start_local: '2027-06-02T18:30', timezone: 'Asia/Tokyo', ...extra })
async function create(token, extra) {
  const response = await call(path, { method: 'POST', token, body: plan(extra) })
  assert.equal(response.status, 201)
  return (await response.json()).item
}
const put = (token, item, extra) => call(`${path}?id=${item.id}`, { method: 'PUT', token, body: plan({ version: item.version, ...extra }) })
const respond = (token, item, response, extra = {}) => call(`${path}/response?id=${item.id}`, { method: 'PUT', token, body: { request_id: key(), start_at: item.start_at, response, ...extra } })
const cancel = (token, item, request_id = key()) => call(`${path}/cancel?id=${item.id}`, { method: 'POST', token, body: { request_id } })
const read = async (token, id) => (await (await call(`${path}/item?id=${id}`, { token })).json()).item
const notices = async () => (await db.prepare('SELECT * FROM eatgomap_notifications ORDER BY id').all()).results
  .map(row => ({ type: row.type, to: row.recipient_id, from: row.actor_id, payload: JSON.parse(row.payload_json) }))

test('未登入、未通過通行碼、非成員與其他專案都不能存取', async () => {
  await expectError(await call(path), 401, 'PARTNER_AUTH_REQUIRED')
  const token = await signIn('tako')
  for (const [target, method, body] of [[path, 'GET'], [path, 'POST', plan()], [path + '?id=1', 'PUT', plan()], [path + '/item?id=1', 'GET'],
    [path + '/history', 'GET'], [path + '/response?id=1', 'PUT', {}], [path + '/cancel?id=1', 'POST', {}]]) {
    await expectError(await call(target, { method, token, body }), 403, 'PASSCODE_REQUIRED')
  }
  await expectError(await call(path, { token: await signIn('tako', mf, 'outsider') }), 403, 'MEMBER_ONLY')
  await expectError(await call(path, { token }, otherMf), 404, 'NOT_FOUND')
})

test('通行碼每台裝置輸入一次，換人沿用裝置憑證，登出後失效', async () => {
  const tako = await signIn('tako')
  const status = async token => (await (await call('/api/eatgomap/passcode', { token })).json()).verified
  assert.equal(await status(tako), false)
  const { device_token } = await (await call('/api/eatgomap/passcode', { method: 'POST', token: tako, body: { passcode: 'test-only-passcode' } })).json()
  assert.equal(await status(tako), true)
  assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM eatgomap_trusted_devices WHERE token_hash = ?').bind(device_token).first('n'), 0, '不保存原文')
  const julie = await signIn('julie')
  await expectError(await call(path, { token: julie }), 403, 'PASSCODE_REQUIRED')
  await expectError(await call('/api/eatgomap/passcode', { method: 'POST', token: julie, body: { device_token: 'a'.repeat(64) } }), 403, 'DEVICE_UNKNOWN')
  assert.equal((await call('/api/eatgomap/passcode', { method: 'POST', token: julie, body: { device_token } })).status, 200)
  assert.equal((await call(path, { token: julie })).status, 200)
  await call('/api/eatgomap/web-session', { method: 'DELETE', token: julie })
  await expectError(await call(path, { token: julie }), 401, 'PARTNER_AUTH_INVALID')
})

test('通行碼錯誤次數受限，同時送出也不能繞過，未設定時一律拒絕', async () => {
  const token = await signIn('tako')
  const attempt = passcode => call('/api/eatgomap/passcode', { method: 'POST', token, body: { passcode } })
  const statuses = (await Promise.all(Array.from({ length: 9 }, () => attempt('wrong')))).map(response => response.status)
  assert.equal(statuses.filter(status => status === 403).length, 5)
  assert.equal(statuses.filter(status => status === 429).length, 4)
  await expectError(await attempt('test-only-passcode'), 429, 'PASSCODE_LOCKED')
  await db.prepare('UPDATE eatgomap_passcode_attempts SET created_at = created_at - 960000').run()
  assert.equal((await attempt('test-only-passcode')).status, 200)
  const open = await signIn('tako', openMf)
  await expectError(await call('/api/eatgomap/passcode', { method: 'POST', token: open, body: { passcode: 'undefined' } }, openMf), 503, 'PASSCODE_NOT_CONFIGURED')
  await expectError(await call(path, { token: open }, openMf), 403, 'PASSCODE_REQUIRED')
})

test('只填時間即可建立，建立者可以參加，重送不重複建立或通知', async () => {
  const [tako, julie] = [await verified('tako'), await verified('julie')]
  const body = plan()
  const responses = await Promise.all([1, 2, 3].map(() => call(path, { method: 'POST', token: tako, body })))
  assert.deepEqual(responses.map(response => response.status).sort(), [200, 200, 201])
  const { items } = await (await call(path, { token: julie })).json()
  assert.equal(items.length, 1)
  assert.deepEqual(items[0].responses, { 1: 'going', 2: 'pending' })
  assert.equal(items[0].place, null)
  assert.equal(items[0].start_at, Date.parse('2027-06-02T09:30:00Z'))
  assert.equal(items[0].start_local, '2027-06-02T18:30')
  assert.deepEqual((await notices()).map(({ type, to, from }) => ({ type, to, from })), [{ type: 'created', to: 2, from: 1 }])
  await expectError(await call(path, { method: 'POST', token: julie, body }), 409, 'REQUEST_ID_CONFLICT')
})

test('拒絕不合法的時間、地點與過長內容', async () => {
  const tako = await verified('tako')
  const cases = [
    [{ start_local: undefined }, 'INVALID_TIME'], [{ timezone: 'Asia/Nowhere' }, 'INVALID_TIMEZONE'], [{ start_local: '2025-01-01T10:00' }, 'TIME_PASSED'],
    [{ end_local: '2027-06-02T18:30' }, 'INVALID_END'], [{ note: 'x'.repeat(1001) }, 'INVALID_TEXT'], [{ place: {} }, 'INVALID_PLACE'],
    [{ place: { name: 'A', latitude: 35 } }, 'INVALID_COORDINATES'], [{ place: { name: 'A', latitude: 95, longitude: 1 } }, 'INVALID_COORDINATES'],
    [{ place: { name: 'A', favorite_id: '1' } }, 'INVALID_PLACE'], [{ request_id: 'short' }, 'INVALID_REQUEST_ID']
  ]
  for (const [extra, code] of cases) await expectError(await call(path, { method: 'POST', token: tako, body: plan(extra) }), 422, code)
  assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM eatgomap_meetups').first('n'), 0)
  assert.equal((await create(tako, { note: '備'.repeat(1000) })).note.length, 1000)
})

test('兩人都能編輯，一次儲存一則通知，原樣儲存不通知，清除地點移除快照', async () => {
  const [tako, julie] = [await verified('tako'), await verified('julie')]
  let item = await create(tako)
  await respond(julie, item, 'going')
  const place = { name: '大阪燒肉', address: '心齋橋', google_place_id: 'abc', favorite_id: 7, latitude: 34.67, longitude: 135.5 }
  const changed = { place, purpose: '吃燒肉', note: '門口集合' }
  item = (await (await put(julie, item, changed)).json()).item
  assert.deepEqual(item.place, place)
  assert.deepEqual([item.updated_by, item.version, item.calendar_sequence], [2, 2, 1])
  assert.deepEqual(item.responses, { 1: 'going', 2: 'going' }, '換地點不重設意願')
  let last = (await notices()).at(-1)
  assert.deepEqual([last.type, last.to, last.payload.changes], ['place_changed', 1, ['place', 'purpose', 'note']])
  const count = (await notices()).length
  assert.equal((await (await put(tako, item, changed)).json()).item.version, 2)
  assert.equal((await notices()).length, count)
  item = (await (await put(tako, item, { purpose: '吃燒肉' })).json()).item
  assert.equal(item.place, null)
  const row = await db.prepare('SELECT latitude, longitude, favorite_id, details_json FROM eatgomap_meetups').first()
  assert.deepEqual([row.latitude, row.longitude, row.favorite_id], [null, null, null])
  assert.doesNotMatch(row.details_json, /燒肉店|心齋橋|abc|大阪/)
})

test('只有開始時間改變才重設意願', async () => {
  const [tako, julie] = [await verified('tako'), await verified('julie')]
  let item = await create(tako)
  await respond(julie, item, 'going')
  item = (await (await put(tako, item, { end_local: '2027-06-02T21:00' })).json()).item
  assert.deepEqual(item.responses, { 1: 'going', 2: 'going' })
  assert.equal(item.archive_at, item.end_at)
  // 同一時刻改用台灣時間顯示，不算改期。
  item = (await (await put(tako, item, { start_local: '2027-06-02T17:30', end_local: '2027-06-02T20:00', timezone: 'Asia/Taipei' })).json()).item
  assert.deepEqual(item.responses, { 1: 'going', 2: 'going' })
  item = (await (await put(julie, item, { start_local: '2027-06-03T18:30' })).json()).item
  assert.deepEqual(item.responses, { 1: 'pending', 2: 'going' })
  const last = (await notices()).at(-1)
  assert.deepEqual([last.type, last.to, last.payload.responses_reset], ['rescheduled', 1, true])
})

test('同時編輯只有一方成功，遺失回應後重送視為成功', async () => {
  const [tako, julie] = [await verified('tako'), await verified('julie')]
  const item = await create(tako)
  const results = await Promise.all([put(tako, item, { purpose: 'A' }), put(julie, item, { purpose: 'B' })])
  assert.deepEqual(results.map(result => result.status).sort(), [200, 409])
  await expectError(results.find(result => result.status === 409), 409, 'VERSION_CONFLICT')
  assert.equal((await notices()).length, 2)
  const latest = await read(tako, item.id)
  const body = plan({ version: latest.version, purpose: 'C' })
  const send = () => call(`${path}?id=${item.id}`, { method: 'PUT', token: tako, body })
  assert.equal((await send()).status, 200)
  const again = await send()
  assert.equal(again.status, 200)
  assert.equal((await again.json()).item.version, latest.version + 1)
  assert.equal((await notices()).length, 3)
})

test('兩人同時回覆不互相覆蓋，編輯與回覆並行都保留', async () => {
  const [tako, julie] = [await verified('tako'), await verified('julie')]
  const item = await create(tako)
  assert.deepEqual((await Promise.all([respond(tako, item, 'declined'), respond(julie, item, 'going')])).map(result => result.status), [200, 200])
  assert.deepEqual((await read(tako, item.id)).responses, { 1: 'declined', 2: 'going' })
  const responded = (await notices()).filter(notice => notice.type === 'responded')
  assert.deepEqual(responded.map(notice => [notice.from, notice.to, notice.payload.from, notice.payload.to]).sort(), [[1, 2, 'going', 'declined'], [2, 1, 'pending', 'going']])
  await Promise.all([put(tako, item, { note: '帶傘' }), respond(julie, item, 'declined')])
  const latest = await read(julie, item.id)
  assert.deepEqual([latest.note, latest.responses[2]], ['帶傘', 'declined'])
  const count = (await notices()).length
  assert.equal((await respond(julie, item, 'declined')).status, 200)
  assert.equal((await notices()).length, count, '相同意願不通知')
  await expectError(await respond(julie, item, 'maybe'), 422, 'INVALID_RESPONSE')
})

test('改期後不接受針對舊時間的回覆', async () => {
  const [tako, julie] = [await verified('tako'), await verified('julie')]
  const item = await create(tako)
  await put(tako, item, { start_local: '2027-06-05T12:00' })
  await expectError(await respond(julie, item, 'going'), 409, 'MEETUP_RESCHEDULED')
  assert.equal((await read(julie, item.id)).responses[2], 'pending')
})

test('畫面會員與登入會員不同時拒絕寫入', async () => {
  const tako = await verified('tako')
  const item = await create(tako, { actor_id: 1 })
  assert.equal((await (await call(path, { token: tako })).json()).viewer, 1)
  await expectError(await call(path, { method: 'POST', token: tako, body: plan({ actor_id: 2 }) }), 409, 'MEMBER_CHANGED')
  await expectError(await put(tako, item, { actor_id: 2 }), 409, 'MEMBER_CHANGED')
  await expectError(await respond(tako, item, 'declined', { actor_id: 2 }), 409, 'MEMBER_CHANGED')
  await expectError(await call(`${path}/cancel?id=${item.id}`, { method: 'POST', token: tako, body: { request_id: key(), actor_id: 2 } }), 409, 'MEMBER_CHANGED')
})

test('取消只通知一次，立即進入歷史，之後禁止寫入', async () => {
  const [tako, julie] = [await verified('tako'), await verified('julie')]
  const item = await create(tako, { purpose: '下午茶' })
  const results = await Promise.all([cancel(tako, item), cancel(julie, item), cancel(tako, item)])
  assert.deepEqual(results.map(result => result.status), [200, 200, 200])
  const cancelled = (await notices()).filter(notice => notice.type === 'cancelled')
  assert.equal(cancelled.length, 1)
  assert.equal(cancelled[0].payload.purpose, '下午茶')
  const latest = await read(julie, item.id)
  assert.deepEqual([latest.status, latest.calendar_sequence, cancelled[0].from], ['cancelled', 1, latest.cancelled_by])
  assert.equal((await (await call(path, { token: julie })).json()).items.length, 0)
  assert.equal((await (await call(path + '/history', { token: julie })).json()).items[0].id, item.id)
  await expectError(await put(julie, latest, { note: '舊畫面' }), 409, 'MEETUP_CANCELLED')
  await expectError(await respond(julie, item, 'going'), 409, 'MEETUP_CANCELLED')
})

test('結束後唯讀，歷史每頁 20 筆且同時刻不重複遺漏', async () => {
  const tako = await verified('tako')
  const item = await create(tako)
  const past = Date.now() - 86400000
  await db.prepare('UPDATE eatgomap_meetups SET start_at = ?, archive_at = ? WHERE id = ?').bind(past, past + 1, item.id).run()
  assert.equal((await read(tako, item.id)).status, 'ended')
  await expectError(await put(tako, item, { note: 'x' }), 409, 'MEETUP_ENDED')
  await expectError(await cancel(tako, item), 409, 'MEETUP_ENDED')
  await expectError(await respond(tako, { ...item, start_at: past }, 'declined'), 409, 'MEETUP_ENDED')
  const columns = 'created_by, updated_by, start_at, archive_at, timezone, details_json, last_request_id, created_at, updated_at'
  await db.batch(Array.from({ length: 24 }, (_, index) => db.prepare(`INSERT INTO eatgomap_meetups (${columns}, create_request_id)
    SELECT ${columns}, ? FROM eatgomap_meetups WHERE id = ?`).bind('copy-' + index, item.id)))
  const first = await (await call(path + '/history', { token: tako })).json()
  const second = await (await call(path + '/history?cursor=' + first.next_cursor, { token: tako })).json()
  assert.deepEqual([first.items.length, second.items.length, second.next_cursor], [20, 5, null])
  assert.equal(new Set([...first.items, ...second.items].map(row => row.id)).size, 25)
  await expectError(await call(path + '/history?cursor=x', { token: tako }), 422, 'INVALID_CURSOR')
  await expectError(await call(path + '/item?id=999999', { token: tako }), 404, 'MEETUP_NOT_FOUND')
})
