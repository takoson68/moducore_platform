import { distanceMeters } from './favoriteDistance.js'

// 區域評分榜的純計算：只整理畫面上已有的收藏資料，不讀寫 Store 或 API。

// 由地址取出行政區，例如「台北市中山區南京東路」→「中山區」、「大阪市中央区」→「中央区」。
// 取不到時回傳 null，該筆只出現在「全部」。
export function districtFromAddress(address) {
  if (typeof address !== 'string') return null
  const match = address.match(/[市縣县都府]\s*([^\s\d,，、市縣县都府]{1,4}?[區区鎮鄉])/)
  return match ? match[1] : null
}

export function averageRating(item) {
  const value = item?.average_personal_rating
  if (value === null || value === undefined || value === '') return null
  const rating = Number(value)
  return Number.isFinite(rating) ? rating : null
}

function compareNullable(a, b, direction) {
  if (a === null && b === null) return 0
  if (a === null) return 1
  if (b === null) return -1
  return direction === 'desc' ? b - a : a - b
}

// 依排序方式建立榜單：rating 依平均評分高到低（同分較近者在前），distance 依距離近到遠。
// 沒有評分或距離的項目一律排在最後。
export function buildRegionRanking(items, { center = null, sort = 'rating', district = 'all' } = {}) {
  const rows = items.map(item => ({
    item,
    district: districtFromAddress(item.displayAddress),
    rating: averageRating(item),
    meters: distanceMeters(item, center)
  }))
  const filtered = district === 'all' ? rows : rows.filter(row => row.district === district)
  return filtered.sort((a, b) => sort === 'distance'
    ? compareNullable(a.meters, b.meters, 'asc') || compareNullable(a.rating, b.rating, 'desc')
    : compareNullable(a.rating, b.rating, 'desc') || compareNullable(a.meters, b.meters, 'asc'))
}

// 列出出現過的行政區，收藏數多者在前。
export function rankingDistricts(items) {
  const counts = new Map()
  for (const item of items) {
    const district = districtFromAddress(item.displayAddress)
    if (district) counts.set(district, (counts.get(district) || 0) + 1)
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name)
}

export function formatDistance(meters) {
  if (meters === null) return ''
  return meters < 1000 ? `${Math.round(meters / 10) * 10}m` : `${(meters / 1000).toFixed(1)}km`
}

function checkInPlaceId(checkIn) {
  const id = checkIn?.place?.id ?? checkIn?.place_id
  return id === null || id === undefined ? null : String(id)
}

function ratedAt(checkIn) {
  const time = Date.parse(checkIn?.created_at || `${checkIn?.visited_date}T${checkIn?.visited_time || '00:00:00'}`)
  return Number.isFinite(time) ? time : Number.POSITIVE_INFINITY
}

// 由全部打卡整理每個地點的「評分領先者」：各人以自己有評分打卡的平均分比較，
// 最高分者顯示其頭像；同分時全部列出，先評分者在前。回傳 Map<placeId, 使用者陣列>。
export function ratingLeadersByPlace(checkIns) {
  const places = new Map()
  for (const checkIn of Array.isArray(checkIns) ? checkIns : []) {
    const placeId = checkInPlaceId(checkIn)
    const rating = Number(checkIn?.personal_rating)
    const userId = checkIn?.user?.id
    if (!placeId || userId === undefined || checkIn.personal_rating === null || !Number.isFinite(rating)) continue
    if (!places.has(placeId)) places.set(placeId, new Map())
    const users = places.get(placeId)
    const entry = users.get(userId) || { user: checkIn.user, total: 0, count: 0, firstRatedAt: Number.POSITIVE_INFINITY }
    entry.total += rating
    entry.count += 1
    entry.firstRatedAt = Math.min(entry.firstRatedAt, ratedAt(checkIn))
    users.set(userId, entry)
  }
  const leaders = new Map()
  for (const [placeId, users] of places) {
    const scored = [...users.values()].map(entry => ({ ...entry, average: Math.round(entry.total / entry.count * 100) / 100 }))
    const top = Math.max(...scored.map(entry => entry.average))
    leaders.set(placeId, scored
      .filter(entry => entry.average === top)
      .sort((a, b) => a.firstRatedAt - b.firstRatedAt)
      .map(entry => ({ ...entry.user, average: entry.average })))
  }
  return leaders
}

// 評分頭像顆數以半顆為最小單位，取最接近的半顆；正好落在中間時往下取（3.25 → 3、3.33 → 3.5）。
export function ratingIconUnits(rating) {
  const value = Number(rating)
  if (!Number.isFinite(value) || value <= 0) return 0
  return Math.max(0, Math.ceil(value * 2 - 0.5 - 1e-9) / 2)
}
