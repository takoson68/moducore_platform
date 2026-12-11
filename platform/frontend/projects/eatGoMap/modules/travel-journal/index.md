# travel-journal 模組入口

本模組負責 eatGoMap 的共享旅遊日誌：Trips 列表、單筆、候選、建立、完整更新與 soft delete 已串接合作方 API；補打卡的地點搜尋仍保留展示流程。模組不得直接依賴 `map-home` 內部檔案，合作方請求統一經 Container 的 `eatGoMapMemberStore.requestPartner` 能力進入，不自行讀寫 token。

閱讀順序：`index.md` → `tripsApi.js`（Trips API adapter）→ `store.js`（遠端列表與 session 編輯狀態）→ `journalRepository.js`／`mockData.js`（僅供尚未移除的展示 fallback）→ `journalTime.js` → `journalRoute.js` → `supplement.js`（補打卡使用完整收藏，不得使用附近收藏 `items`）→ `index.js`／`routes.js` → `components/JourneyMap.vue` → `pages/index.vue`。單元測試：`platform/frontend/scripts/test-eatgomap-journal.mjs`。規劃與驗收依 [`../../docs/TRAVEL_JOURNAL_EXECUTION_PLAN.md`](../../docs/TRAVEL_JOURNAL_EXECUTION_PLAN.md)。
