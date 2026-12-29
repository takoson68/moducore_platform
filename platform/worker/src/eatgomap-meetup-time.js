import { HttpError } from './response.js'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const MIN_ARCHIVE_MS = 3 * HOUR
const formatters = new Map()

function formatter(timezone) {
  if (!formatters.has(timezone)) {
    formatters.set(timezone, new Intl.DateTimeFormat('en-US', {
      timeZone: timezone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    }))
  }
  return formatters.get(timezone)
}

// 只收地區識別碼（如 Asia/Tokyo），不收固定偏移，確保夏令時間可判讀。
export function parseTimezone(value) {
  if (typeof value === 'string' && value.length <= 64 && (value === 'UTC' || /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)+$/.test(value))) {
    try {
      formatter(value)
      return value
    } catch { /* 不存在的時區由下方回報 */ }
  }
  throw new HttpError(422, 'INVALID_TIMEZONE', '請選擇有效的時區。')
}

function offsetAt(instant, timezone) {
  const part = Object.fromEntries(formatter(timezone).formatToParts(instant).map(item => [item.type, Number(item.value)]))
  return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute, part.second) - Math.floor(instant / 1000) * 1000
}

export function offsetMinutes(instant, timezone) {
  return offsetAt(instant, timezone) / 60000
}

export function toLocal(instant, timezone) {
  return new Date(instant + offsetAt(instant, timezone)).toISOString().slice(0, 16)
}

// 回傳當地時刻對應的所有 UTC 時刻：一般為一個，夏令時間跳過為零個，重複為兩個。
function candidates(wall, timezone) {
  const offsets = new Set([offsetAt(wall - DAY, timezone), offsetAt(wall + DAY, timezone)])
  return [...offsets].filter(offset => offsetAt(wall - offset, timezone) === offset)
    .map(offset => wall - offset).sort((a, b) => a - b)
}

function offsetLabel(minutes) {
  const absolute = Math.abs(minutes)
  return `UTC${minutes < 0 ? '-' : '+'}${String(Math.floor(absolute / 60)).padStart(2, '0')}:${String(absolute % 60).padStart(2, '0')}`
}

// local 為 YYYY-MM-DDTHH:mm。offset 為 UTC 偏移分鐘數，只在重複時刻需要。
export function toInstant(local, timezone, offset) {
  const match = typeof local === 'string' && /^(20\d\d)-(\d\d)-(\d\d)T([01]\d|2[0-3]):([0-5]\d)$/.exec(local)
  const wall = match ? Date.parse(local + ':00Z') : NaN
  if (!Number.isFinite(wall) || new Date(wall).toISOString().slice(0, 16) !== local) {
    throw new HttpError(422, 'INVALID_TIME', '請輸入有效的日期與時間。')
  }
  const found = candidates(wall, timezone)
  if (!found.length) throw new HttpError(422, 'TIME_SKIPPED', '當地因夏令時間調整沒有這個時刻，請重新選擇。')
  if (found.length === 1) return found[0]
  const chosen = found.find(instant => (wall - instant) / 60000 === offset)
  if (chosen === undefined) {
    const labels = found.map(instant => offsetLabel((wall - instant) / 60000)).join(' 或 ')
    throw new HttpError(422, 'TIME_AMBIGUOUS', `當地這個時刻會出現兩次，請選擇 ${labels}。`)
  }
  return chosen
}

// 有結束時間就依結束時間，否則取當地次日零時與開始後 3 小時較晚者。
export function archiveTime(startAt, endAt, timezone) {
  if (endAt) return endAt
  const midnight = Date.parse(toLocal(startAt, timezone).slice(0, 10) + 'T00:00:00Z') + DAY
  const found = candidates(midnight, timezone)
  // 少數地區在零時調快，沒有零時的日子以調整當下為界。
  const next = found.length ? found[0] : midnight - offsetAt(midnight - DAY, timezone)
  return Math.max(next, startAt + MIN_ARCHIVE_MS)
}
