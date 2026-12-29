import { HttpError, json, readJson } from './response.js'

// eatGoMap 與合作方 API 的共用工具：以使用者自己的合作方 token 確認身分、查詢地點。
// 我們的 Worker 不保存合作方 token；身分快取只以 token 的 SHA-256 雜湊作為 key。

const DEFAULT_PARTNER_API_BASE_URL = 'https://eat-travel-map-api.onrender.com/api/v1'
const PARTNER_TIMEOUT_MS = 10_000
// 合作方架在 Render，閒置後冷啟動需 20～50 秒；身分短暫快取以免每次呼叫都等 /me。
// 代價：token 被撤銷後，最多 5 分鐘內同一 Worker 實例仍可能接受，僅適用於兩人自用的低風險資料。
const IDENTITY_TTL_MS = 5 * 60 * 1000
const IDENTITY_CACHE_LIMIT = 200
const identityCache = new Map()

export function partnerApiBase(env) {
  return (env.EATGOMAP_PARTNER_API_BASE_URL || DEFAULT_PARTNER_API_BASE_URL).replace(/\/$/, '')
}

function bearerAuthorization(request) {
  const authorization = request.headers.get('Authorization') || ''
  if (!/^Bearer \S+$/.test(authorization)) {
    throw new HttpError(401, 'PARTNER_AUTH_REQUIRED', '請先登入 EatGoMap。')
  }
  return authorization
}

async function identityCacheKey(authorization) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(authorization))
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

// 測試用：清除同一實例內的身分快取
export function clearEatGoMapIdentityCache() {
  identityCache.clear()
}

async function requestPartner(env, path, authorization, fetchImpl, unavailableCode, unavailableMessage) {
  let response
  try {
    response = await fetchImpl(`${partnerApiBase(env)}${path}`, {
      headers: { accept: 'application/json', authorization },
      signal: AbortSignal.timeout(PARTNER_TIMEOUT_MS)
    })
  } catch {
    throw new HttpError(503, unavailableCode, unavailableMessage)
  }
  // 合作方回 502／503／504（例如 Render 喚醒中）視為暫時無法使用，其他錯誤由呼叫端判斷
  if ([502, 503, 504].includes(response.status)) throw new HttpError(503, unavailableCode, unavailableMessage)
  return response
}

// 以合作方 GET /me 確認身分；回傳 { username, id }。id 為合作方 user id，取不到時為 null。
export async function authenticateEatGoMapPartner(request, env, fetchImpl = fetch, now = Date.now(), fresh = false) {
  const authorization = bearerAuthorization(request)
  const key = await identityCacheKey(authorization)
  const cached = identityCache.get(key)
  if (!fresh && cached && cached.expiresAt > now) return cached.identity
  if (cached) identityCache.delete(key)

  const response = await requestPartner(env, '/me', authorization, fetchImpl, 'PARTNER_AUTH_UNAVAILABLE', 'EatGoMap 登入驗證暫時無法使用。')
  if (response.status === 401) throw new HttpError(401, 'PARTNER_AUTH_INVALID', 'EatGoMap 登入已失效。')
  if (!response.ok) throw new HttpError(502, 'PARTNER_AUTH_FAILED', 'EatGoMap 登入驗證失敗。')
  const payload = await response.json().catch(() => null)
  const user = payload?.data
  const id = Number(user?.id)
  const username = user?.display_name || user?.avatar_code || (Number.isSafeInteger(id) ? String(user.id) : '')
  if (!username) throw new HttpError(502, 'PARTNER_AUTH_INVALID_RESPONSE', 'EatGoMap 登入驗證回應無效。')
  const identity = { username, id: Number.isSafeInteger(id) && id > 0 ? id : null }

  identityCache.set(key, { identity, expiresAt: now + IDENTITY_TTL_MS })
  if (identityCache.size > IDENTITY_CACHE_LIMIT) identityCache.delete(identityCache.keys().next().value)
  return identity
}

// 寫入共用資料前使用：除了登入有效，還必須取得合作方 user id 才能記錄「誰做的」。
export async function requireEatGoMapUser(request, env, fetchImpl = fetch, now = Date.now()) {
  const identity = await authenticateEatGoMapPartner(request, env, fetchImpl, now)
  if (!identity.id) throw new HttpError(502, 'PARTNER_AUTH_INVALID_RESPONSE', 'EatGoMap 登入驗證回應缺少使用者 id。')
  return identity
}

export function parsePartnerPlaceId(value) {
  const text = String(value ?? '').trim()
  const id = Number(text)
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(id) || id <= 0) {
    throw new HttpError(400, 'INVALID_PLACE_ID', 'placeId 必須是正整數')
  }
  return id
}

// 以使用者自己的 token 向合作方查詢收藏地點，作為「已收藏」「已打卡」等規則的伺服器端依據。
// 回傳 { id, checkInsCount, isArchived }；已取消收藏或不存在時回 404。
export async function fetchPartnerPlace(request, env, placeId, fetchImpl = fetch) {
  const authorization = bearerAuthorization(request)
  const id = parsePartnerPlaceId(placeId)
  const response = await requestPartner(env, `/places/${id}`, authorization, fetchImpl, 'PARTNER_UNAVAILABLE', '合作方服務暫時無法使用，請稍後再試。')
  if (response.status === 401) throw new HttpError(401, 'PARTNER_AUTH_INVALID', 'EatGoMap 登入已失效。')
  if (response.status === 404) throw new HttpError(404, 'PLACE_NOT_FOUND', '找不到這個收藏地點')
  if (!response.ok) throw new HttpError(502, 'PARTNER_FAILED', '合作方服務回應錯誤')
  const payload = await response.json().catch(() => null)
  const place = payload?.data
  if (Number(place?.id) !== id) throw new HttpError(502, 'PARTNER_INVALID_RESPONSE', '合作方地點回應無效')
  const isArchived = Boolean(place.is_archived)
  if (isArchived) throw new HttpError(404, 'PLACE_NOT_FOUND', '這個地點已取消收藏')
  return { id, checkInsCount: Math.max(0, Number(place.check_ins_count) || 0), isArchived }
}

