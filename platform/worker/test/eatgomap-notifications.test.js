import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { createDecipheriv, createECDH, hkdfSync, randomBytes, verify, createPublicKey } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { Miniflare, convertV4MiniflareOptions } from 'miniflare'
import { encryptPayload, fromBase64Url, isPushEndpoint, toBase64Url } from '../src/eatgomap-web-push.js'
import { createReminders, deliverPushes } from '../src/eatgomap-notifications.js'

const base = 'https://example.test'
const api = '/api/eatgomap'
const MINUTE = 60000
let mf, db, vapid, sequence = 0, sent = [], respond = () => 201

async function outbound(request) {
  const url = new URL(request.url)
  if (url.hostname === 'partner.test') {
    const { avatar_code } = await request.json()
    return Response.json({ data: { token: `${avatar_code}-${++sequence}`, user: { id: avatar_code === 'tako' ? 1 : 2, avatar_code } } }, { status: 201 })
  }
  const status = respond(url)
  sent.push({ url: request.url, headers: Object.fromEntries(request.headers), body: Buffer.from(await request.arrayBuffer()), status })
  return new Response(null, { status })
}

before(async () => {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  vapid = {
    EATGOMAP_VAPID_PUBLIC_KEY: toBase64Url(await crypto.subtle.exportKey('raw', pair.publicKey)),
    EATGOMAP_VAPID_PRIVATE_KEY: (await crypto.subtle.exportKey('jwk', pair.privateKey)).d, EATGOMAP_VAPID_SUBJECT: base
  }
  const files = (await readdir(new URL('../src/', import.meta.url))).filter(name => !['chat-poc.js', 'private-chat-lab.js', 'index.js'].includes(name))
  mf = new Miniflare(convertV4MiniflareOptions({
    modules: ['index.js', ...files].map(name => ({ type: 'ESModule', path: fileURLToPath(new URL(`../src/${name}`, import.meta.url)) })),
    compatibilityDate: '2026-10-19', compatibilityFlags: ['nodejs_compat'], d1Databases: ['DB'], outboundService: outbound,
    bindings: { PROJECT_ID: 'eatGoMap', EATGOMAP_PASSCODE: 'test-only-passcode', EATGOMAP_PARTNER_API_BASE_URL: 'https://partner.test/api/v1', ...vapid }
  }))
  db = await mf.getD1Database('DB')
  const dir = new URL('../migrations/eatgomap/', import.meta.url)
  for (const file of (await readdir(dir)).filter(name => name.endsWith('.sql')).sort()) {
    const statements = (await readFile(new URL(file, dir), 'utf8')).split(';').map(value => value.trim()).filter(Boolean)
    await db.batch(statements.map(statement => db.prepare(statement)))
  }
})
after(() => mf?.dispose())
beforeEach(async () => {
  await db.batch(['notifications', 'meetups', 'push_subscriptions', 'calendar_feeds', 'passcode_attempts'].map(table => db.prepare(`DELETE FROM eatgomap_${table}`)))
  sent = []
  respond = () => 201
})

async function call(path, { method = 'GET', body, token } = {}) {
  const response = await mf.dispatchFetch(base + api + path, {
    method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body && JSON.stringify(body)
  })
  return { status: response.status, headers: response.headers, body: await (response.headers.get('content-type')?.includes('json') ? response.json() : response.text()) }
}
async function member(avatar_code) {
  const { body } = await call('/member-login', { method: 'POST', body: { avatar_code, device_name: 'test' } })
  const { token } = body.data
  assert.equal((await call('/passcode', { method: 'POST', token, body: { passcode: 'test-only-passcode' } })).status, 200)
  return token
}
const plan = extra => ({ request_id: crypto.randomUUID(), start_local: '2027-06-02T18:30', timezone: 'Asia/Tokyo', ...extra })
async function create(token, extra) {
  const { status, body } = await call('/meetups', { method: 'POST', token, body: plan(extra) })
  assert.equal(status, 201)
  return body.item
}
const edit = (token, item, extra) => call(`/meetups?id=${item.id}`, { method: 'PUT', token, body: plan({ version: item.version, ...extra }) })
const answer = (token, item, response) => call(`/meetups/response?id=${item.id}`, { method: 'PUT', token, body: { request_id: crypto.randomUUID(), start_at: item.start_at, response } })
const cancel = (token, item) => call(`/meetups/cancel?id=${item.id}`, { method: 'POST', token, body: { request_id: crypto.randomUUID() } })

