import world from '@/world.js'
import { loadGoogleMaps } from './googleMaps.js'
import { createFootprint } from './footprint.js'

// 地圖畫布能力：eatGoMap 各模組共用的 Google 地圖載入與足跡繪製。
// 經 Container 註冊；使用端須先以 world.hasStore('eatGoMapMapCanvasStore') 確認存在，缺席時自行退回。
// state 只記錄載入狀態；地圖類別與繪製控制器以回傳值提供，不放入 state。
let librariesPromise = null

async function loadLibraries() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim()
  if (!apiKey) {
    const error = new Error('請在 platform/frontend/.env.local 設定 Google Maps API Key，才能載入真實地圖。')
    error.code = 'missing-key'
    throw error
  }
  const maps = await loadGoogleMaps(apiKey)
  const [core, mapsLibrary, markerLibrary] = await Promise.all([
    maps.importLibrary('core'),
    maps.importLibrary('maps'),
    maps.importLibrary('marker')
  ])
  return {
    maps,
    mapId: import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID',
    LatLngBounds: core.LatLngBounds,
    Map: mapsLibrary.Map,
    Polyline: mapsLibrary.Polyline,
    InfoWindow: mapsLibrary.InfoWindow,
    AdvancedMarkerElement: markerLibrary.AdvancedMarkerElement
  }
}

export function createMapCanvasStore() {
  return world.createStore({
    name: 'eatGoMapMapCanvasStore',
    defaultValue: { status: 'idle', message: '' },
    actions: {
      // 回傳 { maps, mapId, Map, Polyline, InfoWindow, AdvancedMarkerElement, LatLngBounds }；
      // 需要其他 Google 程式庫（如 places）時，使用端以 maps.importLibrary 自行載入。
      async load(store) {
        if (store.get().status !== 'ready') store.set({ status: 'loading', message: '' })
        try {
          librariesPromise ||= loadLibraries()
          const libs = await librariesPromise
          store.set({ status: 'ready', message: '' })
          return libs
        } catch (error) {
          librariesPromise = null
          store.set({ status: error?.code === 'missing-key' ? 'unavailable' : 'error', message: error?.message || 'Google 地圖載入失敗。' })
          throw error
        }
      },
      // 在指定元素建立足跡地圖，回傳 { update({ points, focusId, refit, fit }), destroy() }。
      // options：{ center, gestureHandling, onSelect(id) }，onSelect 在點選標記時回報該點 id。
      async drawFootprint(store, element, options = {}) {
        const libs = await store.load()
        return createFootprint(libs, element, options)
      }
    }
  })
}
