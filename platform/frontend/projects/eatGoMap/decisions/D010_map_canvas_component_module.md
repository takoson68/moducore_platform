# 地圖能力抽為 map-canvas 元件模組

狀態：accepted（2026-12-07，使用者確認）

## 決策

- Google 地圖的載入與足跡繪製是 eatGoMap 多個模組共用的**能力**，不屬於任何業務模組或頁面。依 World 01 Component Module 定義，抽為獨立模組 `modules/map-canvas/`：不輸出頁面與路由，只經 `setup.stores` 向 Container 註冊 `eatGoMapMapCanvasStore`。
- 對外能力：`load()` 集中 SDK 載入（API Key、`mapId`、語言與地區設定、單一載入 Promise），回傳地圖類別；`drawFootprint(element, options)` 建立足跡地圖並回傳 `{ update, destroy }`。原 `map-home/googleMaps.js` 搬入本模組。
- `map-home` 與 `travel-journal` 都是能力的使用端：先以 `world.hasStore('eatGoMapMapCanvasStore')` 確認存在，再以 `world.store(...)` 取得；不得 import `map-canvas` 內部檔案（INV-03）。能力缺席時各自退回：`map-home` 顯示「地圖能力模組未啟用」，`travel-journal` 退回 SVG 示意圖（INV-04）。

## 取代的做法與原因

- 曾短暫由 `map-home` 註冊 `eatGoMapMapsStore` 提供載入器。缺點：能力掛在業務模組上，日誌能否顯示真實地圖取決於地圖首頁是否存在，且繪製邏輯分散在各頁面。使用者指出這會讓人誤以為功能來自頁面，缺乏前瞻性。
- 不放在 Project 共用資料夾：World 06 沒有定義該位置，而且跨模組直接 import 能力違反 INV-03。也不放在 `layout/`：Layout World §5 規定 Layout 只負責視覺，不是能力層。
- 平台目前只允許模組註冊 Store、路由與 UI 插槽，沒有跨模組共用 Vue 元件的管道；因此共用的是能力本身，各模組的 Vue 容器（如 `travel-journal/components/JourneyMap.vue`）只負責放置畫面與退回。

## 範圍外與後續

- `map-home` 的收藏標記、搜尋與 POI 點擊仍在其頁面內，只改為經本能力載入 SDK；是否把收藏標記也改用共用繪製，另行評估。
- 新能力若會被多個模組使用，先建 Component Module，再由業務模組取用。

## 驗證

- `npm run test:eatgomap-journal` 15/15：含「eatGoMap 模組之間不互相 import、Google Maps 設定只在 map-canvas」與「map-canvas 不輸出路由或頁面」。eatGoMap Build、`git diff --check` 通過。
- 完整版本：地圖首頁載入 Google 地圖與 21 個標記（含 18 個收藏），收藏徽章為 18；日誌 12/06 以真實地圖顯示 8 點；切回地圖正常重建；Console 無 error。
- 拔除 `map-home`（只註冊 `map-canvas` 與 `travel-journal`）：導覽只剩「日誌」，日誌仍顯示真實 Google 地圖（12/05 共 10 點）。
- 拔除 `map-canvas`：日誌退回 SVG（18 標記），未載入 Google SDK。`map-home` 的「地圖能力模組未啟用」分支須登入後才會執行；因登入會在合作方 Production 建立 token，未做執行期驗證，僅經程式檢視確認。
