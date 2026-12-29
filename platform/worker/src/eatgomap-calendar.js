import { requireVerifiedMember } from './eatgomap-member-access.js'
import { DEFAULT_TITLE } from './eatgomap-meetup-text.js'
import { HttpError, json, readJson } from './response.js'

const HOUR = 60 * 60 * 1000
const FEED_PAST_MS = 180 * 24 * HOUR
const FEED_LIMIT = 300
const encoder = new TextEncoder()

const escapeText = value => value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replaceAll('\\', '\\\\')
  .replaceAll(';', '\\;').replaceAll(',', '\\,').replace(/\r\n|\r|\n/g, '\\n')
const utc = instant => new Date(instant).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

// 每行最多 75 位元組，依字元切開，中文與表情符號不會斷成亂碼。
function fold(line) {
  const lines = []
  let current = ''
  let size = 0
  for (const char of line) {
    const bytes = encoder.encode(char).length
    if (size + bytes > 75) {
      lines.push(current)
      current = ' '
      size = 1
    }
    current += char
    size += bytes
  }
  return [...lines, current].join('\r\n')
}

function eventLines(row, origin, { alarm, note }) {
  const details = JSON.parse(row.details_json)
  const cancelled = row.status === 'cancelled'
  const link = `${origin}/?meetup=${row.id}`
  const location = [details.place_name, details.address].filter(Boolean).join(' ')
  return [
    'BEGIN:VEVENT', `UID:meetup-${row.id}@eatgomap.app`, `SEQUENCE:${row.calendar_sequence}`, `DTSTAMP:${utc(row.updated_at)}`,
    `DTSTART:${utc(row.start_at)}`, `DTEND:${utc(row.end_at ?? row.start_at + 2 * HOUR)}`, `SUMMARY:${escapeText(details.purpose || DEFAULT_TITLE)}`,
    ...(location ? [`LOCATION:${escapeText(location)}`] : []),
    `DESCRIPTION:${escapeText([note ? details.note : '', `在 EatGoMap 查看聚會：${link}`].filter(Boolean).join('\n\n'))}`,
    `URL:${link}`, `STATUS:${cancelled ? 'CANCELLED' : 'CONFIRMED'}`,
    ...(alarm && !cancelled ? ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:聚會提醒', 'TRIGGER:-PT30M', 'END:VALARM'] : []),
    'END:VEVENT'
  ]
}

export function buildCalendar(rows, origin, { feed = false, note = true } = {}) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EatGoMap//Meetups//ZH-TW', 'CALSCALE:GREGORIAN',
    ...(feed ? ['X-WR-CALNAME:EatGoMap 聚會', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H']
      : [`METHOD:${rows[0].status === 'cancelled' ? 'CANCEL' : 'PUBLISH'}`]),
    ...rows.flatMap(row => eventLines(row, origin, { alarm: !feed, note })), 'END:VCALENDAR'
  ].map(fold).join('\r\n') + '\r\n'
}

const siteOrigin = (request, env) => env.EATGOMAP_SITE_ORIGIN || new URL(request.url).origin

export async function exportMeetup(request, env) {
  await requireVerifiedMember(request, env)
  const id = Number(new URL(request.url).searchParams.get('id'))
  const row = Number.isSafeInteger(id) && id > 0 ? await env.DB.prepare('SELECT * FROM eatgomap_meetups WHERE id = ?').bind(id).first() : null
  if (!row) throw new HttpError(404, 'MEETUP_NOT_FOUND', '找不到這場聚會。')
  return json({ filename: `eatgomap-meetup-${row.id}${row.status === 'cancelled' ? '-cancelled' : ''}.ics`, content: buildCalendar([row], siteOrigin(request, env)) })
}

async function tokenHash(token) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode('calendar:' + token))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

const findFeed = (env, userId) => env.DB.prepare('SELECT * FROM eatgomap_calendar_feeds WHERE user_id = ?').bind(userId).first()
const present = row => ({ enabled: Boolean(row?.token_hash), include_note: Boolean(row?.include_note) })

export async function calendarStatus(request, env) {
  const { id } = await requireVerifiedMember(request, env)
  return json(present(await findFeed(env, id)))
}

// 建立或重設。網址只在此時回傳一次，資料庫僅存摘要，舊網址立即失效。
export async function createCalendarFeed(request, env) {
  const { id } = await requireVerifiedMember(request, env)
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('')
  await env.DB.prepare(`INSERT INTO eatgomap_calendar_feeds (user_id, token_hash, created_at, updated_at) VALUES (?1, ?2, ?3, ?3)
    ON CONFLICT (user_id) DO UPDATE SET token_hash = ?2, updated_at = ?3`).bind(id, await tokenHash(token), Date.now()).run()
  return json({ ...present(await findFeed(env, id)), url: `${siteOrigin(request, env)}/api/eatgomap/calendar/feed.ics?key=${token}` }, 201)
}

export async function updateCalendarFeed(request, env) {
  const { id } = await requireVerifiedMember(request, env)
  const { include_note } = await readJson(request)
  if (typeof include_note !== 'boolean') throw new HttpError(422, 'INVALID_CALENDAR_SETTING', '行事曆設定不正確。')
  const now = Date.now()
  await env.DB.prepare(`INSERT INTO eatgomap_calendar_feeds (user_id, include_note, created_at, updated_at) VALUES (?1, ?2, ?3, ?3)
    ON CONFLICT (user_id) DO UPDATE SET include_note = ?2, updated_at = ?3`).bind(id, include_note ? 1 : 0, now).run()
  return json(present(await findFeed(env, id)))
}

export async function deleteCalendarFeed(request, env) {
  const { id } = await requireVerifiedMember(request, env)
  await env.DB.prepare('UPDATE eatgomap_calendar_feeds SET token_hash = NULL, updated_at = ? WHERE user_id = ?').bind(Date.now(), id).run()
  return json(present(await findFeed(env, id)))
}

// 行事曆服務直接讀取，沒有登入狀態，只憑網址密鑰。
export async function calendarFeed(request, env) {
  const key = new URL(request.url).searchParams.get('key') || ''
  const feed = /^[a-f0-9]{64}$/.test(key)
    ? await env.DB.prepare('SELECT * FROM eatgomap_calendar_feeds WHERE token_hash = ?').bind(await tokenHash(key)).first() : null
  if (!feed) throw new HttpError(404, 'CALENDAR_NOT_FOUND', '這個訂閱網址已失效。')
  const { results } = await env.DB.prepare(`SELECT * FROM eatgomap_meetups WHERE status = 'active' AND start_at > ?1
    AND json_extract(details_json, ?2) <> 'declined' ORDER BY start_at DESC LIMIT ?3`)
    .bind(Date.now() - FEED_PAST_MS, `$.responses."${feed.user_id}"`, FEED_LIMIT).all()
  return new Response(buildCalendar(results.reverse(), siteOrigin(request, env), { feed: true, note: Boolean(feed.include_note) }), {
    headers: { 'content-type': 'text/calendar;charset=utf-8', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-disposition': 'inline; filename="eatgomap.ics"' }
  })
}
