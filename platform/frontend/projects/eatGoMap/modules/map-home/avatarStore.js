import world from '@/world.js'
import { getPartnerToken } from './api/partnerApi.js'
import { avatarRequest } from './api/avatarApi.js'

// 圖片網址只存在於本次登入的記憶體。相同版本供所有頭像與評分共用。
export function createAvatarStore() {
  let owner = ''
  let generation = 0
  let reading = null
  const empty = () => ({ viewer: null, entries: {}, error: '' })
  function reset(store) {
    generation++
    reading = null
    owner = ''
    for (const item of Object.values(store.get().entries)) if (item.url) URL.revokeObjectURL(item.url)
    store.set(empty())
  }
  function apply(store, item, blob) {
    const state = store.get()
    const old = state.entries[item.user_id]
    if (old?.version > item.version) return
    const url = blob ? URL.createObjectURL(blob) : ''
    const entry = { url, version: item.version, present: Boolean(item.present) }
    store.set({ ...state, entries: { ...state.entries, [item.user_id]: entry } })
    if (old?.url) URL.revokeObjectURL(old.url)
  }
  return world.createStore({
    name: 'eatGoMapAvatarStore',
    defaultValue: empty(),
    actions: {
      resetSession(store) { reset(store) },
      async refresh(store) {
        const token = getPartnerToken()
        if (token !== owner) reset(store)
        if (!token) return
        if (reading) return reading
        owner = token
        const current = ++generation
        const valid = () => current === generation && token === getPartnerToken()
        reading = (async () => {
          try {
            const result = await avatarRequest(token)
            if (!valid()) return
            if (!Array.isArray(result.items) || !result.viewer) throw new Error('頭像清單格式錯誤。')
            store.set({ ...store.get(), viewer: result.viewer, error: '' })
            await Promise.all(result.items.map(async item => {
              const old = store.get().entries[item.user_id]
              if (old?.version === item.version && (old.url || !item.present)) return
              const blob = item.present ? await avatarRequest(token, '/image?id=' + item.user_id + '&v=' + item.version) : null
              if (valid()) apply(store, item, blob)
            }))
          } catch (error) {
            if (!valid()) return
            if ([401, 403, 409].includes(error.status)) reset(store)
            store.set({ ...store.get(), error: error.message })
          } finally {
            if (current === generation) reading = null
          }
        })()
        return reading
      },
      async save(store, id, version, blob) {
        const token = getPartnerToken()
        if (token !== owner || id !== store.get().viewer) throw new Error('會員已變更，請重新開啟。')
        const item = await avatarRequest(token, '/me?id=' + id + '&v=' + version, {
          method: blob ? 'PUT' : 'DELETE', body: blob
        })
        if (token !== getPartnerToken() || token !== owner) throw new Error('會員已變更，請重新開啟。')
        if (item.user_id !== id || item.version !== version + 1) throw new Error('請重新確認頭像。')
        apply(store, item, blob)
        if (typeof BroadcastChannel !== 'undefined') {
          const channel = new BroadcastChannel('eatGoMap:avatars')
          channel.postMessage('refresh')
          channel.close()
        }
      }
    }
  })
}
