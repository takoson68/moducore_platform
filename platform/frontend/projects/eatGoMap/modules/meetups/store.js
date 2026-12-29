import world from '@/world.js'
import * as api from './api/meetupsApi.js'

const DEVICE_KEY = 'eatGoMap:trusted-device'
const empty = () => ({
  status: 'idle', error: '', refreshing: false, viewer: null, items: [], loadedAt: 0, clockOffset: 0, detail: null, plan: null,
  history: { items: [], cursor: null, status: 'idle', error: '' }
})

function readDevice() {
  try { return window.localStorage.getItem(DEVICE_KEY) || '' } catch { return '' }
}
function writeDevice(value) {
  try {
    if (value) window.localStorage.setItem(DEVICE_KEY, value)
    else window.localStorage.removeItem(DEVICE_KEY)
  } catch { /* 無法保存時，下次登入重新輸入通行碼 */ }
}

// Store 只保存 Worker 回應的投影。裝置憑證僅用來免除重新輸入通行碼，權限由 Worker 判定。
export function createMeetupStore() {
  let generation = 0
  let revision = 0
  let pending = null
  const patch = (store, values) => store.set({ ...store.get(), ...values })

  // 換人後，前一位會員的回應一律丟棄。
  async function guarded(store, action) {
    const current = generation
    let result, failure
    try { result = await action() } catch (error) { failure = error }
    if (current !== generation) throw Object.assign(new Error('會員已變更，請重新開啟。'), { code: 'STALE_SESSION' })
    if (!failure) return result
    denied(store, failure)
    throw failure
  }

  function denied(store, error) {
    const status = error.code === 'PASSCODE_REQUIRED' ? 'passcode'
      : error.code === 'MEMBER_LOGIN_REQUIRED' || error.status === 401 ? 'reselect' : ''
    if (!status) return false
    store.set({ ...empty(), plan: store.get().plan, status, error: status === 'passcode' ? '' : error.message })
    return true
  }

  function accept(store, item) {
    revision++
    const state = store.get()
    const items = state.items.filter(row => row.id !== item.id)
    if (item.status === 'active') items.push(item)
    items.sort((a, b) => a.start_at - b.start_at || a.id - b.id)
    const moved = item.status !== 'active' && state.items.some(row => row.id === item.id)
    patch(store, {
      items, detail: state.detail?.id === item.id ? item : state.detail,
      // 剛轉入歷史時，下次開啟歷史重新讀取。
      history: moved ? empty().history : state.history
    })
    return item
  }

  async function write(store, send) {
    const actor_id = store.get().viewer
    const { item } = await guarded(store, () => send({ actor_id }))
    return accept(store, item)
  }

  async function fetchList(store) {
    try {
      return await api.listMeetups()
    } catch (error) {
      const device_token = error.code === 'PASSCODE_REQUIRED' ? readDevice() : ''
      if (!device_token) throw error
      try {
        await api.sendPasscode({ device_token })
      } catch (failure) {
        if (failure.code !== 'DEVICE_UNKNOWN') throw failure
        writeDevice('')
        throw error
      }
      return api.listMeetups()
    }
  }

  return world.createStore({
    name: 'eatGoMapMeetupStore',
    defaultValue: empty(),
    actions: {
      reset(store) {
        generation++
        pending = null
        store.set(empty())
      },
      async load(store) {
        if (pending) return pending
        const started = revision
        patch(store, { refreshing: true, status: store.get().status === 'ready' ? 'ready' : 'loading' })
        const job = (async () => {
          try {
            const result = await guarded(store, () => fetchList(store))
            if (!Array.isArray(result.items) || !result.viewer) throw new Error('聚會資料不完整，請稍後再試。')
            // 讀取期間有寫入時，舊清單不得覆蓋新結果。
            const stale = started !== revision
            const { detail, items } = store.get()
            patch(store, {
              status: 'ready', error: '', viewer: result.viewer, loadedAt: Date.now(), clockOffset: result.server_time - Date.now(),
              items: stale ? items : result.items,
              detail: stale ? detail : result.items.find(item => item.id === detail?.id) || detail
            })
            if (!stale && detail?.status === 'active' && !result.items.some(item => item.id === detail.id)) void store.refreshDetail(detail.id)
          } catch (error) {
            if (error.code === 'STALE_SESSION' || ['passcode', 'reselect'].includes(store.get().status)) return
            // 失敗保留上次資料，畫面標示尚未更新。
            patch(store, { status: store.get().loadedAt ? 'ready' : 'error', error: error.message || '暫時無法取得聚會。' })
          } finally {
            if (pending === job) {
              pending = null
              patch(store, { refreshing: false })
            }
          }
        })()
        pending = job
        return job
      },
      async verify(store, passcode) {
        const result = await guarded(store, () => api.sendPasscode({ passcode }))
        writeDevice(result.device_token)
        return store.load()
      },
      async loadHistory(store, more = false) {
        const { history } = store.get()
        if (history.status === 'loading' || (more && !history.cursor)) return
        patch(store, { history: { ...history, status: 'loading', error: '' } })
        try {
          const result = await guarded(store, () => api.listHistory(more ? history.cursor : null))
          const known = new Set(more ? history.items.map(item => item.id) : [])
          patch(store, { history: {
            items: [...(more ? history.items : []), ...result.items.filter(item => !known.has(item.id))],
            cursor: result.next_cursor, status: 'ready', error: ''
          } })
        } catch (error) {
          if (error.code === 'STALE_SESSION' || store.get().status !== 'ready') return
          patch(store, { history: { ...history, status: 'error', error: error.message } })
        }
      },
      async exportFile(store, id) { return guarded(store, () => api.exportMeetup(id)) },
      expireHistory(store) { patch(store, { history: empty().history }) },
      // 收藏卡按「約在這裡」時記下地點，由聚會面板接手。
      planAt(store, place) { patch(store, { plan: place }) },
      showDetail(store, item) { patch(store, { detail: item }) },
      // opened 表示使用者正在看詳情，成功後才將該場通知標為已讀。
      async refreshDetail(store, id, opened = false) {
        const started = revision
        const { item, server_time } = await guarded(store, () => api.getMeetup(id)).catch(error => {
          if (error.code === 'MEETUP_NOT_FOUND') throw error
          return {}
        })
        if (item && started === revision) accept(store, item)
        if (item && opened && world.hasStore('eatGoMapNotificationStore')) void world.store('eatGoMapNotificationStore').markRead(id, server_time)
        return item
      },
      async create(store, input) { return write(store, extra => api.createMeetup({ ...input, ...extra })) },
      async update(store, id, input) { return write(store, extra => api.updateMeetup(id, { ...input, ...extra })) },
      async respond(store, item, response) {
        return write(store, extra => api.respondMeetup(item.id, { request_id: crypto.randomUUID(), start_at: item.start_at, response, ...extra }))
      },
      async cancel(store, id) { return write(store, extra => api.cancelMeetup(id, { request_id: crypto.randomUUID(), ...extra })) }
    }
  })
}
