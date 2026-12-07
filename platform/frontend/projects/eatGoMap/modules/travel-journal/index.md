# travel-journal 模組入口

本模組負責 eatGoMap 的共享旅遊日誌：以明確標示的假資料提供第一版建立、調整、檢視及足跡操作。模組不得直接依賴 `map-home` 內部檔案，亦不得將展示資料寫入真實 API、共用 Store 或 IndexedDB。

閱讀順序：`index.md` → `journalRepository.js`（資料介面，頁面與 Store 只經由此層取資料）→ `mockData.js` → `journalTime.js`（時間換算、篩選、排序、分組純函式）→ `journalRoute.js`（足跡連線順序：全程與各日起訖 `route_anchors`）→ `supplement.js`（補打卡：前後時間中間值、收藏搜尋、建立補打卡）→ `index.js`／`routes.js` → `store.js`（session Store，未設定 `storageKey`，不寫入瀏覽器儲存）→ `components/JourneyMap.vue`（Container 有 `eatGoMapMapCanvasStore` 時以其 `drawFootprint` 顯示 Google 地圖，否則退回 `components/FootprintMap.vue` SVG）→ `pages/index.vue`。單元測試：`platform/frontend/scripts/test-eatgomap-journal.mjs`。規劃與驗收依 [`../../docs/TRAVEL_JOURNAL_EXECUTION_PLAN.md`](../../docs/TRAVEL_JOURNAL_EXECUTION_PLAN.md)。
