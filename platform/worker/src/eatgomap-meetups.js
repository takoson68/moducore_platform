import { MEMBER_IDS, requireVerifiedMember } from './eatgomap-member-access.js'
import { archiveTime, offsetMinutes, parseTimezone, toInstant, toLocal } from './eatgomap-meetup-time.js'
import { HttpError, json, readJson } from './response.js'

const PAGE_SIZE = 20
const MAX_BODY_BYTES = 16 * 1024
const RESPONSES = ['going', 'pending', 'declined']

function text(value, max, label) {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string' || value.trim().length > max) throw new HttpError(422, 'INVALID_TEXT', `${label}最多 ${max} 字。`)
  return value.trim()
}

function requestId(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9-]{16,64}$/.test(value)) {
    throw new HttpError(422, 'INVALID_REQUEST_ID', '缺少有效的操作編號，請重新整理後再試。')
  }
  return value
}

// 另一個分頁換人後，舊畫面不得以新會員身分送出。
function checkActor(body, actor) {
  if (body.actor_id !== undefined && body.actor_id !== actor) {
    throw new HttpError(409, 'MEMBER_CHANGED', '登入會員已變更，請重新整理頁面。')
  }
}

function positiveInteger(value, code, message) {
  if (!Number.isSafeInteger(value) || value <= 0) throw new HttpError(422, code, message)
  return value
}

function targetId(request) {
  const raw = new URL(request.url).searchParams.get('id') || ''
  const id = Number(raw)
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(id) || id < 1) throw new HttpError(422, 'INVALID_ID', '請指定有效的聚會。')
  return id
}

function parsePlace(value) {
  const empty = { name: '', address: '', google_place_id: '', favorite_id: null, latitude: null, longitude: null }
  if (value === undefined || value === null) return empty
  if (typeof value !== 'object' || Array.isArray(value)) throw new HttpError(422, 'INVALID_PLACE', '地點資料不正確。')
  const latitude = value.latitude ?? null
  const longitude = value.longitude ?? null
  const valid = (number, limit) => typeof number === 'number' && Number.isFinite(number) && Math.abs(number) <= limit
  if ((latitude !== null || longitude !== null) && !(valid(latitude, 90) && valid(longitude, 180))) {
    throw new HttpError(422, 'INVALID_COORDINATES', '地點座標不正確。')
  }
  const place = {
    name: text(value.name, 120, '地點名稱'),
    address: text(value.address, 300, '地址'),
    google_place_id: text(value.google_place_id, 255, '地點編號'),
    favorite_id: value.favorite_id == null ? null : positiveInteger(value.favorite_id, 'INVALID_PLACE', '收藏編號不正確。'),
    latitude, longitude
  }
  if (!place.name && !place.address && latitude === null) throw new HttpError(422, 'INVALID_PLACE', '請提供地點名稱或位置。')
  return place
}

function parseInput(input) {
  const timezone = parseTimezone(input.timezone)
  const startAt = toInstant(input.start_local, timezone, input.start_offset)
  const endAt = input.end_local == null || input.end_local === '' ? null : toInstant(input.end_local, timezone, input.end_offset)
  if (endAt !== null && endAt <= startAt) throw new HttpError(422, 'INVALID_END', '結束時間須晚於開始時間。')
  return {
    startAt, endAt, timezone, archiveAt: archiveTime(startAt, endAt, timezone),
    purpose: text(input.purpose, 60, '聚會目的'), note: text(input.note, 1000, '備註'), place: parsePlace(input.place)
  }
}

function present(row, now) {
  const { responses, purpose, note, place_name, address, google_place_id } = JSON.parse(row.details_json)
  const hasPlace = Boolean(place_name || address || row.latitude !== null)
  return {
    id: row.id, version: row.version, calendar_sequence: row.calendar_sequence,
    // ended 由伺服器時間判定，不另存狀態。
    status: row.status === 'cancelled' ? 'cancelled' : row.archive_at <= now ? 'ended' : 'active',
    start_at: row.start_at, end_at: row.end_at, archive_at: row.archive_at, timezone: row.timezone,
    start_local: toLocal(row.start_at, row.timezone), end_local: row.end_at === null ? null : toLocal(row.end_at, row.timezone),
    // 編輯時原樣送回，夏令時間重複的時刻才能對應同一刻。
    start_offset: offsetMinutes(row.start_at, row.timezone), end_offset: row.end_at === null ? null : offsetMinutes(row.end_at, row.timezone),
    purpose, note,
    place: hasPlace ? { name: place_name, address, google_place_id, favorite_id: row.favorite_id, latitude: row.latitude, longitude: row.longitude } : null,
    responses, created_by: row.created_by, updated_by: row.updated_by,
    cancelled_by: row.cancelled_by, cancelled_at: row.cancelled_at, created_at: row.created_at, updated_at: row.updated_at
  }
}

