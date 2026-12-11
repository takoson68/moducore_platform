import world from '@/world.js'

const MEMBER_STORE = 'eatGoMapMemberStore'

function request(path, options = {}) {
  if (!world.hasStore(MEMBER_STORE)) throw new Error('會員功能未啟用，無法讀取旅遊日誌。')
  return world.store(MEMBER_STORE).requestPartner(path, options)
}

function dateQuery(startDate, endDate) {
  if (!startDate && !endDate) return ''
  const query = new URLSearchParams({ start_date: startDate, end_date: endDate })
  return `?${query}`
}

export async function listTrips() {
  const trips = []
  let page = 1
  let lastPage = 1
  do {
    const payload = await request(`/trips?page=${page}&per_page=100`)
    trips.push(...(Array.isArray(payload?.data) ? payload.data : []))
    lastPage = Math.max(1, Number(payload?.meta?.last_page) || 1)
    page += 1
  } while (page <= lastPage)
  return trips
}

export async function getTrip(id) {
  const payload = await request(`/trips/${encodeURIComponent(id)}`)
  return payload?.data || null
}

export async function createTrip(fields) {
  const payload = await request('/trips', { method: 'POST', body: JSON.stringify(fields) })
  return payload?.data || null
}

export async function getTripCandidates(id, { startDate, endDate } = {}) {
  const payload = await request(`/trips/${encodeURIComponent(id)}/check-in-candidates${dateQuery(startDate, endDate)}`)
  const data = payload?.data || {}
  const current = data.current_check_ins || data.current || data.included || data.check_ins || []
  const candidates = data.candidates || data.available_check_ins || data.available || []
  return { current: Array.isArray(current) ? current : [], candidates: Array.isArray(candidates) ? candidates : [] }
}

export async function updateTrip(id, fields) {
  const payload = await request(`/trips/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(fields) })
  return payload?.data || null
}

export function deleteTrip(id) {
  return request(`/trips/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
