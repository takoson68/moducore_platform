import { onMounted, onUnmounted, watch } from 'vue'
import world from '@/world.js'

// 各頁共用同步時機，不在每一顆評分圖示各自發出請求。
export function useAvatars() {
  const store = world.hasStore('eatGoMapAvatarStore') ? world.store('eatGoMapAvatarStore') : null
  if (!store) return null
  const member = world.store('eatGoMapMemberStore')
  const refresh = () => { if (!document.hidden) void store.refresh() }
  let channel
  watch(() => member.state.memberId, id => {
    store.resetSession()
    if (id) refresh()
  }, { flush: 'sync' })
  onMounted(() => {
    refresh()
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('storage', refresh)
    window.addEventListener('online', refresh)
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('eatGoMap:avatars')
      channel.onmessage = refresh
    }
  })
  onUnmounted(() => {
    document.removeEventListener('visibilitychange', refresh)
    window.removeEventListener('storage', refresh)
    window.removeEventListener('online', refresh)
    channel?.close()
  })
  return store
}
