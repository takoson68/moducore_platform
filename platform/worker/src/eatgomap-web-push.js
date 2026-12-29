// Web Push 加密與發送（RFC 8291、RFC 8292），只使用 Web Crypto，不增加套件。
const encoder = new TextEncoder()
const RECORD_SIZE = 4096
const SEND_TIMEOUT_MS = 10_000
// 只送往瀏覽器廠商的推播服務，避免 Worker 被用來連線任意網址。
const PUSH_HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', '.push.apple.com', '.notify.windows.com']

export function toBase64Url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}
export function fromBase64Url(text) {
  return Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0))
}
function join(...parts) {
  const result = new Uint8Array(parts.reduce((size, part) => size + part.length, 0))
  let offset = 0
  for (const part of parts) { result.set(part, offset); offset += part.length }
  return result
}

export function isPushEndpoint(value) {
  if (typeof value !== 'string' || value.length > 1000) return false
  let url
  try { url = new URL(value) } catch { return false }
  return url.protocol === 'https:' && !url.port && !url.username &&
    PUSH_HOSTS.some(host => host.startsWith('.') ? url.hostname.endsWith(host) : url.hostname === host)
}

async function hkdf(salt, secret, info, length) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8))
}

// keyPair 與 salt 只供標準測試資料代入，正式發送一律隨機產生。
export async function encryptPayload(text, { p256dh, auth }, { keyPair, salt = crypto.getRandomValues(new Uint8Array(16)) } = {}) {
  const curve = { name: 'ECDH', namedCurve: 'P-256' }
  const receiver = fromBase64Url(p256dh)
  const local = keyPair || await crypto.subtle.generateKey(curve, true, ['deriveBits'])
  const sender = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey))
  const shared = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'ECDH', public: await crypto.subtle.importKey('raw', receiver, curve, false, []) }, local.privateKey, 256))
  const secret = await hkdf(fromBase64Url(auth), shared, join(encoder.encode('WebPush: info\0'), receiver, sender), 32)
  const key = await hkdf(salt, secret, encoder.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(salt, secret, encoder.encode('Content-Encoding: nonce\0'), 12)
  const aes = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt'])
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, join(encoder.encode(text), new Uint8Array([2]))))
  const size = new Uint8Array(4)
  new DataView(size.buffer).setUint32(0, RECORD_SIZE)
  return join(salt, size, new Uint8Array([sender.length]), sender, cipher)
}

export const pushConfigured = env => Boolean(env.EATGOMAP_VAPID_PUBLIC_KEY && env.EATGOMAP_VAPID_PRIVATE_KEY && env.EATGOMAP_VAPID_SUBJECT)

export async function vapidAuthorization(env, endpoint, now = Date.now()) {
  const publicKey = fromBase64Url(env.EATGOMAP_VAPID_PUBLIC_KEY)
  const key = await crypto.subtle.importKey('jwk', {
    kty: 'EC', crv: 'P-256', d: env.EATGOMAP_VAPID_PRIVATE_KEY,
    x: toBase64Url(publicKey.slice(1, 33)), y: toBase64Url(publicKey.slice(33, 65))
  }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const part = value => toBase64Url(encoder.encode(JSON.stringify(value)))
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({
    aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 60 * 60, sub: env.EATGOMAP_VAPID_SUBJECT
  })}`
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, encoder.encode(unsigned))
  return `vapid t=${unsigned}.${toBase64Url(signature)}, k=${env.EATGOMAP_VAPID_PUBLIC_KEY}`
}

// 回傳 sent、gone（訂閱已失效）、retry 或 failed。不記錄端點與內容。
export async function sendPush(env, subscription, payload, { ttl, topic }) {
  try {
    const response = await fetch(subscription.endpoint, {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      headers: {
        authorization: await vapidAuthorization(env, subscription.endpoint), 'content-encoding': 'aes128gcm',
        'content-type': 'application/octet-stream', ttl: String(ttl), urgency: 'high', topic
      },
      body: await encryptPayload(JSON.stringify(payload), subscription)
    })
    await response.body?.cancel()
    if (response.ok) return 'sent'
    if ([404, 410].includes(response.status)) return 'gone'
    return response.status === 429 || response.status >= 500 ? 'retry' : 'failed'
  } catch {
    return 'retry'
  }
}
