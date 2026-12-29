import { requireVerifiedMember } from './eatgomap-member-access.js'
import { notificationText } from './eatgomap-meetup-text.js'
import { webSessionHash } from './eatgomap-partner.js'
import { fromBase64Url, isPushEndpoint, pushConfigured, sendPush } from './eatgomap-web-push.js'
import { HttpError, json, readJson } from './response.js'

const PAGE_SIZE = 20
const MINUTE = 60 * 1000
const REMINDER_MS = 30 * MINUTE
const BATCH_SIZE = 20
const LEASE_MS = 2 * MINUTE
const MAX_ATTEMPTS = 5
const PUSH_EXPIRES_MS = 60 * MINUTE
const EVENT_TTL_SECONDS = 24 * 60 * 60

const unreadCount = (env, userId) => env.DB.prepare(`SELECT COUNT(*) AS total FROM eatgomap_notifications
  WHERE recipient_id = ? AND category = 'meetup' AND read_at IS NULL`).bind(userId).first('total')

export async function listNotifications(request, env) {
  const { id: viewer } = await requireVerifiedMember(request, env)
  const query = new URL(request.url).searchParams
  const cursor = query.get('cursor') ?? String(Number.MAX_SAFE_INTEGER)
  if (!/^\d{1,16}$/.test(cursor)) throw new HttpError(422, 'INVALID_CURSOR', '請重新載入通知。')
  const now = Date.now()
  const [{ results }, unread] = await Promise.all([
    env.DB.prepare(`SELECT * FROM eatgomap_notifications WHERE recipient_id = ?1 AND category = 'meetup' AND id < ?2
      AND (?3 = 0 OR read_at IS NULL) ORDER BY id DESC LIMIT ?4`)
      .bind(viewer, Number(cursor), query.get('unread') === '1' ? 1 : 0, PAGE_SIZE + 1).all(),
    unreadCount(env, viewer)
  ])
  const page = results.slice(0, PAGE_SIZE)
  return json({
    viewer, unread, server_time: now, next_cursor: results.length > PAGE_SIZE ? String(page.at(-1).id) : null,
    items: page.map(row => ({
      id: row.id, category: row.category, type: row.type, subject_id: row.subject_id, actor_id: row.actor_id, created_at: row.created_at,
      read: row.read_at !== null, ...notificationText({ ...row, payload: JSON.parse(row.payload_json) }, now)
    }))
  })
}

// 只標記詳情讀取當下已存在的通知，之後才產生的保留未讀。
export async function readNotifications(request, env) {
  const { id: viewer } = await requireVerifiedMember(request, env)
  const { subject_id, before } = await readJson(request)
  if (!Number.isSafeInteger(subject_id) || subject_id <= 0 || !Number.isSafeInteger(before) || before <= 0) {
    throw new HttpError(422, 'INVALID_NOTIFICATION', '通知資料不正確。')
  }
  const now = Date.now()
  await env.DB.prepare(`UPDATE eatgomap_notifications SET read_at = ?1
    WHERE recipient_id = ?2 AND category = 'meetup' AND subject_id = ?3 AND created_at <= ?4 AND read_at IS NULL`)
    .bind(now, viewer, subject_id, before).run()
  return json({ unread: await unreadCount(env, viewer), server_time: now })
}

export async function pushStatus(request, env) {
  await requireVerifiedMember(request, env)
  const enabled = await env.DB.prepare('SELECT 1 AS ok FROM eatgomap_push_subscriptions WHERE session_hash = ?')
    .bind(await webSessionHash(request)).first()
  return json({ available: pushConfigured(env), public_key: pushConfigured(env) ? env.EATGOMAP_VAPID_PUBLIC_KEY : null, enabled: Boolean(enabled) })
}

