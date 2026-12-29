import { instantsFor, toLocal } from './meetupTime.js'

// 聚會地點的純函式。欄位順序與 Worker 回傳一致，供比較是否變更。
export function placeFrom(source) {
  return {
    name: (source.name || '').slice(0, 120), address: (source.address || '').slice(0, 300), google_place_id: source.googlePlaceId || '',
    favorite_id: source.favoriteId ?? null, latitude: source.coordinates?.lat ?? null, longitude: source.coordinates?.lng ?? null
  }
}

export const positionOf = place => place && place.latitude !== null && place.longitude !== null
  ? { lat: place.latitude, lng: place.longitude } : null

export const placeLabel = place => place ? place.name || place.address || '地圖上的位置' : '地點待定'

export function matchPlaces(places, keyword) {
  const text = keyword.trim().toLowerCase()
  return text ? places.filter(place => `${place.name} ${place.address}`.toLowerCase().includes(text)) : places
}

// 有座標時導航，只有文字時改為搜尋，避免導到錯誤地點。
export function mapsLink(place) {
  const position = positionOf(place)
  const text = [place.name, place.address].filter(Boolean).join(' ')
  const query = new URLSearchParams(position
    ? { api: '1', destination: `${position.lat},${position.lng}`, ...(place.google_place_id ? { destination_place_id: place.google_place_id } : {}) }
    : { api: '1', query: text })
  return `https://www.google.com/maps/${position ? 'dir' : 'search'}/?${query}`
}

// 同一 Google 地點或同一座標（約 1 公尺）的聚會共用一個標記。
export function groupByPlace(items) {
  const groups = new Map()
  for (const item of items) {
    const position = positionOf(item.place)
    if (!position) continue
    const spot = `${position.lat.toFixed(5)},${position.lng.toFixed(5)}`
    const group = [...groups.values()].find(entry => entry.spot === spot ||
      (item.place.google_place_id && entry.googlePlaceId === item.place.google_place_id))
    if (group) group.items.push(item)
    else groups.set(spot, { id: spot, spot, googlePlaceId: item.place.google_place_id, position, items: [item] })
  }
  return [...groups.values()]
}

// 只列能明確判定的範圍，邊界附近不猜，由使用者自行選時區。[南, 北, 西, 東]
const ZONE_AREAS = [
  ['Asia/Taipei', [21.8, 25.4, 119.9, 122.1]], ['Asia/Hong_Kong', [22.15, 22.5, 113.85, 114.4]], ['Asia/Singapore', [1.2, 1.46, 103.6, 104.05]],
  ['Asia/Bangkok', [12.5, 15.5, 99.6, 101.9]], ['Asia/Bangkok', [7.7, 8.2, 98.2, 98.5]],
  ['Asia/Seoul', [34.8, 37.9, 126.3, 129.55]], ['Asia/Seoul', [33.1, 34.8, 126.1, 128.9]],
  ['Asia/Tokyo', [30, 37.2, 129.7, 141.5]], ['Asia/Tokyo', [37.2, 38, 135, 141.5]], ['Asia/Tokyo', [38, 45.5, 138.2, 145.3]], ['Asia/Tokyo', [24, 30, 122.9, 131.4]]
]
export function zoneAt(place) {
  const position = positionOf(place)
  if (!position) return ''
  return ZONE_AREAS.find(([, [south, north, west, east]]) => position.lat >= south && position.lat <= north && position.lng >= west && position.lng <= east)?.[0] || ''
}

// 換地點後兩地時刻不同時，提出兩種改法。未確認前不改草稿。
export function zoneSuggestion(draft, place) {
  const timezone = zoneAt(place)
  if (!timezone || timezone === draft.timezone) return null
  const local = draft.startDate && draft.startTime ? `${draft.startDate}T${draft.startTime}` : ''
  const probe = local || toLocal(Date.now(), draft.timezone)
  const start = instantsFor(probe, draft.timezone)
  if (!start.length || toLocal(start[0].instant, timezone) === probe) return null
  if (!local) return { timezone, keepInstant: null, keepClock: { timezone, startOffset: null, endOffset: null } }
  const shift = (date, time, offset, names) => {
    if (!date || !time) return {}
    const options = instantsFor(`${date}T${time}`, draft.timezone)
    const { instant } = options.find(option => option.offset === offset) || options[0] || {}
    if (instant === undefined) return {}
    const [nextDate, nextTime] = toLocal(instant, timezone).split('T')
    const match = instantsFor(`${nextDate}T${nextTime}`, timezone).find(option => option.instant === instant)
    return { [names[0]]: nextDate, [names[1]]: nextTime, [names[2]]: match.offset }
  }
  return {
    timezone,
    keepInstant: {
      timezone, ...shift(draft.startDate, draft.startTime, draft.startOffset, ['startDate', 'startTime', 'startOffset']),
      ...shift(draft.endDate, draft.endTime, draft.endOffset, ['endDate', 'endTime', 'endOffset'])
    },
    keepClock: { timezone, startOffset: null, endOffset: null }
  }
}
