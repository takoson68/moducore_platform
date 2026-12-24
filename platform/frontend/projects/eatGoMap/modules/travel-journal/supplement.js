// 補打卡：在編輯清單兩筆打卡之間補上一筆打卡的純函式。
// 第一版補打卡只存在日誌展示資料（session），不寫入合作方的打卡 API；正式寫入方式待 M4 與後端確認。

const toMinutes = time => {
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(time || '')
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}
const toTime = minutes => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

// 前後兩筆打卡的時間中間值（取整分鐘）；只有一邊有時間時用該時間，兩邊都缺時用 12:00。
export function midpointTime(prev, next) {
  const a = toMinutes(prev?.visited_time)
  const b = toMinutes(next?.visited_time)
  if (a !== null && b !== null) return toTime(Math.floor((a + b) / 2))
  if (a !== null) return toTime(a)
  if (b !== null) return toTime(b)
  return '12:00'
}

// 空值不能轉成 0，否則缺座標的打卡會被畫到赤道。
export function journalCoordinates(place, fallback) {
  for (const point of [place, fallback]) {
    if (point?.latitude == null || point.longitude == null) continue
    if (!String(point.latitude).trim() || !String(point.longitude).trim()) continue
    const latitude = Number(point.latitude)
    const longitude = Number(point.longitude)
    if (Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180) return { latitude, longitude }
  }
  return { latitude: null, longitude: null }
}

// 收藏地點轉成搜尋結果；欄位依收藏 Store 公開的資料形狀（經 Container 取得），缺座標時為 null。
export function favoriteToPlace(item) {
  const details = item?.google_details || {}
  return {
    key: `favorite-${item.id}`,
    place_id: item.id,
    name: item.custom_name || details.name || '',
    address: item.custom_address || details.address || '',
    searchAliases: [details.name, details.address],
    ...journalCoordinates(item, { latitude: details.coordinates?.lat, longitude: details.coordinates?.lng }),
    source: 'favorite'
  }
}

// 旅遊日誌只能使用完整收藏清單。allItems 尚未由 API 完整同步前，可先顯示 IndexedDB 的完整快照；
// 絕不退回 items，因為 items 是依目前位置與半徑篩選的附近收藏。
export function fullFavoritePlaces(state = {}) {
  const items = state.allSyncState === 'ready'
    ? state.allItems
    : state.cachedItems
  return (Array.isArray(items) ? items : []).map(favoriteToPlace)
}

// 展示資料的地點（日誌樣本用過的地點），收藏能力缺席或未登入時供展示使用。
export function demoPlaces(checkIns) {
  const seen = new Map()
  for (const item of checkIns) {
    if (!item.place?.name || seen.has(item.place.name)) continue
    seen.set(item.place.name, {
      key: `demo-${item.place_id}`,
      place_id: item.place_id,
      name: item.place.name,
      address: item.place.address || '',
      latitude: item.place.latitude,
      longitude: item.place.longitude,
      source: 'demo'
    })
  }
  return [...seen.values()]
}

// 依關鍵字比對名稱與地址（不分大小寫、忽略空白）；同名收藏可能位於不同國家，只略過重複的展示地點。
export function searchPlaces(keyword, places) {
  const normalize = text => String(text || '').toLowerCase().replace(/\s+/g, '')
  const query = normalize(keyword)
  if (!query) return []
  const seen = new Set()
  return places.filter(place => {
    if (!place.name || (place.source !== 'favorite' && seen.has(place.name))) return false
    if (!normalize(place.name).includes(query) && !normalize(place.address).includes(query) &&
      !place.searchAliases?.some(text => normalize(text).includes(query))) return false
    seen.add(place.name)
    return true
  })
}

// 建立補打卡；欄位與一般打卡相同，另以 supplement 標記為補打卡。
export function createSupplementCheckIn({ place, user, date, time, timezone, now = Date.now() }) {
  return {
    id: `mock-checkin-supplement-${now}`,
    place_id: place.place_id,
    mock: true,
    supplement: true,
    user,
    visited_date: date,
    visited_time: time || null,
    timezone,
    personal_rating: null,
    comment: '',
    place: { name: place.name, latitude: place.latitude, longitude: place.longitude },
    photos: []
  }
}