async function findMeetup(env, id) {
  const row = await env.DB.prepare('SELECT * FROM eatgomap_meetups WHERE id = ?').bind(id).first()
  if (!row) throw new HttpError(404, 'MEETUP_NOT_FOUND', '找不到這場聚會。')
  return row
}

function requireOpen(row, now) {
  if (row.status === 'cancelled') throw new HttpError(409, 'MEETUP_CANCELLED', '這場聚會已取消。')
  if (row.archive_at <= now) throw new HttpError(409, 'MEETUP_ENDED', '這場聚會已結束，只能查看。')
}

// 與聚會異動同批執行。只有本次異動成功寫入 last_request_id 時才會產生通知。
function notifyOther(env, { id, actor, request, type, payload, now }) {
  const recipient = MEMBER_IDS.find(member => member !== actor)
  return env.DB.prepare(`INSERT OR IGNORE INTO eatgomap_notifications
      (category, type, subject_id, recipient_id, actor_id, payload_json, dedupe_key, created_at)
    SELECT 'meetup', ?1, id, ?2, ?3, ?4, 'meetup:' || id || ':' || ?5 || ':' || ?2, ?6
    FROM eatgomap_meetups WHERE last_request_id = ?5 AND (?7 IS NULL OR id = ?7)`)
    .bind(type, recipient, actor, JSON.stringify(payload), request, now, id ?? null)
}

const summary = meetup => ({ start_at: meetup.startAt, timezone: meetup.timezone, purpose: meetup.purpose, place_name: meetup.place.name })
const rowSummary = row => {
  const details = JSON.parse(row.details_json)
  return { start_at: row.start_at, timezone: row.timezone, purpose: details.purpose, place_name: details.place_name }
}

export async function listMeetups(request, env) {
  const { id: viewer } = await requireVerifiedMember(request, env)
  const now = Date.now()
  const { results } = await env.DB.prepare(`SELECT * FROM eatgomap_meetups
    WHERE status = 'active' AND archive_at > ? ORDER BY start_at, id`).bind(now).all()
  return json({ viewer, items: results.map(row => present(row, now)), server_time: now })
}

export async function listMeetupHistory(request, env) {
  await requireVerifiedMember(request, env)
  const now = Date.now()
  const cursor = new URL(request.url).searchParams.get('cursor')
  const match = cursor === null ? null : /^(\d{1,15})\.(\d{1,15})$/.exec(cursor)
  if (cursor !== null && !match) throw new HttpError(422, 'INVALID_CURSOR', '請重新載入歷史聚會。')
  const [startAt, id] = match ? [Number(match[1]), Number(match[2])] : [Number.MAX_SAFE_INTEGER, 0]
  const { results } = await env.DB.prepare(`SELECT * FROM eatgomap_meetups
    WHERE (status = 'cancelled' OR archive_at <= ?1) AND (start_at < ?2 OR (start_at = ?2 AND id < ?3))
    ORDER BY start_at DESC, id DESC LIMIT ?4`).bind(now, startAt, id, PAGE_SIZE + 1).all()
  const page = results.slice(0, PAGE_SIZE)
  const last = page.at(-1)
  return json({
    items: page.map(row => present(row, now)),
    next_cursor: results.length > PAGE_SIZE ? `${last.start_at}.${last.id}` : null, server_time: now
  })
}

export async function getMeetup(request, env) {
  await requireVerifiedMember(request, env)
  // 先取時間再讀資料，已讀範圍不會涵蓋讀取後才產生的通知。
  const now = Date.now()
  return json({ item: present(await findMeetup(env, targetId(request)), now), server_time: now })
}

