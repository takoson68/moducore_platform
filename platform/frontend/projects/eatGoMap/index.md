# eatGoMap 食旅共享地圖與日誌

---

## 0. 本專案的角色

本目錄為 `eatGoMap` 的前端 Project 實例入口，包含目前可執行的地圖／共同收藏 Module、專案背景、需求與前後端合作邊界。

本目錄只負責：

- 導引本專案的閱讀順序。
- 保存本專案的規劃資料與來源。
- 記錄目前實作、已驗證能力與後續功能的 Project 邊界。

本目錄不負責：

- 定義或修改平台 World、Engineering 或 API 規則。
- 定義合作方後端的內部實作或資料庫。
- 以規劃文件取代實際設定、原始碼與驗證結果來判斷目前實作狀態。
- 修改平台共用 Runtime；若 Project 需求涉及共享能力，須回到平台索引重新裁決。

## 1. 專案目的

- 解決兩位專案成員共同收藏美食與旅遊地點、記錄打卡及整理旅程足跡的需求。
- 以手機優先的地圖介面串起地點探索、收藏、打卡與日誌整理流程。
- 建立可逐步串接合作方後端 API、地圖服務與照片儲存服務的前端 Project 邊界。

## 2. 閱讀順序

1. `index.md`
2. `PROJECT_CONTEXT.md`
3. `project.config.js`
4. `docs/index.md`
5. `docs/sources/HACKMD_INITIAL_REQUIREMENTS_2026-11-04.md`
6. `docs/PROJECT_BRIEF.md`
7. `docs/SOURCE_REGISTRY.md`
8. `decisions/`
9. `modules/index.md` 與 `modules/map-home/api/index.md`

## 3. 專案結構

- `index.md`：本專案唯一文件入口。
- `PROJECT_CONTEXT.md`：專案背景、目標、範圍、限制與假設。
- `project.config.js`：Project 最低身分與規劃狀態宣告。
- `projectDataExport.js`：將 IndexedDB 新舊收藏欄位正規化為合作方 Place 欄位及 `map_details` 的精簡上傳格式。
- `docs/`：需求整理、來源登錄與原始草稿備份。
- `decisions/`：已知專案邊界與後續取捨紀錄。
- `layout/`：Project 視覺殼層。
- `modules/`：目前註冊元件模組 `map-canvas`（Google 地圖能力），以及業務模組 `map-home`、`ranking`（排行頁）與 `travel-journal`（旅遊日誌展示版）。
- `styles/`：Project 樣式入口。

## 4. 入口與啟動點

- 專案選擇方式：`VITE_PROJECT=eatGoMap`。
- 主要設定來源：`project.config.js`。
- 目前入口：`/`，由 `map-home` 模組提供地圖首頁視覺原型。
- 啟動方式：`VITE_PROJECT=eatGoMap`。
- 首頁已接入 Google Maps JavaScript API、Places 搜尋與瀏覽器定位；登入與共同收藏直接使用合作方 Eat Travel Map API v1。

## 5. 模組與頁面範圍

- 已完成核心能力：Tako／Julie 登入、地圖探索、Google 地點搜尋、共同收藏、個人文字 Check-in CRUD 與 Place 留言串。
- 目前主要頁面：地圖（`/`）、收藏（`/favorites`）、排行（`/ranking`，評分榜）與旅遊日誌（`/journal`）。日誌由獨立模組 `travel-journal` 以標示「展示資料」的假資料提供，只在當前頁面有效，尚未串接後端；進度見 [`docs/TRAVEL_JOURNAL_EXECUTION_PLAN.md`](./docs/TRAVEL_JOURNAL_EXECUTION_PLAN.md)。
- 後續能力：美食日誌、旅遊日誌、旅程與足跡。
- `map-home`：提供地圖首頁視覺原型、合成 Marker、美食／景點循環分類篩選（預設全部）、距離切換與地點卡片互動。
- 共同收藏、Check-in 與 Place 留言以合作方 API 為事實來源。IndexedDB 以後端 `id` 保存 Place 主紀錄，Google 名稱、地址、電話與座標補入 `google_details`；Check-in 與留言不另存本機假資料。現行資料流見 [`D009_partner_place_api.md`](./decisions/D009_partner_place_api.md)。

