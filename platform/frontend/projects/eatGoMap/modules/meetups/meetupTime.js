// 聚會時間的純函式。儲存結果以 Worker 計算為準，這裡只供輸入預覽與顯示。
const DAY = 24 * 60 * 60 * 1000
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']
const formatters = new Map()

export const COMMON_ZONES = [
  { id: 'Asia/Taipei', label: '台灣時間', city: '台北', keywords: '台灣 taiwan' },
  { id: 'Asia/Tokyo', label: '日本時間', city: '東京／大阪', keywords: '日本 京都 福岡 沖繩 北海道 japan osaka' },
  { id: 'Asia/Seoul', label: '韓國時間', city: '首爾', keywords: '韓國 釜山 korea' },
  { id: 'Asia/Hong_Kong', label: '香港時間', city: '香港', keywords: '澳門' },
  { id: 'Asia/Bangkok', label: '泰國時間', city: '曼谷', keywords: '泰國 thailand' },
  { id: 'Asia/Singapore', label: '新加坡時間', city: '新加坡', keywords: '' }
]

export function deviceTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Taipei'
}

function formatter(timezone) {
  if (!formatters.has(timezone)) {
    formatters.set(timezone, new Intl.DateTimeFormat('en-US', {
      timeZone: timezone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    }))
  }
  return formatters.get(timezone)
}

function offsetAt(instant, timezone) {
  const part = Object.fromEntries(formatter(timezone).formatToParts(instant).map(item => [item.type, Number(item.value)]))
  return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute, part.second) - Math.floor(instant / 1000) * 1000
}

export function toLocal(instant, timezone) {
  return new Date(instant + offsetAt(instant, timezone)).toISOString().slice(0, 16)
}

export function offsetLabel(minutes) {
  const absolute = Math.abs(minutes)
  return `UTC${minutes < 0 ? '-' : '+'}${String(Math.floor(absolute / 60)).padStart(2, '0')}:${String(absolute % 60).padStart(2, '0')}`
}

// 一般回傳一個時刻。夏令時間跳過時為空陣列，重複時為兩個。
export function instantsFor(local, timezone) {
  const wall = Date.parse(local + ':00Z')
  if (!Number.isFinite(wall)) return []
  const offsets = new Set([offsetAt(wall - DAY, timezone), offsetAt(wall + DAY, timezone)])
  return [...offsets].filter(offset => offsetAt(wall - offset, timezone) === offset)
    .map(offset => ({ instant: wall - offset, offset: offset / 60000 })).sort((a, b) => a.instant - b.instant)
}

export function zoneLabel(timezone) {
  const known = COMMON_ZONES.find(zone => zone.id === timezone)
  return known ? known.label : timezone.split('/').at(-1).replaceAll('_', ' ') + ' 時間'
}

export function searchZones(keyword) {
  const text = keyword.trim().toLowerCase()
  if (!text) return COMMON_ZONES
  const common = COMMON_ZONES.filter(zone => [zone.id, zone.label, zone.city, zone.keywords].join(' ').toLowerCase().includes(text))
  const ids = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []
  const others = ids.filter(id => id.includes('/') && !COMMON_ZONES.some(zone => zone.id === id) &&
    id.toLowerCase().replaceAll('_', ' ').includes(text.replaceAll('_', ' ')))
  return [...common, ...others.map(id => ({ id, label: zoneLabel(id), city: id }))].slice(0, 30)
}

function datePart(local, now, timezone) {
  const [year, month, day] = local.slice(0, 10).split('-').map(Number)
  const prefix = String(year) === toLocal(now, timezone).slice(0, 4) ? '' : year + '/'
  return `${prefix}${month}/${day} 週${WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]}`
}

export function formatRange(startAt, endAt, timezone, now) {
  const start = toLocal(startAt, timezone)
  const text = `${datePart(start, now, timezone)} ${start.slice(11)}`
  if (!endAt) return text
  const end = toLocal(endAt, timezone)
  return start.slice(0, 10) === end.slice(0, 10) ? `${text}–${end.slice(11)}` : `${text} – ${datePart(end, now, timezone)} ${end.slice(11)}`
}

// 與裝置所在地時間相同時不重複顯示。
export function deviceRange(startAt, endAt, timezone, now, device = deviceTimezone()) {
  if (offsetAt(startAt, timezone) === offsetAt(startAt, device) && (!endAt || offsetAt(endAt, timezone) === offsetAt(endAt, device))) return ''
  return `${formatRange(startAt, endAt, device, now)} ${zoneLabel(device)}`
}

export function countdown(item, now) {
  if (item.start_at <= now) return '進行中'
  const day = instant => Date.parse(toLocal(instant, item.timezone).slice(0, 10) + 'T00:00:00Z')
  const days = Math.round((day(item.start_at) - day(now)) / DAY)
  if (days <= 0) return '今天'
  if (days === 1) return '明天'
  return days <= 7 ? `還有 ${days} 天` : `${Math.floor(days / 7)} 週後`
}