// 查詢某位使用者是否「吃過」某間店：以有評分（personal_rating 不為 null）的打卡為準，
// 只打卡沒評分（例如路過、排隊沒吃到）不算吃過。讀取該使用者在此店的打卡（最多 100 筆）判斷。
export async function hasPartnerUserRated(request, env, placeId, userId, fetchImpl = fetch) {
  const authorization = bearerAuthorization(request)
  const id = parsePartnerPlaceId(placeId)
  const query = new URLSearchParams({ place_id: String(id), user_id: String(userId), per_page: '100' })
  const response = await requestPartner(env, `/check-ins?${query}`, authorization, fetchImpl, 'PARTNER_UNAVAILABLE', '合作方服務暫時無法使用，請稍後再試。')
  if (response.status === 401) throw new HttpError(401, 'PARTNER_AUTH_INVALID', 'EatGoMap 登入已失效。')
  if (!response.ok) throw new HttpError(502, 'PARTNER_FAILED', '合作方服務回應錯誤')
  const payload = await response.json().catch(() => null)
  if (!Array.isArray(payload?.data)) throw new HttpError(502, 'PARTNER_INVALID_RESPONSE', '合作方打卡回應無效')
  return payload.data.some(checkIn => checkIn?.personal_rating !== null && checkIn?.personal_rating !== undefined)
}

// 與瀏覽器登入一同建立和撤銷。沿用既有 D1 欄位，不再用七天計時器要求補驗。
const LOGIN_LIFETIME = Number.MAX_SAFE_INTEGER

function revokedWebSession() {
  return new HttpError(401, 'PARTNER_AUTH_INVALID', 'EatGoMap 登入已失效。')
}

// 只轉送固定的登入端點。會員編號及新憑證必須來自同一次合作方登入回應。
export async function loginEatGoMapMember(request, env) {
  const { avatar_code, device_name } = await readJson(request)
  if (!['tako', 'julie'].includes(avatar_code) || typeof device_name !== 'string' || !device_name.trim() || device_name.length > 128) {
    throw new HttpError(400, 'INVALID_MEMBER', '請重新選擇會員。')
  }
  let response
  try {
    response = await fetch(partnerApiBase(env) + '/auth/tokens', {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(60000),
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({ avatar_code, device_name })
    })
  } catch {
    throw new HttpError(503, 'PARTNER_UNAVAILABLE', '登入服務暫時無法使用。')
  }
  if (!response.ok) throw new HttpError(response.status >= 400 ? response.status : 502, 'LOGIN_FAILED', '會員登入失敗，請稍後重試。')
  const payload = await response.json().catch(() => null)
  const { token, user } = payload?.data ?? {}
  if (typeof token !== 'string' || !/^\S+$/.test(token) || user?.avatar_code !== avatar_code ||
      !Number.isSafeInteger(user.id) || user.id <= 0) {
    throw new HttpError(502, 'INVALID_LOGIN_RESPONSE', '無法確認登入會員。')
  }
  const key = await identityCacheKey('Bearer ' + token)
  await env.DB.prepare('INSERT INTO eatgomap_web_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(key, user.id, LOGIN_LIFETIME).run()
  return json({ data: { token, user } }, response.status)
}

// 登入憑證的摘要，供其他 eatGoMap 功能對應同一筆登入紀錄。
export function webSessionHash(request) {
  return identityCacheKey(bearerAuthorization(request))
}

export async function requireWebUser(request, env) {
  const key = await identityCacheKey(bearerAuthorization(request))
  const row = await env.DB.prepare('SELECT user_id, expires_at FROM eatgomap_web_sessions WHERE token_hash = ?')
    .bind(key).first()
  if (row && !row.user_id) throw revokedWebSession()
  if (!row || row.expires_at <= Date.now()) {
    throw new HttpError(409, 'MEMBER_LOGIN_REQUIRED', '舊版登入紀錄已失效，請重新選擇一次會員。')
  }
  // 僅接續仍有效的舊版登入，不恢復過期或已撤銷的紀錄。
  if (row.expires_at !== LOGIN_LIFETIME) {
    const result = await env.DB.prepare('UPDATE eatgomap_web_sessions SET expires_at = ? WHERE token_hash = ? AND user_id = ? AND expires_at > ?')
      .bind(LOGIN_LIFETIME, key, row.user_id, Date.now()).run()
    if (!result.meta.changes) throw revokedWebSession()
  }
  return { id: row.user_id }
}

export async function revokeWebSession(request, env) {
  const key = await identityCacheKey(bearerAuthorization(request))
  identityCache.delete(key)
  await env.DB.prepare('UPDATE eatgomap_web_sessions SET user_id = NULL WHERE token_hash = ?').bind(key).run()
  return json({ ok: true })
}
