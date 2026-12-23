import { getPartnerToken } from './partnerApi.js'

export async function avatarRequest(token, path = '', options = {}) {
  if (!token || token !== getPartnerToken()) throw new Error('會員已變更，請重新開啟。')
  const response = await fetch('/api/eatgomap/avatars' + path, {
    ...options, cache: 'no-store', signal: AbortSignal.timeout(20000),
    headers: { authorization: 'Bearer ' + token, ...(options.body ? { 'content-type': 'image/jpeg' } : {}) }
  })
  if (response.ok && response.headers.get('content-type') === 'image/jpeg') return response.blob()
  const result = await response.json().catch(() => null)
  if (!response.ok || !result) {
    throw Object.assign(new Error(result?.error?.message || '暫時無法同步頭像，請稍後再試。'), { status: response.status })
  }
  return result
}
