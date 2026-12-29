# eatGoMap 文件索引

本目錄保存 `eatGoMap` 的需求探索、介面草稿、來源資料與後續規格整理；不承載平台共用規則。

## 閱讀順序

1. [`sources/HACKMD_INITIAL_REQUIREMENTS_2026-11-04.md`](./sources/HACKMD_INITIAL_REQUIREMENTS_2026-11-04.md)：2026 年 11 月 4 日擷取的 HackMD Markdown 原文快照。
2. [`PROJECT_BRIEF.md`](./PROJECT_BRIEF.md)：目前已知產品需求、畫面架構、資料概念、API 邊界與開發順序。
3. [`MAP_HOME_PROTOTYPE.md`](./MAP_HOME_PROTOTYPE.md)：目前可瀏覽首頁的完成範圍、未完成功能與驗證結果。
4. [`PARTNER_API_TEST_MAP.md`](./PARTNER_API_TEST_MAP.md)：合作方 API 網址、逐端點測試流程、實測結果與待確認事項；串接測試期間持續更新。
5. [`TRAVEL_JOURNAL_EXECUTION_PLAN.md`](./TRAVEL_JOURNAL_EXECUTION_PLAN.md)：共享旅遊日誌（`travel-journal` 模組）的假資料實作、試用迭代與後端 JSON 契約討論執行書，含各里程碑結案紀錄；流程示意圖為 [`assets/EatGoMap 共享旅遊日誌流程.png`](./assets/EatGoMap%20%E5%85%B1%E4%BA%AB%E6%97%85%E9%81%8A%E6%97%A5%E8%AA%8C%E6%B5%81%E7%A8%8B.png)。
6. [`COLLECTION_SNAPSHOT_AND_ACTIVE_WAKEUP.md`](./COLLECTION_SNAPSHOT_AND_ACTIVE_WAKEUP.md)：瀏覽器本機收藏快照先顯示、登入後同步及只在分頁前景使用期間補喚醒的需求紀錄；尚非執行書或已確認 API 契約。
   - [聚會需求與執行里程碑](./MEETUP_REQUIREMENTS.md)涵蓋已確認規則、進度與完成度。地點保存例外見 [D011](../decisions/D011_meetup_place_snapshot.md)。第一階段已結案（Staging v0.1.93）。
7. [`REVISIT_COOLDOWN_PROPOSAL.md`](./REVISIT_COOLDOWN_PROPOSAL.md)：打卡「二訪冷卻區間」與自建 eatGoMap 擴充 API（Worker＋D1）的設計提案；2026-12-08 使用者決定暫緩，非契約或現況。
8. [`RANKING_VOTING_PROPOSAL.md`](./RANKING_VOTING_PROPOSAL.md)：排行榜、票選規則、地圖快捷入口及視覺稿；目前只記錄概念，使用者明確要求不要實作。
   - [`SHARED_DATA_EXECUTION_PLAN.md`](./SHARED_DATA_EXECUTION_PLAN.md)：待吃名單、票選等兩人共用資料放到我們的 Worker＋D1 的執行書與里程碑；2026-12-09 建立，規劃中、M0 待使用者確認後才開工。
   - [`WEB_COLLECTION_EXECUTION_PLAN.md`](./WEB_COLLECTION_EXECUTION_PLAN.md)：收藏頁第三分頁「網路收集」的網址預覽、動態 Tag、獨立三段意願與里程碑；M1／M2 本機完成，轉換入口屬後續階段。
   - [網路收集轉為地圖收藏](./WEB_COLLECTION_TO_PLACE_REQUIREMENTS.md)記錄找店、加入收藏與來源文章的規則和里程碑。M1 至 M3 本機完成，待部署與實機驗收。
9. [`APP_ICON_DESIGN_PROMPT.md`](./APP_ICON_DESIGN_PROMPT.md)：iOS 主畫面與瀏覽器 favicon 的中心思想、尺寸規格、AI 候選設計 Prompt 與評選標準。
10. [`../modules/index.md`](../modules/index.md)：目前模組入口與 Google Maps 整合範圍。
11. [`../decisions/D009_partner_place_api.md`](../decisions/D009_partner_place_api.md)：目前合作方 Place API、IndexedDB 主紀錄與 Google details 邊界；[`../decisions/D010_map_canvas_component_module.md`](../decisions/D010_map_canvas_component_module.md)：地圖能力抽為 `map-canvas` 元件模組。
12. [`../decisions/D006_favorites_api_and_store.md`](../decisions/D006_favorites_api_and_store.md)：暫用 Worker 收藏階段的歷史決策。
13. [`../decisions/D007_favorite_map_markers.md`](../decisions/D007_favorite_map_markers.md)、[`../decisions/D008_place_id_indexeddb_cache.md`](../decisions/D008_place_id_indexeddb_cache.md)：暫用 Worker／D1 與舊 IndexedDB 格式的歷史決策。
14. [`../decisions/D005_favorite_place_details_on_save.md`](../decisions/D005_favorite_place_details_on_save.md)：已被後續決策取代的歷史決策；D004 為更早的方案紀錄。
15. [`SOURCE_REGISTRY.md`](./SOURCE_REGISTRY.md)：外部需求文件、原始草稿圖與本地備份位置。
16. [`assets/大阪食旅共享地圖與日誌.png`](./assets/大阪食旅共享地圖與日誌.png)：手機介面草稿原圖備份。

## 會員頭像

- [自訂頭像執行書](./AVATAR_UPLOAD_EXECUTION_PLAN.md)涵蓋上傳、裁切、跨頁顯示、頭像評分與恢復預設。2026-12-23 使用者確認 Staging v0.1.83 上傳及評分圖示實機正常，A5 已結案。

## 照片上傳

- [照片契約](./PHOTO_UPLOAD_FLOW.md)整理 Julie 提供的 R2 CORS、雙版本產圖、七支 API、權限與清理規則。
- [照片上傳執行書](./PHOTO_UPLOAD_EXECUTION_PLAN.md)記錄 P0～P6 的範圍、驗收證據與限制。2026-12-22 使用者確認 Staging v0.1.80 實機測試正常，第一版已結案。

## 文件狀態

- 本目錄同時保存需求規劃、現行串接決策與已完成的 API／瀏覽器驗證紀錄；各文件須依其狀態判讀，不得把歷史方案當成目前實作。
- Staging 目標為 `eatgomap-staging`，網址為 `https://eatgomap-staging.takoson68.workers.dev`；目前前端收藏直接呼叫合作方 Production API，平台 Worker 舊收藏 route 只供舊部署相容。Google Maps Key 從 GitHub `staging` Environment Secret 注入，最終網域的 API／來源限制待網域確定後設定。
- 未標示為正式 API 契約、資料庫 Schema 或已完成實作者，均不得視為現況證明。
- 專案方向、限制與假設的主文件仍為 [`PROJECT_CONTEXT.md`](../PROJECT_CONTEXT.md)。