function device(name) {
  const ecdh = createECDH('prime256v1')
  ecdh.generateKeys()
  const auth = randomBytes(16)
  return { ecdh, auth, body: { endpoint: `https://web.push.apple.com/${name}`, p256dh: ecdh.getPublicKey('base64url'), auth: auth.toString('base64url') } }
}
async function enable(token, name) {
  const target = device(name)
  assert.equal((await call('/push', { method: 'POST', token, body: target.body })).status, 200)
  return target
}
// 以接收端角度解密，確認瀏覽器能讀到內容。
function open({ ecdh, auth }, body) {
  const salt = body.subarray(0, 16), sender = body.subarray(21, 86)
  const secret = Buffer.from(hkdfSync('sha256', ecdh.computeSecret(sender), auth, Buffer.concat([Buffer.from('WebPush: info\0'), ecdh.getPublicKey(), sender]), 32))
  const key = Buffer.from(hkdfSync('sha256', secret, salt, 'Content-Encoding: aes128gcm\0', 16))
  const nonce = Buffer.from(hkdfSync('sha256', secret, salt, 'Content-Encoding: nonce\0', 12))
  const decipher = createDecipheriv('aes-128-gcm', key, nonce)
  decipher.setAuthTag(body.subarray(-16))
  const text = Buffer.concat([decipher.update(body.subarray(86, -16)), decipher.final()])
  assert.equal(text.at(-1), 2)
  return JSON.parse(text.subarray(0, -1))
}
async function until(check) {
  for (let count = 0; count < 100; count++) {
    if (await check()) return
    await new Promise(resolve => setTimeout(resolve, 20))
  }
  assert.fail('等待逾時')
}
const rows = async () => (await db.prepare('SELECT * FROM eatgomap_notifications ORDER BY id').all()).results
const settled = () => until(async () => (await rows()).every(row => row.push_state !== 'pending'))
const list = async (token, query = '') => (await call('/notifications' + query, { token })).body
const moveStart = (id, start, set = 0) => db.prepare('UPDATE eatgomap_meetups SET start_at = ?, archive_at = ?, start_set_at = ? WHERE id = ?').bind(start, start + 180 * MINUTE, set, id).run()

test('加密結果符合 RFC 8291 標準範例', async () => {
  const curve = { name: 'ECDH', namedCurve: 'P-256' }
  const sender = fromBase64Url('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8')
  const jwk = { kty: 'EC', crv: 'P-256', x: toBase64Url(sender.slice(1, 33)), y: toBase64Url(sender.slice(33)) }
  const keyPair = {
    publicKey: await crypto.subtle.importKey('jwk', jwk, curve, true, []),
    privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, curve, false, ['deriveBits'])
  }
  const result = await encryptPayload('When I grow up, I want to be a watermelon', {
    p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg'
  }, { keyPair, salt: fromBase64Url('DGv6ra1nlYgDCS1FRnbzlw') })
  assert.equal(toBase64Url(result), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN')
})

test('只接受瀏覽器廠商的推播端點', () => {
  for (const value of ['https://web.push.apple.com/x', 'https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x']) assert.ok(isPushEndpoint(value))
  for (const value of ['http://web.push.apple.com/x', 'https://push.apple.com.evil.test/x', 'https://evilpush.apple.com.test/', 'https://127.0.0.1/', 'https://fcm.googleapis.com:8443/x', null]) assert.ok(!isPushEndpoint(value))
})

