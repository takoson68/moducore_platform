import { createMapCanvasStore } from './store.js'

// Component Module：不輸出頁面與路由，只經 Container 提供地圖畫布能力。
export default {
  name: 'map-canvas',
  setup: {
    stores: {
      eatGoMapMapCanvasStore: createMapCanvasStore
    }
  }
}
