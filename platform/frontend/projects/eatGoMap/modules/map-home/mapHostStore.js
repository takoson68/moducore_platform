import world from '@/world.js'
import { createMapLayers } from './mapLayers.js'

// 地圖頁提供給其他模組的協調能力：面板互斥、標記圖層、選點及登入切換狀態。
// 只描述地圖目前的情形，不知道使用端是哪個模組。
export function createMapHostStore() {
  const layers = createMapLayers()
  let handlers = {}
  let onPick = null
  const idle = { overlay: '', placeOpen: false, panelOpen: false, bottomInset: 0, switching: false, mapReady: false, picking: false, activePlace: null }
  return world.createStore({
    name: 'eatGoMapMapHostStore',
    defaultValue: { ...idle, connected: false, sessionVersion: 0 },
    actions: {
      connect(store, next) {
        handlers = next
        store.set({ ...store.get(), connected: true })
      },
      disconnect(store) {
        handlers = {}
        onPick = null
        layers.detach()
        store.set({ ...store.get(), ...idle, connected: false })
      },
      attachMap(store, map) {
        layers.attach(map)
        store.set({ ...store.get(), mapReady: true })
      },
      setOccupied(store, placeOpen, panelOpen) { store.set({ ...store.get(), placeOpen, panelOpen }) },
      setActivePlace(store, activePlace) { store.set({ ...store.get(), activePlace }) },
      beginSession(store) {
        onPick = null
        store.set({ ...store.get(), switching: true, overlay: '', picking: false })
      },
      endSession(store) {
        const state = store.get()
        store.set({ ...state, switching: false, sessionVersion: state.sessionVersion + 1 })
      },
      // 開啟模組面板前先收起地圖自己的清單與地點卡。
      openOverlay(store, name) {
        handlers.closePanels?.()
        store.set({ ...store.get(), overlay: name })
      },
      closeOverlay(store, name) {
        if (store.get().overlay !== name) return
        onPick = null
        store.set({ ...store.get(), overlay: '', picking: false })
      },
      // 底部卡片占用的高度，地圖快捷按鈕依此上移。
      setBottomInset(store, pixels) { store.set({ ...store.get(), bottomInset: pixels }) },
      reselectMember() { handlers.reselectMember?.() },
      // 全部收藏的共同格式，不受地圖範圍與分類篩選影響。
      places(store) { return store.state.connected ? handlers.listPlaces() : [] },
      // 確保全部收藏已載入，回傳是否完整。
      async loadPlaces() { return handlers.loadPlaces ? handlers.loadPlaces() : false },
      openPlace(store, id) { handlers.openPlace?.(id) },
      // points：[{ id, position, title, key, content() }]，key 變動時才重畫。
      setMarkers(store, name, points, onSelect) { layers.set(name, points, onSelect) },
      focus(store, position, bottom) {
        handlers.holdPosition?.()
        layers.focus(position, bottom)
      },
      // 選點期間，地標、收藏標記、搜尋結果與長按都改為回傳地點。
      startPicking(store, callback) {
        onPick = callback
        store.set({ ...store.get(), picking: true })
      },
      stopPicking(store) {
        onPick = null
        store.set({ ...store.get(), picking: false })
      },
      offerPlace(store, place) { onPick?.(place) }
    }
  })
}
