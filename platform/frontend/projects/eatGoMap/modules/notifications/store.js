import world from '@/world.js'
import * as device from './device.js'

const MEMBER_STORE = 'eatGoMapMemberStore'
const empty = () => ({
  viewer: null, unread: null, comments: null, items: [], cursor: null, onlyUnread: false, status: 'idle', error: '',
  // loading、unavailable、unsupported、install、denied、off、on
  push: { phase: 'loading', busy: '', message: '', publicKey: '' }
})

// 事件 category 由各業務模組以 setOpener 登記開啟方式，本模組不知道聚會畫面。
export function createNotificationStore() {
  const openers = new Map()
  let generation = 0
  let listVersion = 0
  let countedAt = 0
  const patch = (store, values) => store.set({ ...store.get(), ...values })
  const patchPush = (store, values) => patch(store, { push: { ...store.get().push, ...values } })

  async function request(path, method = 'GET', body) {
    if (!world.hasStore(MEMBER_STORE)) throw new Error('會員功能未啟用。')
    const started = generation
    const result = await world.store(MEMBER_STORE).requestWorker('/api/eatgomap' + path, {
      method, cache: 'no-store', signal: AbortSignal.timeout(20000), ...(body ? { body: JSON.stringify(body) } : {})
    })
    if (started !== generation) throw Object.assign(new Error('會員已變更。'), { code: 'STALE_SESSION' })
    return result
  }
  const stale = error => error.code === 'STALE_SESSION'

  function setUnread(store, unread, at) {
    // 較早發出的查詢較晚回來時，不覆蓋較新的數字。
    if (at < countedAt) return
    countedAt = at
    patch(store, { unread })
    void device.saveBadge(store.get().viewer, { meetups: unread, at })
  }

  async function follow(url) {
    const target = new URL(url, window.location.origin)
    for (const [category, open] of openers) {
      const id = Number(target.searchParams.get(category))
      if (Number.isSafeInteger(id) && id > 0) return open(id)
    }
    if (target.search && target.origin === window.location.origin) window.location.assign(target.pathname + target.search)
  }
  async function resume() {
    const url = await device.takeOpenTarget()
    if (url) await follow(url)
  }

  const store = world.createStore({
    name: 'eatGoMapNotificationStore',
    defaultValue: empty(),
    actions: {
      // 換人或登出時清除前一位會員的數字與內容。
      reset(store) {
        generation++
        countedAt = 0
        store.set(empty())
        void device.clearBadge()
      },
      // 使用端確認會員已通過驗證後呼叫。
      async activate(store, viewer) {
        const first = store.get().viewer !== viewer
        if (first) patch(store, { viewer })
        const { comments } = store.get()
        if (first && comments !== null) void device.saveBadge(viewer, { comments })
        await store.load()
        if (first) await store.loadPush()
      },
      setCount(store, name, total) {
        if (name !== 'comments' || !Number.isInteger(total)) return
        patch(store, { comments: total })
        if (store.get().viewer) void device.saveBadge(store.get().viewer, { comments: total })
      },
      async load(store, more = false) {
        const { viewer, cursor, onlyUnread } = store.get()
        if (!viewer || (more && !cursor)) return
        const version = ++listVersion
        patch(store, { status: store.get().items.length ? store.get().status : 'loading', error: '' })
        try {
          const query = new URLSearchParams({ ...(onlyUnread ? { unread: '1' } : {}), ...(more ? { cursor } : {}) })
          const result = await request('/notifications?' + query)
          setUnread(store, result.unread, result.server_time)
          if (version !== listVersion) return
          const current = store.get()
          const known = new Set(more ? current.items.map(item => item.id) : [])
          // 重新整理只換第一頁，已載入的較舊項目與位置保留。
          const last = result.items.at(-1)?.id ?? 0
          const older = more || !result.next_cursor ? [] : current.items.filter(item => item.id < last && !(onlyUnread && item.read))
          patch(store, {
            items: [...(more ? current.items : []), ...result.items.filter(item => !known.has(item.id)), ...older],
            cursor: older.length ? current.cursor : result.next_cursor, status: 'ready'
          })
        } catch (error) {
          if (stale(error) || version !== listVersion) return
          patch(store, { status: 'error', error: error.message })
        }
      },
      filter(store, onlyUnread) {
        patch(store, { onlyUnread, items: [], cursor: null })
        return store.load()
      },
      async markRead(store, subject_id, before) {
        if (!store.get().viewer) return
        try {
          const result = await request('/notifications/read', 'POST', { subject_id, before })
          patch(store, { items: store.get().items.map(item => item.subject_id === subject_id && item.created_at <= before ? { ...item, read: true } : item) })
          setUnread(store, result.unread, result.server_time)
        } catch { /* 保留未讀，下次開啟再標記 */ }
      },
      setOpener(store, category, open) {
        if (!open) {
          openers.delete(category)
          return
        }
        openers.set(category, open)
        void resume()
      },
      open(store, item) { openers.get(item.category)?.(item.subject_id) },

      async loadPush(store) {
        const support = device.pushSupport()
        if (support !== 'ready') return patchPush(store, { phase: support })
        try {
          const status = await request('/push')
          if (!status.available) return patchPush(store, { phase: 'unavailable' })
          const subscription = await device.currentSubscription(status.public_key)
          // 登入紀錄更新後重新綁定。換人時由新會員接手這台裝置。
          if (subscription) await request('/push', 'POST', subscription)
          patchPush(store, { phase: subscription ? 'on' : 'off', publicKey: status.public_key, message: '' })
        } catch (error) {
          if (!stale(error)) patchPush(store, { phase: 'error', message: error.message })
        }
      },
      async changePush(store, action) {
        const { push } = store.get()
        if (push.busy) return
        patchPush(store, { busy: action, message: '' })
        try {
          if (action === 'enable') {
            await request('/push', 'POST', await device.subscribe(push.publicKey))
            patchPush(store, { phase: 'on', message: '已開啟，可發送測試通知確認。' })
          } else if (action === 'disable') {
            await request('/push', 'DELETE')
            await device.unsubscribe()
            patchPush(store, { phase: 'off', message: '這台裝置已停用推播。' })
          } else {
            await request('/push/test', 'POST', {})
            patchPush(store, { message: '測試通知已送出。若沒有出現，請檢查系統通知與專注模式。' })
          }
        } catch (error) {
          if (stale(error)) return
          if (error.code === 'NOT_GRANTED') patchPush(store, { phase: device.pushSupport() === 'denied' ? 'denied' : 'off', message: error.message })
          else patchPush(store, { ...(error.code === 'PUSH_NOT_ENABLED' ? { phase: 'off' } : {}), message: error.message || '暫時無法設定，請稍後再試。' })
        } finally {
          patchPush(store, { busy: '' })
        }
      }
    }
  })

  navigator.serviceWorker?.addEventListener('message', event => {
    if (event.data?.type === 'eatgomap-push') void store.load()
    if (event.data?.type === 'eatgomap-open') void resume()
  })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void resume() })
  return store
}
