import { requestPartnerApi } from './partnerApi.js'

const listRequests = new Map()

export function importFavoritePlaces(places) {
  return requestPartnerApi('/place-imports', {
    method: 'POST',
    body: JSON.stringify(places)
  })
}

export function listFavorites({ latitude, longitude, radius } = {}) {
  const requestKey = JSON.stringify({ latitude: latitude ?? null, longitude: longitude ?? null, radius: radius ?? null })
  if (listRequests.has(requestKey)) return listRequests.get(requestKey)
  const request = listFavoritesPages({ latitude, longitude, radius })
    .finally(() => listRequests.delete(requestKey))
  listRequests.set(requestKey, request)
  return request
}

async function listFavoritesPages({ latitude, longitude, radius } = {}) {
  const items = []
  let page = 1
  let firstMeta = null
  let firstLinks = null
  let lastPage = 1
  do {
    // 第一次不帶 page，後端會直接回傳全部收藏；僅在回應仍標示多頁時才補抓後續頁面，避免資料缺漏
    const query = new URLSearchParams(page > 1 ? { page: String(page) } : {})
    if (Number.isFinite(latitude)) query.set('latitude', String(latitude))
    if (Number.isFinite(longitude)) query.set('longitude', String(longitude))
    // 合作方 API 以 radius_meters（公尺）作為位置篩選半徑；帶座標時為必填
    if (Number.isFinite(radius)) query.set('radius_meters', String(radius))
    const payload = await requestPartnerApi(`/places?${query}`, { signal: AbortSignal.timeout(60000) })
    // 代理頁或截斷的回應不可當成空清單清除本機快照。
    if (!Array.isArray(payload?.data)) throw new Error('收藏清單回應不完整')
    items.push(...payload.data)
    if (page === 1) {
      firstMeta = payload?.meta || null
      firstLinks = payload?.links || null
      lastPage = Math.max(1, Number(payload?.meta?.last_page) || 1)
    }
    page += 1
  } while (page <= lastPage)
  return {
    items,
    meta: firstMeta,
    links: firstLinks
  }
}

export async function createFavorite({ googlePlaceId, category }) {
  const payload = await requestPartnerApi('/places', {
    method: 'POST',
    body: JSON.stringify({ google_place_id: googlePlaceId, category })
  })
  return payload?.data
}

export async function updateFavorite(placeId, fields) {
  const payload = await requestPartnerApi(`/places/${encodeURIComponent(placeId)}`, {
    method: 'PATCH',
    body: JSON.stringify(fields)
  })
  return payload?.data
}

export async function deleteFavorite(placeId) {
  return requestPartnerApi(`/places/${encodeURIComponent(placeId)}`, { method: 'DELETE' })
}
