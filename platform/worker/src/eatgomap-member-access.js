import { requireWebUser, webSessionHash } from './eatgomap-partner.js'
import { HttpError, json, readJson } from './response.js'

// 合作方登入只需選會員。聚會等私人資料另以兩人共用的通行碼確認裝置。
export const MEMBER_IDS = [1, 2]
const SOURCE_WINDOW_MS = 15 * 60 * 1000
const SOURCE_LIMIT = 5
const TOTAL_WINDOW_MS = 60 * 60 * 1000
const TOTAL_LIMIT = 30

async function sha256(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

function randomToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('')
}

async function requireMember(request, env) {
  const user = await requireWebUser(request, env)
  if (!MEMBER_IDS.includes(user.id)) throw new HttpError(403, 'MEMBER_ONLY', '只有 EatGoMap 成員可以使用。')
  return user
}

export async function requireVerifiedMember(request, env) {
  const user = await requireMember(request, env)
  const verifiedAt = await env.DB.prepare('SELECT verified_at FROM eatgomap_web_sessions WHERE token_hash = ?')
    .bind(await webSessionHash(request)).first('verified_at')
  if (!verifiedAt) throw new HttpError(403, 'PASSCODE_REQUIRED', '請先輸入共用通行碼。')
  return user
}

// 先占用一次嘗試額度再比對，避免同時送出多筆時繞過限制。
async function takeAttempt(request, env, now) {
  const source = await sha256('passcode-source:' + (request.headers.get('cf-connecting-ip') || 'unknown'))
  const [, inserted] = await env.DB.batch([
    env.DB.prepare('DELETE FROM eatgomap_passcode_attempts WHERE created_at <= ?').bind(now - TOTAL_WINDOW_MS),
    env.DB.prepare(`INSERT INTO eatgomap_passcode_attempts (source_hash, created_at) SELECT ?1, ?2
      WHERE (SELECT COUNT(*) FROM eatgomap_passcode_attempts WHERE source_hash = ?1 AND created_at > ?3) < ?4
        AND (SELECT COUNT(*) FROM eatgomap_passcode_attempts) < ?5`)
      .bind(source, now, now - SOURCE_WINDOW_MS, SOURCE_LIMIT, TOTAL_LIMIT)
  ])
  if (!inserted.meta.changes) throw new HttpError(429, 'PASSCODE_LOCKED', '嘗試次數過多，請稍後再試。')
  return source
}

function markVerified(env, sessionHash, now) {
  return env.DB.prepare('UPDATE eatgomap_web_sessions SET verified_at = ? WHERE token_hash = ? AND user_id IS NOT NULL')
    .bind(now, sessionHash)
}

export async function passcodeStatus(request, env) {
  await requireMember(request, env)
  const verifiedAt = await env.DB.prepare('SELECT verified_at FROM eatgomap_web_sessions WHERE token_hash = ?')
    .bind(await webSessionHash(request)).first('verified_at')
  return json({ verified: Boolean(verifiedAt) })
}

// 首次輸入 passcode 會取得 device_token。同一裝置換人登入時改送 device_token，不必重新輸入。
export async function verifyPasscode(request, env) {
  await requireMember(request, env)
  const input = await readJson(request)
  const sessionHash = await webSessionHash(request)
  const now = Date.now()

  if (input.device_token !== undefined) {
    if (typeof input.device_token !== 'string' || !/^[a-f0-9]{64}$/.test(input.device_token)) {
      throw new HttpError(403, 'DEVICE_UNKNOWN', '請重新輸入共用通行碼。')
    }
    const known = await env.DB.prepare('SELECT 1 AS ok FROM eatgomap_trusted_devices WHERE token_hash = ?')
      .bind(await sha256(input.device_token)).first()
    if (!known) throw new HttpError(403, 'DEVICE_UNKNOWN', '請重新輸入共用通行碼。')
    await markVerified(env, sessionHash, now).run()
    return json({ verified: true })
  }

  if (typeof input.passcode !== 'string' || !input.passcode || input.passcode.length > 128) {
    throw new HttpError(422, 'INVALID_PASSCODE', '請輸入共用通行碼。')
  }
  // 未設定 Secret 時一律拒絕，不得視為免驗證。
  if (!env.EATGOMAP_PASSCODE) throw new HttpError(503, 'PASSCODE_NOT_CONFIGURED', '尚未設定共用通行碼。')
  const source = await takeAttempt(request, env, now)
  // 比對摘要，避免比對時間透露內容。
  if (await sha256(input.passcode) !== await sha256(env.EATGOMAP_PASSCODE)) {
    throw new HttpError(403, 'PASSCODE_WRONG', '通行碼不正確。')
  }
  const deviceToken = randomToken()
  await env.DB.batch([
    markVerified(env, sessionHash, now),
    env.DB.prepare('INSERT INTO eatgomap_trusted_devices (token_hash, created_at) VALUES (?, ?)').bind(await sha256(deviceToken), now),
    env.DB.prepare('DELETE FROM eatgomap_passcode_attempts WHERE source_hash = ?').bind(source)
  ])
  return json({ verified: true, device_token: deviceToken })
}
