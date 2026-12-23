const API_BASE = (import.meta.env.VITE_EATGOMAP_API_BASE_URL || 'https://eat-travel-map-api.onrender.com/api/v1').replace(/\/$/, '')
const TOKEN_KEY = 'eatGoMap:partner-token'

function revokeWebSession(token) {
  return fetch('/api/eatgomap/web-session', {
    method: 'DELETE', headers: { authorization: 'Bearer ' + token },
    signal: AbortSignal.timeout(3000)
  }).catch(() => null)
}

function clearPartnerToken() {
  try { window.localStorage.removeItem(TOKEN_KEY) } catch { /* 本機儲存可能不可用 */ }
}

async function request(path, { token, ...options } = {}) {
  const response = await fetch(path === '/auth/tokens' ? '/api/eatgomap/member-login' : `${API_BASE}${path}`, {
    ...options,
    headers: {
      accept: 'application/json',
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  })
  const payload = response.status === 204 ? null : await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(payload?.message || `合作方 API 請求失敗（HTTP ${response.status}）`)
    error.status = response.status
    error.payload = payload
    throw error
  }
  return payload
}

export async function requestPartnerApi(path, options = {}) {
  const token = getPartnerToken()
  if (!token) throw new Error('請先登入才能使用合作方 API')
  return request(path, { ...options, token })
}

export async function listPartnerUsers() {
  const payload = await request('/users')
  return payload?.data || []
}

export async function loginPartnerUser(avatarCode, deviceName) {
  const payload = await request('/auth/tokens', {
    method: 'POST',
    body: JSON.stringify({ avatar_code: avatarCode, device_name: deviceName })
  })
  const token = payload?.data?.token
  if (typeof token !== 'string' || !token) throw new Error('登入回應沒有提供有效 token')
  window.localStorage.setItem(TOKEN_KEY, token)
  return payload.data.user
}

export function getPartnerToken() {
  try { return window.localStorage.getItem(TOKEN_KEY) || '' } catch { return '' }
}

export async function getPartnerMe() {
  const token = getPartnerToken()
  if (!token) return null
  try {
    const payload = await request('/me', { token, signal: AbortSignal.timeout(60000) })
    if (token !== getPartnerToken() || !payload?.data?.avatar_code) throw new Error('尚未取得有效的會員資料')
    return payload.data
  } catch (error) {
    if (error?.status === 401 && token === getPartnerToken()) {
      void revokeWebSession(token)
      clearPartnerToken()
      return null
    }
    throw error
  }
}

export async function revokePartnerToken() {
  const token = getPartnerToken()
  try {
    if (token) await request('/auth/token', { method: 'DELETE', token })
  } catch (error) {
    if (error?.status !== 401) throw error
  } finally {
    if (token) await revokeWebSession(token)
    clearPartnerToken()
  }
}