export async function createMeetup(request, env) {
  const { id: actor } = await requireVerifiedMember(request, env)
  const body = await readJson(request, MAX_BODY_BYTES)
  checkActor(body, actor)
  const key = requestId(body.request_id)
  const now = Date.now()
  const existing = () => env.DB.prepare('SELECT * FROM eatgomap_meetups WHERE create_request_id = ?').bind(key).first()
  const replay = row => {
    if (row.created_by !== actor) throw new HttpError(409, 'REQUEST_ID_CONFLICT', '請重新整理後再試。')
    return json({ item: present(row, now) })
  }
  const previous = await existing()
  if (previous) return replay(previous)

  const input = parseInput(body)
  if (input.archiveAt <= now) throw new HttpError(422, 'TIME_PASSED', '這個時間已經過了，請重新選擇。')
  const { place } = input
  const details = {
    purpose: input.purpose, note: input.note, place_name: place.name, address: place.address, google_place_id: place.google_place_id,
    responses: Object.fromEntries(MEMBER_IDS.map(member => [member, member === actor ? 'going' : 'pending']))
  }
  const [inserted] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO eatgomap_meetups (created_by, updated_by, start_at, end_at, archive_at, timezone, favorite_id,
        latitude, longitude, details_json, create_request_id, last_request_id, created_at, updated_at, start_set_at)
      VALUES (?1, ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10, ?11, ?11, ?11) ON CONFLICT (create_request_id) DO NOTHING`)
      .bind(actor, input.startAt, input.endAt, input.archiveAt, input.timezone, place.favorite_id,
        place.latitude, place.longitude, JSON.stringify(details), key, now),
    notifyOther(env, { actor, request: key, type: 'created', payload: summary(input), now })
  ])
  const row = await existing()
  if (!inserted.meta.changes) return replay(row)
  return json({ item: present(row, now) }, 201)
}

export async function updateMeetup(request, env) {
  const { id: actor } = await requireVerifiedMember(request, env)
  const id = targetId(request)
  const body = await readJson(request, MAX_BODY_BYTES)
  checkActor(body, actor)
  const key = requestId(body.request_id)
  const version = positiveInteger(body.version, 'INVALID_VERSION', '請重新載入聚會後再修改。')
  const now = Date.now()
  const row = await findMeetup(env, id)
  if (row.last_request_id === key) return json({ item: present(row, now) })
  requireOpen(row, now)
  const conflict = () => new HttpError(409, 'VERSION_CONFLICT', '聚會已被更新，請重新載入後再修改。')
  if (row.version !== version) throw conflict()

  const input = parseInput(body)
  const { place } = input
  const old = JSON.parse(row.details_json)
  const startChanged = row.start_at !== input.startAt
  const changes = []
  if (startChanged || row.end_at !== input.endAt || row.timezone !== input.timezone) changes.push('time')
  if (old.place_name !== place.name || old.address !== place.address || old.google_place_id !== place.google_place_id ||
      row.favorite_id !== place.favorite_id || row.latitude !== place.latitude || row.longitude !== place.longitude) changes.push('place')
  if (old.purpose !== input.purpose) changes.push('purpose')
  if (old.note !== input.note) changes.push('note')
  // 原樣儲存不增加版本，也不通知。
  if (!changes.length) return json({ item: present(row, now) })
  if (input.archiveAt <= now) throw new HttpError(422, 'TIME_PASSED', '這個時間已經過了，請重新選擇。')

  // 只覆寫本次編輯的欄位。意願僅在開始時間改變時重設，避免蓋掉同時送出的回覆。
  const other = MEMBER_IDS.find(member => member !== actor)
  const reset = startChanged ? `, '$.responses."${actor}"', 'going', '$.responses."${other}"', 'pending'` : ''
  const type = changes.includes('time') ? 'rescheduled' : changes.includes('place') ? 'place_changed' : 'details_changed'
  const [updated] = await env.DB.batch([
    env.DB.prepare(`UPDATE eatgomap_meetups SET updated_by = ?1, start_at = ?2, end_at = ?3, archive_at = ?4, timezone = ?5,
        favorite_id = ?6, latitude = ?7, longitude = ?8,
        details_json = json_set(details_json, '$.purpose', ?9, '$.note', ?10, '$.place_name', ?11, '$.address', ?12, '$.google_place_id', ?13${reset}),
        version = version + 1, calendar_sequence = calendar_sequence + 1, last_request_id = ?14, updated_at = ?15${startChanged ? ', start_set_at = ?15' : ''}
      WHERE id = ?16 AND version = ?17 AND status = 'active' AND archive_at > ?15`)
      .bind(actor, input.startAt, input.endAt, input.archiveAt, input.timezone, place.favorite_id, place.latitude, place.longitude,
        input.purpose, input.note, place.name, place.address, place.google_place_id, key, now, id, version),
    notifyOther(env, { id, actor, request: key, type, payload: { ...summary(input), has_place: Boolean(place.name || place.address || place.latitude !== null), changes, responses_reset: startChanged }, now })
  ])
  const latest = await findMeetup(env, id)
  if (!updated.meta.changes && latest.last_request_id !== key) {
    requireOpen(latest, now)
    throw conflict()
  }
  return json({ item: present(latest, now) })
}

export async function respondMeetup(request, env) {
  const { id: actor } = await requireVerifiedMember(request, env)
  const id = targetId(request)
  const body = await readJson(request)
  checkActor(body, actor)
  const key = requestId(body.request_id)
  if (!RESPONSES.includes(body.response)) throw new HttpError(422, 'INVALID_RESPONSE', '請選擇參加意願。')
  // 帶上畫面看到的開始時間，避免把舊時間的回覆套用到改期後的聚會。
  const startAt = positiveInteger(body.start_at, 'INVALID_START', '請重新載入聚會後再回覆。')
  const now = Date.now()
  const row = await findMeetup(env, id)
  if (row.last_request_id === key) return json({ item: present(row, now) })
  requireOpen(row, now)
  const rescheduled = () => new HttpError(409, 'MEETUP_RESCHEDULED', '聚會時間已變更，請確認新時間後再回覆。')
  if (row.start_at !== startAt) throw rescheduled()
  const from = JSON.parse(row.details_json).responses[actor]
  if (from === body.response) return json({ item: present(row, now) })

  const path = `$.responses."${actor}"`
  const [updated] = await env.DB.batch([
    env.DB.prepare(`UPDATE eatgomap_meetups SET details_json = json_set(details_json, ?1, ?2), last_request_id = ?3, updated_at = ?4
      WHERE id = ?5 AND start_at = ?6 AND status = 'active' AND archive_at > ?4 AND json_extract(details_json, ?1) = ?7`)
      .bind(path, body.response, key, now, id, startAt, from),
    notifyOther(env, { id, actor, request: key, type: 'responded', payload: { ...rowSummary(row), from, to: body.response }, now })
  ])
  const latest = await findMeetup(env, id)
  if (!updated.meta.changes && latest.last_request_id !== key) {
    requireOpen(latest, now)
    if (latest.start_at !== startAt) throw rescheduled()
    // 同一人在另一台裝置剛改過意願，回傳最新結果由畫面確認。
    if (JSON.parse(latest.details_json).responses[actor] !== body.response) {
      throw new HttpError(409, 'RESPONSE_CONFLICT', '你的參加意願剛在其他裝置更新，請重新確認。')
    }
  }
  return json({ item: present(latest, now) })
}

export async function cancelMeetup(request, env) {
  const { id: actor } = await requireVerifiedMember(request, env)
  const id = targetId(request)
  const body = await readJson(request)
  checkActor(body, actor)
  const key = requestId(body.request_id)
  const now = Date.now()
  const row = await findMeetup(env, id)
  // 已取消時回傳現況，不重複通知。
  if (row.status === 'cancelled') return json({ item: present(row, now) })
  requireOpen(row, now)
  // 通知內容取自更新後的資料列，避免與同時發生的改期不一致。
  const recipient = MEMBER_IDS.find(member => member !== actor)
  await env.DB.batch([
    env.DB.prepare(`UPDATE eatgomap_meetups SET status = 'cancelled', cancelled_by = ?1, cancelled_at = ?2, updated_at = ?2,
        version = version + 1, calendar_sequence = calendar_sequence + 1, last_request_id = ?3
      WHERE id = ?4 AND status = 'active' AND archive_at > ?2`).bind(actor, now, key, id),
    env.DB.prepare(`INSERT OR IGNORE INTO eatgomap_notifications
        (category, type, subject_id, recipient_id, actor_id, payload_json, dedupe_key, created_at)
      SELECT 'meetup', 'cancelled', id, ?1, ?2, json_object('start_at', start_at, 'timezone', timezone,
        'purpose', json_extract(details_json, '$.purpose'), 'place_name', json_extract(details_json, '$.place_name')),
        'meetup:' || id || ':' || ?3 || ':' || ?1, ?4
      FROM eatgomap_meetups WHERE id = ?5 AND status = 'cancelled' AND last_request_id = ?3`)
      .bind(recipient, actor, key, now, id)
  ])
  const latest = await findMeetup(env, id)
  if (latest.status !== 'cancelled') requireOpen(latest, now)
  return json({ item: present(latest, now) })
}
