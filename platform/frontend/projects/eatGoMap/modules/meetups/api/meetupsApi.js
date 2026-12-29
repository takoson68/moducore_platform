import world from '@/world.js'

const MEMBER_STORE = 'eatGoMapMemberStore'

// 登入憑證由會員能力附加，本模組不讀取。
async function request(path, method = 'GET', body) {
  if (!world.hasStore(MEMBER_STORE)) throw new Error('會員功能未啟用。')
  return world.store(MEMBER_STORE).requestWorker('/api/eatgomap' + path, {
    method, cache: 'no-store', signal: AbortSignal.timeout(20000),
    ...(body ? { body: JSON.stringify(body) } : {})
  })
}

export const sendPasscode = body => request('/passcode', 'POST', body)
export const listMeetups = () => request('/meetups')
export const listHistory = cursor => request('/meetups/history' + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''))
export const getMeetup = id => request('/meetups/item?id=' + id)
export const createMeetup = body => request('/meetups', 'POST', body)
export const updateMeetup = (id, body) => request('/meetups?id=' + id, 'PUT', body)
export const respondMeetup = (id, body) => request('/meetups/response?id=' + id, 'PUT', body)
export const cancelMeetup = (id, body) => request('/meetups/cancel?id=' + id, 'POST', body)
export const exportMeetup = id => request('/meetups/ics?id=' + id)
export const calendarStatus = () => request('/calendar')
export const createCalendar = () => request('/calendar', 'POST', {})
export const updateCalendar = include_note => request('/calendar', 'PUT', { include_note })
export const deleteCalendar = () => request('/calendar', 'DELETE')
