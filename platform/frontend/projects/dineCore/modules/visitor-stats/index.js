import { routes } from './routes.js'
import { createVisitorStatsStore } from './store.js'

export default {
  name: 'visitor-stats',
  setup: {
    stores: {
      // 提供 dineCoreVisitorStatsStore.recordVisitorEntry 給入口頁記錄訪客，操作沿用原 API。
      dineCoreVisitorStatsStore: () => Object.assign(createVisitorStatsStore(), {
        async recordVisitorEntry(...args) {
          const service = await import('./service.js')
          return service.recordVisitorEntry(...args)
        }
      })
    },
    routes
  }
}
