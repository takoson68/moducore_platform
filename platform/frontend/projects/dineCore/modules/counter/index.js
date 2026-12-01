import { routes } from './routes.js'
import { createCounterStore } from './store.js'

export default {
  name: 'counter',
  setup: {
    stores: {
      // 提供 dineCoreCounterStore.updateCounterPaymentStatus 給櫃台地圖更新付款，操作沿用原 API。
      dineCoreCounterStore: () => Object.assign(createCounterStore(), {
        async updateCounterPaymentStatus(...args) {
          const service = await import('./service.js')
          return service.updateCounterPaymentStatus(...args)
        }
      })
    },
    routes
  }
}
