import { requestPartnerApi } from './partnerApi.js'

export async function listFavorites() {
  const items = []
  let page = 1
  let firstMeta = null
  let firstLinks = null
  let lastPage = 1
  do {
    const payload = await requestPartnerApi(`/places?page=${page}`)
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
