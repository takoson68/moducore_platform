import { getPartnerToken } from './partnerApi.js'

const API_BASE = (import.meta.env.VITE_EATGOMAP_API_BASE_URL || 'https://eat-travel-map-api.onrender.com/api/v1').replace(/\/$/, '')

async function requestFavoritesApi(path, options = {}) {
  const token = getPartnerToken()
  if (!token) throw new Error('請先登入才能讀取共同收藏')
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { accept: 'application/json', ...(options.body ? { 'content-type': 'application/json' } : {}), authorization: `Bearer ${token}`, ...options.headers }
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(payload.message || `收藏 API 請求失敗（HTTP ${response.status}）`)
    error.status = response.status
    error.payload = payload
    throw error
  }
  return payload
}

export async function listFavorites() {
  const items = []
  let page = 1
  let firstMeta = null
  let firstLinks = null
  let lastPage = 1
  do {
    const payload = await requestFavoritesApi(`/places?page=${page}`)
    items.push(...(Array.isArray(payload?.data) ? payload.data : []))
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
  const payload = await requestFavoritesApi('/places', {
    method: 'POST',
    body: JSON.stringify({ google_place_id: googlePlaceId, category })
  })
  return payload?.data
}

export async function updateFavorite(placeId, fields) {
  const payload = await requestFavoritesApi(`/places/${encodeURIComponent(placeId)}`, {
    method: 'PATCH',
    body: JSON.stringify(fields)
  })
  return payload?.data
}

export async function deleteFavorite(placeId) {
  return requestFavoritesApi(`/places/${encodeURIComponent(placeId)}`, { method: 'DELETE' })
}