test('異動後立即推給對方，內容可解密、簽章有效且不含備註', async () => {
  const [tako, julie] = [await member('tako'), await member('julie')]
  const phone = await enable(julie, 'julie')
  await enable(tako, 'tako')
  const item = await create(tako, { purpose: '吃燒肉', note: '私人備註' })
  await settled()
  assert.equal(sent.length, 1)
  const [push] = sent
  assert.equal(push.url, 'https://web.push.apple.com/julie')
  const message = open(phone, push.body)
  assert.deepEqual([message.title, message.body, message.url, message.user, message.unread], ['Tako 約了新的聚會', '6/2 週三 18:30 日本時間 · 吃燒肉', `/?meetup=${item.id}`, 2, 1])
  assert.doesNotMatch(JSON.stringify(message), /私人備註/)
  const [, token, key] = /^vapid t=(.+), k=(.+)$/.exec(push.headers.authorization)
  const [head, claims, signature] = token.split('.')
  assert.equal(JSON.parse(Buffer.from(claims, 'base64url')).aud, 'https://web.push.apple.com')
  const raw = Buffer.from(key, 'base64url')
  const publicKey = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') } })
  assert.ok(verify('sha256', Buffer.from(head + '.' + claims), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')))
})

test('通知文字、未讀篩選與已讀範圍', async () => {
  const [tako, julie] = [await member('tako'), await member('julie')]
  let item = await create(tako, { purpose: '下午茶' })
  const second = await create(tako)
  item = (await edit(tako, item, { purpose: '晚餐', note: '帶傘' })).body.item
  await answer(julie, item, 'going')
  assert.deepEqual((await list(tako)).items.map(row => row.title), ['Julie 將參加意願從待確認改為可以參加'])
  const mine = await list(julie)
  assert.deepEqual([mine.unread, mine.viewer, mine.items[0].title], [3, 2, 'Tako 更新了聚會目的與備註'])
  const detail = (await call(`/meetups/item?id=${item.id}`, { token: julie })).body
  const marked = await call('/notifications/read', { method: 'POST', token: julie, body: { subject_id: item.id, before: detail.server_time } })
  assert.equal(marked.body.unread, 1)
  assert.deepEqual((await list(julie, '?unread=1')).items.map(row => row.subject_id), [second.id])
  assert.equal((await list(tako)).unread, 1, '不影響另一位的已讀')
  // 讀取後才產生的通知保留未讀。
  await db.prepare('UPDATE eatgomap_notifications SET read_at = NULL, created_at = ? WHERE subject_id = ?').bind(detail.server_time + 1, item.id).run()
  assert.equal((await call('/notifications/read', { method: 'POST', token: julie, body: { subject_id: item.id, before: detail.server_time } })).body.unread, 3)
  await cancel(tako, second)
  assert.equal((await list(julie)).items[0].title, 'Tako 已取消聚會')
})

test('通知每頁 20 筆，未驗證者不能讀取或訂閱', async () => {
  const tako = await member('tako')
  const julie = await member('julie')
  for (let count = 0; count < 21; count++) await create(tako)
  const first = await list(julie)
  const next = await list(julie, '?cursor=' + first.next_cursor)
  assert.deepEqual([first.items.length, next.items.length, next.next_cursor], [20, 1, null])
  const { token } = (await call('/member-login', { method: 'POST', body: { avatar_code: 'tako', device_name: 'x' } })).body.data
  for (const [path, method] of [['/notifications', 'GET'], ['/push', 'GET'], ['/push', 'POST'], ['/push/test', 'POST'], ['/calendar', 'GET'], ['/calendar', 'POST'], ['/meetups/ics?id=1', 'GET']]) {
    assert.equal((await call(path, { method, token, body: method === 'POST' ? {} : undefined })).status, 403, path)
  }
})

test('登出或換人後，舊會員不再收到', async () => {
  const [tako, julie] = [await member('tako'), await member('julie')]
  await enable(julie, 'shared')
  await call('/web-session', { method: 'DELETE', token: julie })
  const item = await create(tako)
  await settled()
  assert.equal(sent.length, 0)
  const again = await member('tako')
  await enable(again, 'shared')
  assert.equal((await db.prepare('SELECT COUNT(*) AS total FROM eatgomap_push_subscriptions').first('total')), 1)
  const other = await member('julie')
  await answer(other, item, 'going')
  await settled()
  assert.deepEqual(sent.map(push => push.url), ['https://web.push.apple.com/shared'])
  await call('/push', { method: 'DELETE', token: again })
  await answer(other, item, 'declined')
  await settled()
  assert.equal(sent.length, 1, '停用後不再發送')
})

test('失效裝置移除，暫時失敗只重試未送達的裝置', async () => {
  const [tako, julie, second, third] = [await member('tako'), await member('julie'), await member('julie'), await member('julie')]
  await enable(julie, 'ok'); await enable(second, 'busy'); await enable(third, 'gone')
  respond = url => ({ '/ok': 201, '/busy': 503, '/gone': 410 })[url.pathname]
  await create(tako)
  await until(async () => (await rows())[0].push_done_json !== '[]')
  const [row] = await rows()
  assert.deepEqual([row.push_state, row.push_attempts, JSON.parse(row.push_done_json).length], ['pending', 1, 1])
  assert.equal(await db.prepare('SELECT COUNT(*) AS total FROM eatgomap_push_subscriptions').first('total'), 2)
  sent = []
  respond = () => 201
  const worker = await mf.getWorker()
  await worker.scheduled({ cron: '* * * * *' })
  assert.equal(sent.length, 0, '未到重試時間')
  await db.prepare('UPDATE eatgomap_notifications SET push_after = 0').run()
  await Promise.all([worker.scheduled({ cron: '* * * * *' }), worker.scheduled({ cron: '* * * * *' })])
  assert.deepEqual(sent.map(push => new URL(push.url).pathname), ['/busy'], '同時執行也只送一次')
  assert.equal((await rows())[0].push_state, 'sent')
})

test('行前提醒：略過無法參加者，改期、取消與臨時建立不誤發', async () => {
  const [tako, julie] = [await member('tako'), await member('julie')]
  const now = Date.now()
  const [soon, declined, late, far, cancelled] = [await create(tako), await create(tako), await create(tako), await create(tako), await create(tako)]
  await answer(julie, declined, 'declined')
  await cancel(tako, cancelled)
  await moveStart(soon.id, now + 30 * MINUTE)
  await moveStart(declined.id, now + 20 * MINUTE)
  await moveStart(late.id, now + 20 * MINUTE, now)
  await moveStart(far.id, now + 31 * MINUTE)
  await moveStart(cancelled.id, now + 20 * MINUTE)
  await createReminders({ DB: db }, now)
  await createReminders({ DB: db }, now + MINUTE)
  const found = async () => (await rows()).filter(row => row.type === 'reminder').map(row => [row.subject_id, row.recipient_id])
  const first = (await found()).slice(0, 3).map(String).sort()
  assert.deepEqual(first, [[soon.id, 1], [soon.id, 2], [declined.id, 1]].map(String).sort())
  // 第二次執行時 far 已進入 30 分鐘內，且其他場次不重複。
  assert.deepEqual((await found()).slice(3), [[far.id, 1], [far.id, 2]])
  assert.ok(!(await found()).some(([id]) => id === late.id || id === cancelled.id))
})

test('提醒送出前重新確認時間，過期通知不補送', async () => {
  const tako = await member('tako')
  const phone = await enable(tako, 'tako')
  const now = Date.now()
  const [keep, moved] = [await create(tako), await create(tako)]
  await moveStart(keep.id, now + 25 * MINUTE)
  await moveStart(moved.id, now + 25 * MINUTE)
  await createReminders({ DB: db }, now)
  await moveStart(moved.id, now + 600 * MINUTE)
  await (await mf.getWorker()).scheduled({ cron: '* * * * *' })
  assert.equal(sent.length, 1)
  assert.equal(open(phone, sent[0].body).title, '聚會 25 分鐘後開始')
  assert.ok(Number(sent[0].headers.ttl) <= 25 * 60)
  await db.prepare("UPDATE eatgomap_notifications SET push_state = 'pending', push_after = 0, created_at = ?").bind(now - 61 * MINUTE).run()
  await (await mf.getWorker()).scheduled({ cron: '* * * * *' })
  assert.equal(sent.length, 1)
})

test('測試通知不計入未讀，未啟用時說明原因', async () => {
  const tako = await member('tako')
  assert.equal((await call('/push/test', { method: 'POST', token: tako })).body.error.code, 'PUSH_NOT_ENABLED')
  assert.deepEqual((await call('/push', { token: tako })).body, { available: true, public_key: vapid.EATGOMAP_VAPID_PUBLIC_KEY, enabled: false })
  const phone = await enable(tako, 'tako')
  assert.equal((await call('/push/test', { method: 'POST', token: tako })).status, 200)
  assert.deepEqual([open(phone, sent[0].body).title, (await list(tako)).unread], ['測試通知', 0])
  assert.equal((await call('/push', { method: 'POST', token: tako, body: { ...phone.body, endpoint: 'https://internal.test/' } })).status, 422)
  await deliverPushes({ DB: null })
})

const unfold = text => text.replaceAll('\r\n ', '')
test('單場匯出含提醒與摺行，取消後改為取消紀錄', async () => {
  const tako = await member('tako')
  const item = await create(tako, { purpose: '燒肉, 清酒; 二\\次會', note: '訂位姓名：陳先生🍺'.repeat(8) + '\n門口集合', place: { name: 'HARU', address: '大阪市' } })
  const { content, filename } = (await call('/meetups/ics?id=' + item.id, { token: tako })).body
  assert.equal(filename, `eatgomap-meetup-${item.id}.ics`)
  for (const line of content.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75 && !line.includes('\n') && !line.includes('\uFFFD'))
  assert.ok(content.endsWith('END:VCALENDAR\r\n'))
  const text = unfold(content)
  for (const part of [`UID:meetup-${item.id}@eatgomap.app`, 'SEQUENCE:0', 'DTSTART:20270602T093000Z', 'DTEND:20270602T113000Z', 'SUMMARY:燒肉\\, 清酒\\; 二\\\\次會',
    'LOCATION:HARU 大阪市', '陳先生🍺\\n門口集合\\n\\n在 EatGoMap 查看聚會', `URL:${base}/?meetup=${item.id}`, 'STATUS:CONFIRMED', 'TRIGGER:-PT30M', 'METHOD:PUBLISH']) assert.ok(text.includes(part), part)
  await cancel(tako, item)
  const after = unfold((await call('/meetups/ics?id=' + item.id, { token: tako })).body.content)
  assert.ok(after.includes('STATUS:CANCELLED') && after.includes('SEQUENCE:1') && after.includes('METHOD:CANCEL') && !after.includes('VALARM'))
})

test('訂閱依本人意願更新，重設與停用只影響自己', async () => {
  const [tako, julie] = [await member('tako'), await member('julie')]
  const item = await create(tako, { purpose: '看電影', note: '私人備註' })
  const read = async url => { const target = new URL(url); return call(target.pathname.replace(api, '') + target.search) }
  assert.deepEqual((await call('/calendar', { token: tako })).body, { enabled: false, include_note: false })
  const mine = (await call('/calendar', { method: 'POST', token: tako, body: {} })).body.url
  const hers = (await call('/calendar', { method: 'POST', token: julie, body: {} })).body.url
  const feed = await read(mine)
  assert.match(feed.headers.get('content-type'), /^text\/calendar/)
  assert.ok(feed.body.includes('SUMMARY:看電影') && !feed.body.includes('私人備註') && !feed.body.includes('VALARM'))
  assert.ok(!feed.body.includes(new URL(mine).searchParams.get('key')), '連結不含訂閱密鑰')
  assert.ok(!JSON.stringify((await db.prepare('SELECT * FROM eatgomap_calendar_feeds').all()).results).includes(new URL(mine).searchParams.get('key')))
  await call('/calendar', { method: 'PUT', token: tako, body: { include_note: true } })
  assert.ok(unfold((await read(mine)).body).includes('私人備註'))
  await answer(julie, item, 'declined')
  assert.ok(!(await read(hers)).body.includes('VEVENT') && (await read(mine)).body.includes('VEVENT'))
  await cancel(tako, item)
  assert.ok(!(await read(mine)).body.includes('VEVENT'))
  const renewed = (await call('/calendar', { method: 'POST', token: tako, body: {} })).body.url
  assert.deepEqual([(await read(mine)).status, (await read(renewed)).status, (await read(hers)).status], [404, 200, 200])
  assert.deepEqual((await call('/calendar', { method: 'DELETE', token: tako })).body, { enabled: false, include_note: true })
  assert.deepEqual([(await read(renewed)).status, (await read(hers)).status], [404, 200])
})
