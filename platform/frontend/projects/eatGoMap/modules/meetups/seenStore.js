import world from '@/world.js'

const LIMIT = 50
// 改期後視為新的提醒，因此連同開始時間一起記錄。
export const seenKey = (viewer, item) => `${viewer}:${item.id}:${item.start_at}`
export const addSeen = (keys, key) => keys.includes(key) ? keys : [...keys, key].slice(-LIMIT)

// 記住這台裝置已點開過的聚會，只用來收起地圖下方卡片，不影響聚會資料與未讀。
export function createMeetupSeenStore() {
  return world.createStore({
    name: 'eatGoMapMeetupSeenStore',
    storageKey: 'eatGoMap:meetup-seen',
    defaultValue: { keys: [] },
    actions: {
      mark(store, viewer, item) {
        if (viewer) store.set({ keys: addSeen(store.get().keys, seenKey(viewer, item)) })
      }
    }
  })
}
