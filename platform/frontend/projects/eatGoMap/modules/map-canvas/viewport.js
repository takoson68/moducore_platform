// 初始視野：找出打卡集中的核心區域，讓地圖先框住大多數點，離群點保留在地圖上但不納入初始畫面。
// 純函式，不依賴 Google Maps，便於單元測試。

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

// 等距長方近似，城市尺度誤差可忽略。
function distanceKm(a, b) {
  const rad = Math.PI / 180
  const x = (b.longitude - a.longitude) * rad * Math.cos(((a.latitude + b.latitude) / 2) * rad)
  const y = (b.latitude - a.latitude) * rad
  return Math.sqrt(x * x + y * y) * 6371
}

// minRadiusKm 取城市尺度 5 公里，避免把同城的半日行程（如台南安平）誤判為離群。
// 回傳 { core, outside }。離群點定義：與中位中心的距離超過 max(minRadiusKm, factor × 中位距離)。
// 核心點數不足 minRatio 時視為沒有明確核心，全部納入。
export function selectCorePoints(points, { minRatio = 0.6, minRadiusKm = 5, factor = 3 } = {}) {
  if (points.length < 4) return { core: points, outside: [] }
  const center = { latitude: median(points.map(p => p.latitude)), longitude: median(points.map(p => p.longitude)) }
  const distances = points.map(point => distanceKm(center, point))
  const threshold = Math.max(minRadiusKm, factor * median(distances))
  const core = points.filter((_, index) => distances[index] <= threshold)
  const outside = points.filter((_, index) => distances[index] > threshold)
  if (!outside.length || core.length < Math.max(2, Math.ceil(points.length * minRatio))) return { core: points, outside: [] }
  return { core, outside }
}