// 訂閱綁定目前登入。同一裝置換人後重新登記，舊會員即不再收到。
export async function subscribePush(request, env) {
  const { id: userId } = await requireVerifiedMember(request, env)
  if (!pushConfigured(env)) throw new HttpError(503, 'PUSH_NOT_CONFIGURED', '推播服務尚未設定。')
  const { endpoint, p256dh, auth } = await readJson(request)
  const validKey = (value, size) => {
    try { return typeof value === 'string' && /^[\w-]+$/.test(value) && fromBase64Url(value).length === size } catch { return false }
  }
  if (!isPushEndpoint(endpoint) || !validKey(p256dh, 65) || !validKey(auth, 16)) {
    throw new HttpError(422, 'INVALID_SUBSCRIPTION', '這個瀏覽器的推播資料無法使用。')
  }
  const session = await webSessionHash(request)
  const now = Date.now()
  await env.DB.batch([
    env.DB.prepare('DELETE FROM eatgomap_push_subscriptions WHERE session_hash = ? AND endpoint <> ?').bind(session, endpoint),
    env.DB.prepare(`INSERT INTO eatgomap_push_subscriptions (user_id, session_hash, endpoint, p256dh, auth, created_at, updated_at)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6) ON CONFLICT (endpoint) DO UPDATE SET
        user_id = ?1, session_hash = ?2, p256dh = ?4, auth = ?5, failure_count = 0, updated_at = ?6`)
      .bind(userId, session, endpoint, p256dh, auth, now)
  ])
  return json({ enabled: true })
}

export async function unsubscribePush(request, env) {
  await requireVerifiedMember(request, env)
  await env.DB.prepare('DELETE FROM eatgomap_push_subscriptions WHERE session_hash = ?').bind(await webSessionHash(request)).run()
  return json({ enabled: false })
}

export async function testPush(request, env) {
  const { id: userId } = await requireVerifiedMember(request, env)
  const device = pushConfigured(env) && await env.DB.prepare('SELECT * FROM eatgomap_push_subscriptions WHERE session_hash = ?')
    .bind(await webSessionHash(request)).first()
  if (!device) throw new HttpError(409, 'PUSH_NOT_ENABLED', '請先開啟這台裝置的推播通知。')
  const now = Date.now()
  const result = await sendPush(env, device, {
    user: userId, title: '測試通知', body: '這台裝置可以收到聚會通知。', url: '/', tag: 'test', unread: await unreadCount(env, userId), at: now
  }, { ttl: 60, topic: 'test' })
  if (result === 'gone') {
    await env.DB.prepare('DELETE FROM eatgomap_push_subscriptions WHERE id = ?').bind(device.id).run()
    throw new HttpError(409, 'PUSH_NOT_ENABLED', '這台裝置的推播已失效，請重新開啟。')
  }
  if (result !== 'sent') throw new HttpError(502, 'PUSH_FAILED', '推播服務暫時無法使用，請稍後再試。')
  return json({ sent: true })
}

async function stillRelevant(env, row, payload, now) {
  if (row.read_at !== null) return false
  if (row.type !== 'reminder') return true
  const meetup = await env.DB.prepare('SELECT status, start_at, details_json FROM eatgomap_meetups WHERE id = ?').bind(row.subject_id).first()
  return meetup?.status === 'active' && meetup.start_at === payload.start_at && meetup.start_at > now &&
    JSON.parse(meetup.details_json).responses[row.recipient_id] !== 'declined'
}

