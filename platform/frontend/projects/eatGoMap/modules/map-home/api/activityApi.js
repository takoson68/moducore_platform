import { requestPartnerApi } from './partnerApi.js'

function queryString(values) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    if (value !== null && value !== undefined && value !== '') query.set(key, String(value))
  }
  return query.toString()
}

async function listAll(path, filters = {}) {
  const items = []
  let page = 1
  let lastPage = 1
  do {
    const separator = path.includes('?') ? '&' : '?'
    const query = queryString({ ...filters, page, per_page: 100 })
    const payload = await requestPartnerApi(`${path}${separator}${query}`)
    items.push(...(Array.isArray(payload?.data) ? payload.data : []))
    lastPage = Math.max(1, Number(payload?.meta?.last_page) || 1)
    page += 1
  } while (page <= lastPage)
  return items
}

export function listCheckIns({ placeId, userId } = {}) {
  return listAll('/check-ins', { place_id: placeId, user_id: userId })
}

export async function getCheckIn(checkInId) {
  const payload = await requestPartnerApi(`/check-ins/${encodeURIComponent(checkInId)}`)
  return payload?.data || null
}

export async function createCheckIn(fields) {
  const payload = await requestPartnerApi('/check-ins', {
    method: 'POST',
    body: JSON.stringify(fields)
  })
  return payload?.data?.check_in ?? payload?.check_in ?? payload?.data ?? null
}

export async function updateCheckIn(checkInId, fields) {
  const payload = await requestPartnerApi(`/check-ins/${encodeURIComponent(checkInId)}`, {
    method: 'PATCH',
    body: JSON.stringify(fields)
  })
  return payload?.data || null
}

export function deleteCheckIn(checkInId) {
  return requestPartnerApi(`/check-ins/${encodeURIComponent(checkInId)}`, { method: 'DELETE' })
}

export function listPlaceComments(placeId) {
  return listAll(`/places/${encodeURIComponent(placeId)}/comments`)
}

export async function createPlaceComment(placeId, content) {
  const payload = await requestPartnerApi(`/places/${encodeURIComponent(placeId)}/comments`, {
    method: 'POST',
    body: JSON.stringify({ content })
  })
  return payload?.data || null
}

export async function updatePlaceComment(placeId, commentId, content) {
  const payload = await requestPartnerApi(`/places/${encodeURIComponent(placeId)}/comments/${encodeURIComponent(commentId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ content })
  })
  return payload?.data || null
}

export function deletePlaceComment(placeId, commentId) {
  return requestPartnerApi(`/places/${encodeURIComponent(placeId)}/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE' })
}

export async function listUnreadPlaces() {
  const result = await requestPartnerApi('/place-comments/unread', { signal: AbortSignal.timeout(60000) })
  if (!Array.isArray(result?.data) || result.meta?.unread_place_count !== result.data.length ||
    result.data.some(row => !row?.place_id || !row.latest_comment?.author || !row.unread_count)) {
    throw new Error('新留言清單資料不完整')
  }
  return result
}

export function markCommentsRead(placeId, ids) {
  return requestPartnerApi(`/places/${encodeURIComponent(placeId)}/comments/read`, {
    method: 'POST',
    body: JSON.stringify({ comment_ids: ids }),
    signal: AbortSignal.timeout(60000)
  })
}
