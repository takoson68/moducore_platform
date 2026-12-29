import { ref, watch } from 'vue'
import { markCommentsRead } from '../api/activityApi.js'

// 僅回報目前留言區內真正出現的對方留言。換頁或切換會員時停止觀察。
export function useCommentReceipts({ list, comments, viewer, place, currentSession, onRead }) {
  const failed = ref(false)
  const retry = ref(0)
  watch([list, comments, viewer, place, retry], ([root, rows, userId, placeId], _, cleanup) => {
    failed.value = false
    if (!root || !userId || !placeId || !currentSession()) return
    const unread = new Set(rows.filter(row => row.user?.id && row.user.id !== userId &&
      row.read_at === null && Number.isSafeInteger(row.id) && row.id > 0).map(row => row.id))
    if (!unread.size) return
    const targets = [...root.querySelectorAll('[data-comment-id]')].filter(el => unread.has(Number(el.dataset.commentId)))
    let stopped = false
    const visible = new Set()
    function sendVisible() {
      if (stopped || !root.isConnected || document.hidden || document.querySelector('dialog[open]') ||
        place.value !== placeId || viewer.value !== userId || !currentSession()) return
      const ids = [...visible].filter(id => unread.has(id))
      for (let start = 0; start < ids.length; start += 100) {
        const batch = ids.slice(start, start + 100)
        batch.forEach(id => unread.delete(id))
        markCommentsRead(placeId, batch).then(onRead).catch(() => {
          if (!stopped && currentSession()) failed.value = true
        })
      }
    }
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const id = Number(entry.target.dataset.commentId)
        if (entry.isIntersecting && entry.intersectionRatio >= 0.1) visible.add(id)
        else visible.delete(id)
      }
      sendVisible()
    }, { threshold: [0, 0.1] })
    targets.forEach(el => observer.observe(el))
    document.addEventListener('visibilitychange', sendVisible)
    document.addEventListener('close', sendVisible, true)
    cleanup(() => {
      stopped = true
      observer.disconnect()
      document.removeEventListener('visibilitychange', sendVisible)
      document.removeEventListener('close', sendVisible, true)
    })
  }, { flush: 'post' })
  return { failed, retryRead: () => { retry.value++ } }
}
