import { checkInTimestamp, groupCheckInsByLocalDate } from './journalTime.js'

// 足跡連線順序與打卡顯示設定。
// route_anchors：{ start, end, days: { 'YYYY-MM-DD': { start, end } } }；null 代表自動，打卡 id 代表手動指定。
// 自動規則：每天的起點為當天最早、終點為最晚「有記錄時間」的打卡；全程起訖為第一天起點與最後一天終點。
// 缺時間的打卡不會被自動選為起訖，避免排在 00:00 而變成起點。
// 之後會再區分個人與兩人路線；目前所有已選打卡都在同一條線上。

export function emptyRouteAnchors() {
  return { start: null, end: null, days: {} }
}

// check_in_display：{ 打卡 id: 'list' | 'hidden' }，只記錄非預設值。
// all（預設）：地圖與清單都顯示；list：只在清單顯示；hidden：地圖與清單都不顯示，只出現在編輯清單。
export const DISPLAY_MODES = ['all', 'list', 'hidden']
export const displayOf = (display, id) => (DISPLAY_MODES.includes(display?.[id]) ? display[id] : 'all')
export const onMap = (items, display) => items.filter(item => displayOf(display, item.id) === 'all')
export const inList = (items, display) => items.filter(item => displayOf(display, item.id) !== 'hidden')

// 儲存前只保留已選打卡的非預設設定。
export function cleanDisplay(display, items) {
  const result = {}
  for (const item of items) {
    const mode = displayOf(display, item.id)
    if (mode !== 'all') result[item.id] = mode
  }
  return result
}

function byTime(a, b) {
  return checkInTimestamp(a) - checkInTimestamp(b) || String(a.id).localeCompare(String(b.id))
}

const hasTime = item => Boolean(item?.visited_time)

function moveToEdges(list, startId, endId) {
  const start = startId ? list.find(item => item.id === startId) : null
  const end = endId && endId !== startId ? list.find(item => item.id === endId) : null
  const middle = list.filter(item => item !== start && item !== end)
  return [...(start ? [start] : []), ...middle, ...(end ? [end] : [])]
}

// 單日的實際起訖：手動指定且在清單內優先，否則取有時間的最早／最晚打卡。
function dayEdges(list, day = {}) {
  const has = id => id && list.some(item => item.id === id)
  const manualStart = has(day.start) ? day.start : null
  const manualEnd = has(day.end) && day.end !== manualStart ? day.end : null
  // 自動值避開手動指定的另一端，手動指定一律優先。
  const timed = list.filter(item => hasTime(item) && item.id !== manualStart && item.id !== manualEnd)
  const start = manualStart ? { id: manualStart, manual: true } : (timed[0] ? { id: timed[0].id, manual: false } : null)
  const autoEnd = timed.filter(item => item.id !== start?.id).at(-1)
  const end = manualEnd ? { id: manualEnd, manual: true } : (autoEnd ? { id: autoEnd.id, manual: false } : null)
  return { start, end }
}

// items 應為要畫在地圖上的打卡。先依當地日期分組並依時間排序，套用各日起訖，再套用全程手動起訖（全程優先）。
// 指向不在 items 內的 id（已取消勾選、不在此範圍或不顯示於地圖）一律忽略。
// 回傳 { items, startId, endId, startManual, endManual }：首尾若是起點／終點（手動或自動），供地圖標示。
export function orderRoute(items, anchors) {
  const route = anchors || emptyRouteAnchors()
  const groups = groupCheckInsByLocalDate([...items].sort(byTime))
  const dates = Object.keys(groups).sort()
  const edges = {}
  const daily = dates.flatMap(date => {
    edges[date] = dayEdges(groups[date], route.days?.[date])
    return moveToEdges(groups[date], edges[date].start?.id, edges[date].end?.id)
  })
  const has = id => id && daily.some(item => item.id === id)
  const ordered = moveToEdges(daily, has(route.start) ? route.start : null, has(route.end) ? route.end : null)
  const first = ordered[0]
  const last = ordered.at(-1)
  let startId = null
  let startManual = false
  if (first && has(route.start) && first.id === route.start) [startId, startManual] = [first.id, true]
  else if (first && edges[first.visited_date]?.start?.id === first.id) [startId, startManual] = [first.id, edges[first.visited_date].start.manual]
  let endId = null
  let endManual = false
  if (last && last !== first) {
    if (has(route.end) && last.id === route.end) [endId, endManual] = [last.id, true]
    else if (edges[last.visited_date]?.end?.id === last.id) [endId, endManual] = [last.id, edges[last.visited_date].end.manual]
  }
  return { items: ordered, startId, endId, startManual, endManual }
}

// 儲存前移除指向不在地圖上之打卡的起訖，避免日後勾回或改回顯示時意外生效。
export function cleanRouteAnchors(anchors, items) {
  const ids = new Set(items.map(item => item.id))
  const keep = id => (id && ids.has(id) ? id : null)
  const days = {}
  for (const [date, day] of Object.entries(anchors?.days || {})) {
    const start = keep(day?.start)
    const end = keep(day?.end)
    if (start || end) days[date] = { start, end }
  }
  return { start: keep(anchors?.start), end: keep(anchors?.end), days }
}