## 6. 專案限制

- 初期使用者為兩位已知成員，身分驗證不是第一階段阻塞項目。
- 後端由合作開發者維護並部署在獨立伺服器，前端只透過 API 交換資料。
- Google Maps Key 的最終網站來源限制仍待確認；合作方 API 認證及 CORS 已實測，環境分流仍需在部署前確認。
- 本階段已接入 Google Maps、Places 搜尋、合作方登入、Place CRUD、Check-in CRUD 及 Place 留言；地點主圖與打卡照片已使用 private Cloudflare R2，Staging v0.1.80 通過實機驗收。日誌另案追蹤。

## 7. 文件 Registry

- `PROJECT_CONTEXT.md`
- `project.config.js`
- `projectDataExport.js`
- `docs/index.md`
- `docs/sources/HACKMD_INITIAL_REQUIREMENTS_2026-11-04.md`
- `docs/PROJECT_BRIEF.md`
- `docs/MAP_HOME_PROTOTYPE.md`
- `docs/TRAVEL_JOURNAL_EXECUTION_PLAN.md`
- [會員自訂頭像執行書與 A5 驗收結果](./docs/AVATAR_UPLOAD_EXECUTION_PLAN.md)（Staging v0.1.83 已結案）
- [照片契約](./docs/PHOTO_UPLOAD_FLOW.md)
- [照片上傳執行書](./docs/PHOTO_UPLOAD_EXECUTION_PLAN.md)
- `docs/APP_ICON_DESIGN_PROMPT.md`
- `docs/assets/EatGoMap 共享旅遊日誌流程.png`
- `docs/SOURCE_REGISTRY.md`
- `docs/assets/大阪食旅共享地圖與日誌.png`
- `decisions/D001_external_backend_boundary.md`
- `decisions/D002_identity_scope.md`
- `decisions/D003_shared_contract_repository.md`
- `decisions/D009_partner_place_api.md`
- `decisions/D010_map_canvas_component_module.md`
- `decisions/D011_meetup_place_snapshot.md`
- [聚會需求與執行里程碑](./docs/MEETUP_REQUIREMENTS.md)
- `layout/index.md`
- `layout/index.js`
- `layout/LayoutRoot.vue`
- `layout/BottomNav.vue`
- `modules/index.md`
- `modules/index.js`
- `modules/map-home/index.js`
- `modules/map-home/routes.js`
- `modules/map-home/pages/index.vue`
- `modules/map-canvas/index.md`
- `modules/map-canvas/index.js`
- `modules/map-canvas/store.js`
- `modules/map-canvas/googleMaps.js`
- `modules/map-canvas/footprint.js`
- `modules/travel-journal/components/JourneyMap.vue`
- `modules/ranking/index.md`
- `modules/ranking/index.js`
- `modules/ranking/routes.js`
- `modules/ranking/pages/index.vue`
- `modules/ranking/regionRanking.js`
- `modules/ranking/voteRanking.js`
- `modules/travel-journal/index.md`
- `modules/travel-journal/index.js`
- `modules/travel-journal/routes.js`
- `modules/travel-journal/journalRepository.js`
- `modules/travel-journal/pages/index.vue`
- `styles/index.md`
- `styles/sass/main.sass`

## 8. 裁決聲明

- 本檔為 `eatGoMap` Project 的唯一文件入口。
- 本檔只管理本 Project 的閱讀順序、規劃範圍與文件註冊。
- 本 Project 的正式治理與工程行為仍以 `_VibeCore/` 合法導讀鏈為準。
- 若本檔與上層規則衝突，以上層規則為準。
