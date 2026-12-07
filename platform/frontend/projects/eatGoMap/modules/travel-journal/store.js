import world from '@/world.js'
import { journalRepository } from './journalRepository.js'

// 日誌 session Store：不設定持久化鍵，不寫入瀏覽器儲存，重新整理即回到展示資料。
// supplements：補打卡（展示資料，不寫入合作方 API）。
// editSession：離開日誌頁（例如到地圖新增收藏）時暫存的編輯狀態，回來後還原。
const initialState = () => ({ journals: journalRepository.listJournals(), draft: null, supplements: [], editSession: null })

export function createTravelJournalStore() {
  return world.createStore({
    name: 'eatGoMapTravelJournalStore',
    defaultValue: initialState(),
    actions: {
      saveJournal(store, journal) {
        const journals = store.get().journals.filter(item => item.id !== journal.id)
        store.set({ ...store.get(), journals: [...journals, journal], draft: null })
      },
      setDraft(store, draft) {
        store.set({ ...store.get(), draft })
      },
      addSupplement(store, checkIn) {
        store.set({ ...store.get(), supplements: [...store.get().supplements, checkIn] })
      },
      saveEditSession(store, session) {
        store.set({ ...store.get(), editSession: session })
      },
      takeEditSession(store) {
        const session = store.get().editSession
        store.set({ ...store.get(), editSession: null })
        return session
      },
      resetDemo(store) {
        store.set(initialState())
      }
    }
  })
}
