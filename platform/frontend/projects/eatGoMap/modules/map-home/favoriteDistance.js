export function placeCoordinates(item) {
  const details = item?.google_details?.coordinates
  if (details && details.lat != null && details.lng != null) {
    const lat = Number(details.lat)
    const lng = Number(details.lng)
    if (Number.isFinite(lat) && lat >= -90 && lat <= 90 && Number.isFinite(lng) && lng >= -180 && lng <= 180) return { lat, lng }
  }
  if (item?.latitude == null || item?.longitude == null || item.latitude === '' || item.longitude === '') return null
  const lat = Number(item.latitude)
  const lng = Number(item.longitude)
  return Number.isFinite(lat) && lat >= -90 && lat <= 90 && Number.isFinite(lng) && lng >= -180 && lng <= 180 ? { lat, lng } : null
}

// 兩點間的大圓距離（公尺）；任一點缺座標時回傳 null。
export function distanceMeters(item, center) {
  const point = placeCoordinates(item)
  if (!center || !point) return null
  const radians = degrees => degrees * Math.PI / 180
  const latDelta = radians(point.lat - center.lat)
  const lngDelta = radians(point.lng - center.lng)
  const a = Math.sin(latDelta / 2) ** 2 + Math.cos(radians(center.lat)) * Math.cos(radians(point.lat)) * Math.sin(lngDelta / 2) ** 2
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function withinRadius(item, center, radiusMeters) {
  const meters = distanceMeters(item, center)
  return meters !== null && meters <= radiusMeters
}
