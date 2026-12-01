import { routes } from './routes.js'
import { createCheckoutStore } from './store.js'

export default {
  name: 'checkout',
  setup: {
    stores: {
      // 提供 dineCoreCheckoutStore.loadCheckoutSuccessSummary 給訂單追蹤的 API 回退，操作沿用原 API。
      dineCoreCheckoutStore: () => Object.assign(createCheckoutStore(), {
        async loadCheckoutSuccessSummary(...args) {
          const service = await import('./service.js')
          return service.loadCheckoutSuccessSummary(...args)
        }
      })
    },
    routes
  }
}
