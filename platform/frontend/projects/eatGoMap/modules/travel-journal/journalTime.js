// 由打卡當地日期、時間與 IANA 時區換算絕對時間，不改寫來源資料。
export function checkInTimestamp(checkIn) {
  const date = checkIn?.visited_date
  const time = checkIn?.visited_time || '00:00'
  const zone = checkIn?.timezone
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !/^\d{2}:\d{2}(?::\d{2})?$/.test(time) || !zone) return NaN
  const desired = Date.parse(`${date}T${time.length === 5 ? `${time}:00` : time}Z`)
  if (!Number.isFinite(desired)) return NaN
  let guess = desired
  let formatter
  try {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    })
  } catch {
    return NaN
  }
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(guess)).map(part => [part.type, part.value]))
    const actual = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second))
    const delta = desired - actual
    if (delta === 0) return guess
    guess += delta
  }
  return NaN
}

export function toDeviceDateTime(absolute) {
  const date = new Date(absolute)
  if (!Number.isFinite(date.getTime())) return ''
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

export function selectCheckIns(checkIns, startAt, endAt) {
  const start = Date.parse(startAt)
  const endExclusive = Date.parse(endAt) + 60_000
  if (!Number.isFinite(start) || !Number.isFinite(endExclusive) || endExclusive <= start) return []
  return checkIns.filter(checkIn => {
    const timestamp = checkInTimestamp(checkIn)
    return Number.isFinite(timestamp) && timestamp >= start && timestamp < endExclusive
  }).sort((left, right) => checkInTimestamp(left) - checkInTimestamp(right) || String(left.id).localeCompare(String(right.id)))
}

export function selectedRoutePoints(checkIns, selectedIds) {
  const selected = new Set(selectedIds)
  return checkIns.filter(checkIn => selected.has(checkIn.id) &&
    Number.isFinite(checkIn.place?.latitude) && Number.isFinite(checkIn.place?.longitude))
    .map((checkIn, index) => ({ id: checkIn.id, number: index + 1, latitude: checkIn.place.latitude, longitude: checkIn.place.longitude }))
}

export function groupCheckInsByLocalDate(checkIns) {
  return checkIns.reduce((groups, checkIn) => {
    const date = checkIn.visited_date
    if (!groups[date]) groups[date] = []
    groups[date].push(checkIn)
    return groups
  }, {})
}

// datetime-local 輸入值（YYYY-MM-DDTHH:mm）轉為帶裝置時區偏移的 ISO 8601，
// 保留使用者輸入的當地日期，供日誌區間顯示與比較；無效輸入回傳空字串。
export function toOffsetIso(local) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local || '')) return ''
  const date = new Date(local)
  if (!Number.isFinite(date.getTime())) return ''
  const offset = -date.getTimezoneOffset()
  const pad = value => String(value).padStart(2, '0')
  const sign = offset >= 0 ? '+' : '-'
  const abs = Math.abs(offset)
  return `${local}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
}
