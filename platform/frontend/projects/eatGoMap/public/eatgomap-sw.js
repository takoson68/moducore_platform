// 只處理聚會推播與徽章，不攔截網路請求，也不快取頁面。
const DATABASE = 'eatgomap-push'

function database() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('state')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
async function access(key, value) {
  const db = await database()
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('state', value === undefined ? 'readonly' : 'readwrite')
      const store = transaction.objectStore('state')
      const request = value === undefined ? store.get(key) : store.put(value, key)
      transaction.oncomplete = () => resolve(request.result)
      transaction.onerror = transaction.onabort = () => reject(transaction.error)
    })
  } finally { db.close() }
}

async function updateBadge(message) {
  const state = await access('badge')
  if (!state || state.user !== message.user) return false
  // 較晚送達的舊推播不覆蓋較新的數字。
  if (Number.isInteger(message.unread) && message.at >= (state.at || 0)) {
    state.meetups = message.unread
    state.at = message.at
    await access('badge', state)
  }
  const total = (state.comments || 0) + (state.meetups || 0)
  if (total) await self.navigator.setAppBadge?.(total)
  else await self.navigator.clearAppBadge?.()
  return true
}

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

self.addEventListener('push', event => {
  event.waitUntil((async () => {
    let message = {}
    try { message = event.data.json() } catch { /* 仍須顯示通知，否則系統會停用推播 */ }
    // 裝置已換人時，不顯示前一位會員的內容。
    const mine = await updateBadge(message).catch(() => false)
    await self.registration.showNotification(mine && message.title ? message.title : 'EatGoMap', {
      body: mine ? message.body : '有新的通知，請開啟 EatGoMap 查看。', tag: message.tag || 'eatgomap',
      icon: '/eatgomap-icon-192.png', data: { url: mine ? message.url : '/' }
    })
    for (const client of await self.clients.matchAll({ type: 'window' })) client.postMessage({ type: 'eatgomap-push' })
  })())
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  const url = event.notification.data?.url || '/'
  event.waitUntil((async () => {
    // 部分系統點通知只會開到首頁，先記下目標，由頁面啟動後接手。
    await access('open', { url, at: Date.now() }).catch(() => {})
    const [client] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    if (!client) return self.clients.openWindow(url)
    await client.focus().catch(() => {})
    client.postMessage({ type: 'eatgomap-open' })
  })())
})