async function deliver(env, row, now) {
  const payload = JSON.parse(row.payload_json)
  const finish = (state, done, after = 0) => env.DB.prepare('UPDATE eatgomap_notifications SET push_state = ?, push_done_json = ?, push_after = ? WHERE id = ?')
    .bind(state, JSON.stringify(done), after, row.id).run()
  const done = JSON.parse(row.push_done_json)
  if (now - row.created_at > PUSH_EXPIRES_MS) return finish('failed', done)
  if (!await stillRelevant(env, row, payload, now)) return finish('skipped', done)

  const { results: devices } = await env.DB.prepare(`SELECT device.* FROM eatgomap_push_subscriptions device
    JOIN eatgomap_web_sessions session ON session.token_hash = device.session_hash
    WHERE device.user_id = ? AND session.user_id = device.user_id AND session.verified_at IS NOT NULL`).bind(row.recipient_id).all()
  const waiting = devices.filter(device => !done.includes(device.id))
  if (!waiting.length) return finish(done.length ? 'sent' : 'skipped', done)
  const message = {
    ...notificationText({ ...row, payload }, now), id: row.id, user: row.recipient_id, url: `/?meetup=${row.subject_id}`,
    tag: `notice-${row.id}`, unread: await unreadCount(env, row.recipient_id), at: now
  }
  const ttl = row.type === 'reminder' ? Math.max(60, Math.floor((payload.start_at - now) / 1000)) : EVENT_TTL_SECONDS
  const results = await Promise.all(waiting.map(device => sendPush(env, device, message, { ttl, topic: `n${row.id}` })))
  const changes = []
  results.forEach((result, index) => {
    const { id } = waiting[index]
    if (result === 'sent') done.push(id)
    else if (result === 'gone') changes.push(env.DB.prepare('DELETE FROM eatgomap_push_subscriptions WHERE id = ?').bind(id))
    else changes.push(env.DB.prepare('UPDATE eatgomap_push_subscriptions SET failure_count = failure_count + 1 WHERE id = ?').bind(id))
  })
  if (changes.length) await env.DB.batch(changes)
  if (results.includes('retry') && row.push_attempts < MAX_ATTEMPTS) return finish('pending', done, now + 2 ** (row.push_attempts - 1) * MINUTE)
  return finish(done.length ? 'sent' : results.every(result => result === 'gone') ? 'skipped' : 'failed', done)
}

// 先以單一敘述占用待送通知，避免異動後的立即發送與排程同時處理同一筆。
export async function deliverPushes(env, now = Date.now()) {
  if (!pushConfigured(env)) return
  const { results } = await env.DB.prepare(`UPDATE eatgomap_notifications SET push_attempts = push_attempts + 1, push_after = ?1
    WHERE id IN (SELECT id FROM eatgomap_notifications WHERE push_state = 'pending' AND push_after <= ?2 ORDER BY id LIMIT ?3) RETURNING *`)
    .bind(now + LEASE_MS, now, BATCH_SIZE).all()
  const outcomes = await Promise.allSettled(results.map(row => deliver(env, row, now)))
  // 只記代碼。未完成的項目在占用期滿後由排程接手。
  if (outcomes.some(outcome => outcome.status === 'rejected')) console.error({ code: 'PUSH_DELIVERY_ERROR' })
}

// 建立或改期時已不足 30 分鐘者不補發。同一場、同一開始時刻每人一次。
export async function createReminders(env, now = Date.now()) {
  await env.DB.prepare(`INSERT OR IGNORE INTO eatgomap_notifications (category, type, subject_id, recipient_id, payload_json, dedupe_key, created_at)
    SELECT 'meetup', 'reminder', meetup.id, member.key,
      json_object('start_at', meetup.start_at, 'timezone', meetup.timezone, 'purpose', json_extract(details_json, '$.purpose'),
        'place_name', json_extract(details_json, '$.place_name')),
      'meetup:' || meetup.id || ':reminder:' || meetup.start_at || ':' || member.key, ?1
    FROM eatgomap_meetups meetup, json_each(meetup.details_json, '$.responses') member
    WHERE meetup.status = 'active' AND meetup.start_at > ?1 AND meetup.start_at <= ?1 + ?2
      AND meetup.start_set_at <= meetup.start_at - ?2 AND member.value <> 'declined'`).bind(now, REMINDER_MS).run()
}

export async function runEatGoMapSchedule(env, now = Date.now()) {
  await createReminders(env, now)
  await deliverPushes(env, now)
}
