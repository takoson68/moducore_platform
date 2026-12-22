const API_BASE = (import.meta.env.VITE_EATGOMAP_API_BASE_URL || 'https://eat-travel-map-api.onrender.com/api/v1').replace(/\/$/, '')
const TOKEN_KEY = 'eatGoMap:partner-token'

const webSessionUrl = '/api/eatgomap/web-session'
let preparing = null

// 背景準備網路收集授權，不阻塞會員登入。下次讀取仍會由 Worker 驗證。
async function webSession(token, method) {
  if (method === 'DELETE' && preparing?.token === token) await preparing.promise
  return fetch(webSessionUrl, {
    method, headers: { authorization: 'Bearer ' + token },
    signal: AbortSignal.timeout(method === 'DELETE' ? 3000 : 12000)
  }).catch(() => null)
}

function prepareWebSession(token) {
  if (preparing?.token === token) return
  const pending = { token, promise: webSession(token, 'POST') }
  preparing = pending
  pending.promise.finally(() => { if (preparing === pending) preparing = null })
}

export async function waitForWebSession() {
  if (!preparing || preparing.token !== getPartnerToken()) return
  const response = await preparing.promise
  if (response?.status === 401) throw Object.assign(new Error('登入已失效，請重新選擇使用者。'), { status: 401 })
  if (!response?.ok) throw new Error('暫時無法確認登入狀態，請稍後重試。')
}

function clearPartnerToken() {
  try { window.localStorage.removeItem(TOKEN_KEY) } catch { /* 本機儲存可能不可用 */ }
}

async function request(path, { token, ...options } = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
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
  prepareWebSession(token)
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
    prepareWebSession(token)
    return payload.data
  } catch (error) {
    if (error?.status === 401 && token === getPartnerToken()) {
      void webSession(token, 'DELETE')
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
    if (token) await webSession(token, 'DELETE')
    clearPartnerToken()
  }
}
