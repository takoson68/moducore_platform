// 裝置端推播與徽章。與 public/eatgomap-sw.js 共用同一個小型 IndexedDB。
const DATABASE = 'eatgomap-push'
const WORKER_URL = '/eatgomap-sw.js'
const OPEN_EXPIRES_MS = 2 * 60 * 1000

function database() {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('state')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
// change 收到目前值並回傳新值，在同一筆交易完成，避免與 Service Worker 互相覆蓋。
async function access(key, change) {
  const db = await database()
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('state', change ? 'readwrite' : 'readonly')
      const store = transaction.objectStore('state')
      const request = store.get(key)
      let result
      request.onsuccess = () => {
        result = request.result
        if (!change) return
        const next = change(result)
        if (next === undefined) store.delete(key)
        else store.put(next, key)
        if (key === 'badge') result = next
      }
      transaction.oncomplete = () => resolve(result)
      transaction.onerror = transaction.onabort = () => reject(transaction.error)
    })
  } finally { db.close() }
}

async function showBadge(total) {
  try {
    if (total) await navigator.setAppBadge?.(total)
    else await navigator.clearAppBadge?.()
  } catch { /* 不支援徽章時略過 */ }
}

// counts 只帶已確認的數字，查不到的項目沿用上次結果。
export async function saveBadge(user, counts) {
  const state = await access('badge', current => {
    const base = current?.user === user ? current : { user }
    // 查詢期間若已收到較新的推播，保留推播帶來的數字。
    return counts.at < base.at ? base : { ...base, ...counts }
  }).catch(() => ({ ...counts }))
  await showBadge((state.comments || 0) + (state.meetups || 0))
}
export async function clearBadge() {
  await access('badge', () => undefined).catch(() => {})
  await showBadge(0)
}
export async function takeOpenTarget() {
  const target = await access('open', () => undefined).catch(() => null)
  return target && Date.now() - target.at < OPEN_EXPIRES_MS ? target.url : ''
}

export function pushSupport() {
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) {
    return Notification.permission === 'denied' ? 'denied' : 'ready'
  }
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  return apple && !window.matchMedia('(display-mode: standalone)').matches ? 'install' : 'unsupported'
}

function decodeKey(value) {
  return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0))
}
function sameKey(subscription, publicKey) {
  const current = subscription.options?.applicationServerKey
  if (!current) return true
  const [a, b] = [new Uint8Array(current), decodeKey(publicKey)]
  return a.length === b.length && a.every((byte, index) => byte === b[index])
}
const details = subscription => {
  const { endpoint, keys } = subscription.toJSON()
  return { endpoint, p256dh: keys.p256dh, auth: keys.auth }
}

export async function currentSubscription(publicKey) {
  const registration = await navigator.serviceWorker.getRegistration('/')
  const subscription = await registration?.pushManager.getSubscription()
  return subscription && Notification.permission === 'granted' && sameKey(subscription, publicKey) ? details(subscription) : null
}
// 必須由使用者點按觸發，先問權限再做其他等待。
export async function subscribe(publicKey) {
  if (await Notification.requestPermission() !== 'granted') throw Object.assign(new Error('尚未允許通知。'), { code: 'NOT_GRANTED' })
  await navigator.serviceWorker.register(WORKER_URL, { scope: '/' })
  const registration = await navigator.serviceWorker.ready
  let subscription = await registration.pushManager.getSubscription()
  if (subscription && !sameKey(subscription, publicKey)) {
    await subscription.unsubscribe()
    subscription = null
  }
  subscription ||= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeKey(publicKey) })
  return details(subscription)
}
export async function unsubscribe() {
  const registration = await navigator.serviceWorker.getRegistration('/')
  await (await registration?.pushManager.getSubscription())?.unsubscribe()
}
