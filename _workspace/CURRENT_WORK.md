---
status: active
updated: 2026-12-23
authority: work-state
---

# 當前工作

## eatGoMap 會員自訂頭像第一版（A5 已結案）

- 2026-12-23 使用者確認 Staging v0.1.83 上傳頭像及評分圖示實機正常。[執行書第 8 節](../platform/frontend/projects/eatGoMap/docs/AVATAR_UPLOAD_EXECUTION_PLAN.md)已分列實機回報、本機整合測試及發布驗證。
- `dep_eatgomap_v0.1.83`（f69c9ee），D1 Migration 0014，[部署流程](https://github.com/takoson68/moducore_platform/actions/runs/51290419158)成功。前端 52 項、Worker 126 項通過。已移出未完成清單。網路收集身分驗證維持觀察。

## eatGoMap 照片上傳第一版（P6 已結案）

- 2026-12-22 使用者確認 Staging v0.1.80 照片上傳實機測試正常。主圖管理、打卡多張上傳、瀏覽、刪除與跨分頁身分修正已交付。[執行書](../platform/frontend/projects/eatGoMap/docs/PHOTO_UPLOAD_EXECUTION_PLAN.md)已記錄驗收證據與限制。
- `dep_eatgomap_v0.1.80`（1bed21f），[部署流程](https://github.com/takoson68/moducore_platform/actions/runs/51021297526)通過。已移出未完成清單。此次僅更新文件，未重新部署。

## 2026-12-08｜eatGoMap 評分榜單雙列底色（Staging v0.1.41）

Commit `af09700c815f10eb2860607f9d280354c618e6e4`、Tag `dep_eatgomap_v0.1.41`、Actions Run `48025722590`（plan、Deploy eatgomap-staging success），Cloudflare Version `fa34c155-b5ac-46ec-a346-1cf38abc6acd`，Release ZIP／manifest／SHA-256 完整，`/api/health` database ok；線上 `style-BKZhLht7.css` 含偶數列 `background:#f6f0e7`，`index-DlZfE_Mv.js` 與 `style-BKZhLht7.css` 皆與本機建置一致。測試 27/27。

## 2026-12-08｜eatGoMap 區域評分榜與評分頭像（Staging v0.1.40）

Commit `c1c57fa`（功能）＋ `68b0e8344612407289f9483e720780304173c129`（頭像 26px、半顆取整）、Tag `dep_eatgomap_v0.1.40`、Actions Run `48024765473`（plan、Deploy eatgomap-staging success），Cloudflare Version `62fe6c87-f0a0-454a-98db-48af6df3433c`，Release ZIP／manifest／SHA-256 完整，`/api/health` database ok；線上 `index-DlZfE_Mv.js`、`style-CeAYecET.css` 與本機建置一致，含 `.ranking-fab` 與 26px 評分頭像。功能：地圖左下皇冠按鈕開啟區域評分榜，依平均分或距離排序、行政區 Chip 篩選；開啟時 `GET /check-ins` 一次取雙方打卡，以給分最高者頭像顆數呈現（半顆為最小單位、中間往下），同分兩人輪流、先評分者在前。測試 27/27。

## 2026-12-08｜eatGoMap 收藏數量徽章改用飯糰橘（Staging v0.1.39）

Commit `955c023d67fe645238c653bd48e2add58ef9bc31`、Tag `dep_eatgomap_v0.1.39`、Actions Run `48002384610`（plan、Deploy eatgomap-staging success），Cloudflare Version `1b28b2a5-41f1-4bfd-828b-08ab96c8043f`，Release ZIP／manifest／SHA-256 完整，`/api/health` database ok；線上 `style-vxCpXMjf.css` 徽章為 `background:#e58a69`、`font-weight:800`。使用者表示配色調整到此為止，之後小改動先在本機累積再一次部署。

依使用者指定，`layout/BottomNav.vue` 底部導覽「收藏」數量徽章底色由 `#5b8383` 改為飯糰 Marker 的橘色 `#e58a69`，字重改 800 提升白字在橘底上的可讀性。驗證：本機 computed background `rgb(229, 138, 105)`、字重 800，截圖確認；測試 22/22、eatGoMap Cloudflare Build、`git diff --check` 通過。合規複查：僅 Layout 視覺樣式，未涉及模組、Container、Store 或 API。

## 2026-12-08｜eatGoMap Staging v0.1.38 部署

使用者選定青灰＋鼠尾草綠版本後發布，包含雙色系配色與成員選擇畫面 App Icon。白名單：`BottomNav.vue`、`map-canvas/footprint.js`、`map-home/pages/index.vue`、`FootprintMap.vue`、`JourneyMap.vue`、`travel-journal/pages/index.vue`。部署前 Gate：測試 22/22、eatGoMap Cloudflare Build、`git diff --check` 通過。Commit `dfc528a9f936557b66ba436e4aaf92e4ba659dbb`、Tag `dep_eatgomap_v0.1.38`、Actions Run `48001982000`（plan、Deploy eatgomap-staging success），Cloudflare Version `be4ee31e-7556-4cf1-ba2f-a18873241614`，Release ZIP／manifest／SHA-256 完整，`/api/health` database ok；線上 `index-B-TeNSJk.js`／`style-CgG8hRBv.css` 與本機建置一致，CSS 含 `#376768` 35 處、舊 `#394d57` 0 處。

## 2026-12-08｜eatGoMap 改用青灰＋鼠尾草綠雙色系（Staging v0.1.38，取代下方灰藍版）

使用者提供兩組色系：A 青灰 `#5b8383`／`#376768`／`#1c3e3e`、B 鼠尾草綠 `#cce6db`／`#528972`／`#2a5342`。以灰藍版為基礎，依角色轉換 180 處（`map-home/pages/index.vue` 80、`travel-journal/pages/index.vue` 80、`FootprintMap.vue` 7、`BottomNav.vue` 6、`map-canvas/footprint.js` 4、`JourneyMap.vue` 3）：主色 `#394d57`→`#376768`、深 `#2c3c44`→`#1c3e3e`、亮 `#4c6673`→`#5b8383`；其餘色相 190°–210° 的顏色，亮度 < 75% 的骨架色轉色相 180°（A），亮度 ≥ 75% 的淺色填色轉色相 155°（B，飽和度 18%–37%）。例：選中底 `#d9e4e9`→`#d9e9e2`、標題 `#1b2a31`→`#193333`。B 的 `#528972`／`#2a5342` 尚未直接使用。轉換前的灰藍版六個檔案備份於 scratchpad `palette-slate-backup/`（暫存，可能被清除），轉換腳本 `apply_palette.py`。驗證：測試 22/22、eatGoMap Cloudflare Build、`git diff --check` 通過；瀏覽器目視首頁、收藏頁、日誌頁。合規複查：僅 Project 層樣式色碼。

## 2026-12-08｜eatGoMap 輔助色統一為主色灰藍色調（未單獨部署，已併入 v0.1.38 雙色系）

使用者反映主色改為 #394D57 後其餘綠色（薄荷底、青綠點綴、墨綠標題）顯得突兀。以程式統一轉換：色相 130°–187°、飽和度 > 8% 的十六進位與 rgba 色碼，色相改為主色的 200°，保留原亮度，飽和度上限 28%，共 124 處（`map-home/pages/index.vue` 66、`travel-journal/pages/index.vue` 51、`BottomNav.vue` 2、`FootprintMap.vue` 2、`map-canvas/footprint.js` 2、`JourneyMap.vue` 1）；例：`#0d3f3a`→`#1b2a31`、`#d4eee7`→`#d9e4e9`、`#08a99d`→`#406171`。迷你足跡地圖陸地底色 `#eaf2e6` 改 `#edf1f3`。保留：日誌三色顯示「全部」圖例 `#1f9d6b`、靜態地圖水域 `#b9e2e6`／`#8dccd2`、迷你地圖公園綠與河流藍、`mockPhotos.js` 插畫及 Icon／Marker 圖檔。驗證：測試 22/22、eatGoMap Cloudflare Build、`git diff --check` 通過；瀏覽器目視首頁、收藏頁、日誌頁、日誌卡片縮圖與成員選擇畫面已協調。合規複查：僅 Project 層樣式色碼，未涉及 Container、Store／Storage、API 或模組邊界。

## 2026-12-08｜eatGoMap 成員選擇畫面加入 App Icon（Staging v0.1.38）

`map-home/pages/index.vue` 成員選擇對話框在「EatGoMap」字樣上方加入 96px 圓角 App Icon（`/eatgomap-icon.svg`，陰影與啟動畫面一致），讓啟動畫面淡出後接續同一個 Icon。驗證：本機開啟對話框，Icon 載入成功、寬 96px，326px 寬視窗排版正常；測試 22/22、eatGoMap Cloudflare Build、`git diff --check` 通過。合規複查：僅 `map-home` 頁面樣式與靜態圖片，未涉及登入流程、Container、Store／Storage 或 API。

## 2026-12-08｜eatGoMap 深綠主色改為 #394D57（Staging v0.1.36／v0.1.37）

Staging `v0.1.36` 已發布：Commit `ae224a4903bdfc1f93e257501b941060d9d04877`、Tag `dep_eatgomap_v0.1.36`、Actions Run `47999234961`（plan、Deploy eatgomap-staging success），Cloudflare Version `5db3f6bb-6808-4efe-aa5c-0b79c371cca0`，Release ZIP／manifest／SHA-256 完整，`/api/health` database ok，線上 bundle `index-C2GGZMFK.js` 與本機建置一致。部署前 Gate：測試 22/22、Build、`git diff --check` 通過。

部署後核對線上 CSS 發現仍有 5 處 `#0d6961`：來源是以 `rgba(13,105,97,…)` 撰寫的同色系（v0.1.36 只替換十六進位色碼）。已於工作樹補改 10 處 rgba（`map-home/pages/index.vue` 5、`travel-journal/pages/index.vue` 4、`travel-journal/components/JourneyMap.vue` 1，含日誌地圖標籤與首頁浮動元素實心底色、框線、陰影與頁面背景光暈）；重建後成品 CSS／JS 舊深綠色為 0，測試 22/22、Build、`git diff --check` 通過。發布 v0.1.37 的指令先被權限檢查擋下（「部署」授權範圍為 v0.1.36），使用者明確下達「部署 v0.1.37」後發布：Commit `c11bd6cc44135ef342f682572d3f19e7c8c01d5d`、Tag `dep_eatgomap_v0.1.37`、Actions Run `48000498629`（plan、Deploy eatgomap-staging success），Cloudflare Version `9bd1ea85-aa04-40a0-aaf1-7b5975e1b125`，Release ZIP／manifest／SHA-256 完整，`/api/health` database ok；線上 `style-B84u4bP5.css` 舊深綠色 0 處、`#394d57` 35 處。



依使用者指定，eatGoMap 深綠主色 `#0d6961` 與 `#095d54` 改為 `#394d57`；同色系為保留漸層與深淺層次，`#0a514b`（深）改為 `#2c3c44`、`#118178`（亮）改為 `#4c6673`。共 41 處，範圍：`layout/BottomNav.vue`、`map-canvas/footprint.js`、`map-home/pages/index.vue`（含 `--egm-green-900/800/700`）、`travel-journal/pages/index.vue`、`travel-journal/components/FootprintMap.vue`。未改：淺薄荷底色（`--egm-green-100 #dcece7`、`#d4eee7` 等）、日誌標題 `#0d3f3a`、其他青綠點綴色與 `mockPhotos.js`；CSS 變數名稱仍為 `--egm-green-*`。驗證：測試 22/22、eatGoMap Cloudflare Build、`git diff --check` 通過；瀏覽器目視首頁品牌膠囊、底部導覽與日誌頁主要按鈕已套用新色。合規複查：僅 Project 層樣式色碼，未涉及 Container、Store／Storage、API 或模組邊界。

## 2026-12-08｜eatGoMap Staging v0.1.35 部署

包含下方三項：首頁美食／景點循環篩選、收藏頁每頁筆數下拉選單、收藏頁換頁捲回頂端。部署白名單：`map-home/pages/index.vue`、eatGoMap `index.md`、`docs/PROJECT_BRIEF.md`；`platform/backend/public` 建置產物與未被引用的 `docs/assets/EatGoMap_行前規劃的流程.jpeg` 未納入。部署前 Gate：測試 22/22、eatGoMap Cloudflare Build、`git diff --check` 通過。Commit `614d81306825e28192300b047450d65cc47947a2`、Tag `dep_eatgomap_v0.1.35`、Actions Run `47998535426`（plan、Deploy eatgomap-staging success），Cloudflare Version `2a9b0077-6170-4ecd-a313-106dbcc9c05c`，Release ZIP／manifest／SHA-256 完整；`/api/health` database ok；線上 bundle `index-oBWW2hzY.js` 與部署前本機建置一致，並含「美食／景點」與每頁筆數選單。iOS 實機操作待使用者確認。

## 2026-12-08｜eatGoMap 首頁美食／景點循環篩選（Staging v0.1.35）

`map-home/pages/index.vue` 將上方「美食」「景點」兩顆按鈕合併為一顆點選切換按鈕，`activeMode` 改為 `all`→`food`→`attraction` 循環，預設 `all`（使用者確認）；圖示依序為雙角色 App Icon、飯糰 Marker、山景 Marker。修正兩個既有問題：原本模式只篩選原型假資料，真實收藏 Marker 未被篩選，現在收藏與原型 Marker 都依模式重畫；原本點底圖 POI 加入收藏時以上方模式隱含決定分類，現在 POI 小卡與搜尋小卡一樣提供「美食／景點」選擇，預設跟隨目前篩選（全部時為美食）。收藏頁清單不受篩選影響。同步更新 `index.md` 與 `docs/PROJECT_BRIEF.md`。

驗證：本機首頁 Marker 計數（含 1 個目前位置）——全部 30（美食 17、景點 12）、美食 18（17／0）、景點 13（0／12），循環回全部 30；按鈕標籤、圖示與 `aria-label` 隨狀態切換；點選「錢櫃 台北松江店」底圖地標，小卡顯示分類選擇且預設美食（未按加入收藏，未寫入資料）；截圖確認三種按鈕外觀。測試 22/22、eatGoMap Cloudflare Build、`git diff --check` 通過。合規複查：僅 `map-home` 頁面內 UI 狀態與收藏分類參數來源，收藏仍經既有 Store 呼叫合作方 API；未新增 Store／Storage、未涉及 Container 或其他模組。

## 2026-12-08｜eatGoMap 收藏頁每頁筆數選擇（Staging v0.1.35）

`map-home/pages/index.vue` 收藏列表原本寫死每頁 10 筆，改為下拉選單選擇 10／20／30 筆（預設 20，只保存在當前頁面狀態，重新載入回到 20）。選單與換頁按鈕同一列並靠右；收藏超過 10 筆即顯示整列，只有一頁時隱藏換頁按鈕、保留選單。外觀為與換頁按鈕相同樣式的「每頁 N 筆 ▾」標籤（11px、內距 7px 10px、1px 框、9px 圓角），上方疊透明原生 `select`（16px）負責操作，避免 iOS 聚焦放大；改變筆數時回到第 1 頁。驗證：本機「所有收藏」24 筆，預設 20 → 2 頁、10 → 3 頁、30 → 單頁並隱藏換頁按鈕；量測按鈕與選單 computed style、高度 31px 一致，同列靠右、無溢出，透明選單完整覆蓋外觀標籤；截圖確認。測試 22/22、eatGoMap Cloudflare Build、`git diff --check` 通過。合規複查：僅 `map-home` 頁面內 UI 狀態，未新增 Store／Storage、未涉及 Container、API 或其他模組。

## 2026-12-08｜eatGoMap 收藏頁換頁捲回頂端（Staging v0.1.35）

`map-home/pages/index.vue` 為收藏頁捲動容器 `.favorites-page` 加 ref，`favoritePage` 變動後（含上一頁、下一頁及切換頁籤重設為第 1 頁）以 `scrollTo({ top: 0 })` 捲回最上方。驗證：本機 `/favorites`「所有收藏」3 頁，捲到 1011px 後按下一頁 → 0、再按上一頁 → 0；測試 22/22、eatGoMap Cloudflare Build、`git diff --check` 通過。合規複查：僅 `map-home` 頁面內 UI 行為，未涉及 Container、Store／Storage、API 或其他模組。

## 2026-12-08｜eatGoMap 啟動畫面與日誌主標題 Icon（Staging v0.1.34）

- 啟動畫面：`vite.config.js` 只在 eatGoMap 建置時於 `#app` 外注入 `#eatgomap-splash`（奶油底、置中 132px 圓角 App Icon，樣式內嵌），程式下載期間即顯示；`layout/LayoutRoot.vue` 掛載後自頁面開啟起補足最少 0.8 秒，再 0.32 秒淡出並移除。只在整頁載入出現，先於 Tako／Julie 登入選擇；站內換頁不再顯示。`layout/index.md` 已補說明。
- 日誌主標題：`.journal-hero-icon` 改為 120×120px，加 `flex: none` 避免窄螢幕壓縮。
- 驗證：測試 22/22、eatGoMap Cloudflare Build、`git diff --check` 通過；project-a Build 不含啟動畫面（未跨 Project）。本機 5180 量測啟動畫面約 34ms 出現、1142ms 移除，目視外觀正常；線上 Staging 約 202ms 出現、1162ms 移除。
- 部署：Commit `15fa3224182c9dab394943293d73d0b125c5196b`、Tag `dep_eatgomap_v0.1.34`、Actions Run `47987219134`（plan、Deploy eatgomap-staging success），Cloudflare Version `8b3b66f2-e961-4a49-89fb-2828b4b2f192`，Release ZIP／manifest／SHA-256 完整，`/api/health` database ok，線上首頁含 `#eatgomap-splash`、bundle `index-BJCa-KbM.js`。未納入：`platform/backend/public` 建置產物、未被引用的 `docs/assets/EatGoMap_行前規劃的流程.jpeg`。
- 合規複查：Layout 只做視覺殼層，未 import 模組、未解析 Container、未讀 Store／API（World 03_LAYOUT_WORLD §5）；HTML 注入於 build-time 依 Project 決定（INV-13），不影響其他 Project（INV-02）；未改 Container 註冊、Store／Storage 或 API。iOS 實機啟動體驗待使用者確認。

## 2026-12-08｜eatGoMap iOS 主畫面與瀏覽器 Icon

暫選使用者提供的 `EatGoMap_A`「Little Explorers」版本：App Icon 固定使用飯糰與山景兩個角色同框的 `EatGoMap_app`，Project 專屬 `public/` 保存 SVG、1024 母版、512／192 Manifest 圖示、180 Apple Touch Icon 與 32 favicon；新增 `eatgomap.webmanifest`，Vite 只在 eatGoMap 建置注入 favicon、Apple Touch Icon、Manifest、theme color 與 iOS Web App metadata，其他 Project 不受影響。首頁與日誌頁左上品牌均改為雙角色 Icon 在左、EatGoMap 白色小字在右，使用綠底圓角膠囊呈現；日誌主標題旁的舊地圖插圖也改用雙角色 Icon，旅程足跡縮圖則保留其路線資訊。地圖內則使用同套單角色圖示，分成美食收藏、美食已打卡、景點收藏、景點已打卡四種狀態，已套用至首頁美食／景點篩選按鈕、Google 地圖 Marker、靜態備援地圖、圖例、搜尋地點小卡、收藏清單左側縮圖與收藏詳情；搜尋小卡會隨美食／景點選擇切換，已收藏時則反映打卡狀態。另保留 `docs/APP_ICON_DESIGN_PROMPT.md`，記錄中心思想、尺寸規格、可交給其他 AI 的候選設計 Prompt 與評選標準。

驗證：`node --test scripts/test-eatgomap-favorite-distance.mjs scripts/test-eatgomap-journal.mjs` 22/22；`VITE_PROJECT=eatGoMap npm run build:cloudflare -- --outDir /tmp/eatgomap-a-icon-build` 成功（127 modules），成品 `index.html` 已含 Project 專屬 metadata，五個 PNG、SVG 與有效 Web App Manifest 均進入 Build；`git diff --check` 通過。瀏覽器已目視確認首頁與日誌頁橫向雙角色品牌、日誌主標題 Icon、兩個分類按鈕、四種圖例、地圖 Marker、搜尋地點小卡與收藏清單四種狀態圖示正常顯示。合規複查：視覺與 metadata 限於 eatGoMap Project；未改 World、Module、Container、Store／Storage 或 API，Vite 共用變更僅依 build-time Project 選擇專屬資產，未造成跨 Project 品牌共享。

Staging `v0.1.33` 已發布：功能 Commit `ec879a08189ab1a0512bce2c75896f76db059170`、Tag `dep_eatgomap_v0.1.33`、GitHub Actions Run `47985548295`（plan、Deploy eatgomap-staging 均 success）。部署白名單為上述 Icon／Marker／頁面、`vite.config.js`、eatGoMap `index.md`、`docs/index.md` 及其引用的 `APP_ICON_DESIGN_PROMPT.md`、`COLLECTION_SNAPSHOT_AND_ACTIVE_WAKEUP.md`；`platform/backend/public` 建置產物與未被引用的 `docs/assets/EatGoMap_行前規劃的流程.jpeg` 未納入。部署前 Gate：測試 22/22、eatGoMap Cloudflare Build、`git diff --check` 通過。Cloudflare Version ID `6696e379-d8cc-4bbf-b4b0-2053976ff1a9`；Release ZIP／manifest／SHA-256 完整；`/api/health` database ok；線上首頁含 Apple Touch Icon 與 Manifest metadata，bundle `index-D1C9q4f5.js` 與本機建置一致；favicon、Apple Touch Icon、192／512 圖示均 200 `image/png`，Manifest 為 `application/manifest+json`。iOS 實機「加入主畫面」外觀待使用者確認。

## 2026-12-08｜eatGoMap 首頁解除 `/me` 後端喚醒阻塞

修正 v0.1.31 只讓收藏頁使用 IndexedDB 快照、但首頁仍 `await /me` 後才初始化地圖的缺口。`map-home` 現在掛載後立即並行載入 IndexedDB 收藏快照與 Google 地圖，不再等待合作方 Render `/me`；後端收藏尚未完成同步時，地圖先顯示本機最後一次成功同步的收藏 Marker，正式清單回應後立即切回後端資料。定位仍可先取得，但只有合作方 session 驗證完成後才送出附近收藏 API，避免未認證請求。登入選擇器與收藏寫入仍以合作方認證為準，快照沒有升格為事實來源。

驗證：`node --test scripts/test-eatgomap-favorite-distance.mjs scripts/test-eatgomap-journal.mjs` 22/22；`VITE_PROJECT=eatGoMap npm run build:cloudflare -- --outDir /tmp/eatgomap-nonblocking-startup` 成功（122 modules）；`git diff --check` 通過。瀏覽器重新載入 `http://localhost:5180/` 後，Google 地圖與 IndexedDB 收藏 Marker 已直接顯示，不再停在「正在連接 Google 地圖」等待 `/me`。合規複查：變更只在 eatGoMap `map-home` 頁面初始化與顯示投影；Container／Module 註冊、平台 Runtime、API 契約均未變，後端仍是收藏事實來源，符合 World 的 Project、Store 投影與 API 邊界。

Staging `v0.1.32` 已發布：功能 Commit `8d48bff4bb788e05e563b0daa2714ad96e07e9a9`、Tag `dep_eatgomap_v0.1.32`、GitHub Actions Run `47967850545` 全部成功。Workflow 完成獨立建置、前端 API token transport、Worker 測試與 bundle 驗證、D1 相容檢查／Migration、Worker 與 Static Assets 部署、公開端點及 eatGoMap persistence Smoke、Release 三資產與 Deployment 紀錄；Cloudflare Version ID 為 `c27ef78f-e110-4c2b-a04e-4509446ec122`，GitHub Deployment `8366440451` 記錄 `smoke: passed`。線上 `/api/health` 回傳 database ok，首頁 HTTP 200，bundle `index-CNo4XGNR.js` 已包含本次非阻塞啟動分支。Staging：https://eatgomap-staging.takoson68.workers.dev/ 。

## 2026-12-07｜eatGoMap 收藏快照方案改為瀏覽器本機資料

使用者確認更簡單的優先方案：不新增 Cloudflare 收藏 API、不請合作方後端推送快照；沿用瀏覽器 IndexedDB 顯示上次成功取得的收藏。`/me` 與後端收藏清單在背景等待，後端回應後以後端資料更新畫面及本機快照；新增收藏成功後也更新本機快照。不同裝置短時間看到不同舊資料可接受，快照永不升格為正式事實。分頁前景使用期間約 10 分鐘沒有真正呼叫 Render 才補輕量請求，背景停止。此段取代下方早期 Cloudflare 共同快照討論，詳見 [`COLLECTION_SNAPSHOT_AND_ACTIVE_WAKEUP.md`](../platform/frontend/projects/eatGoMap/docs/COLLECTION_SNAPSHOT_AND_ACTIVE_WAKEUP.md)。本次只修需求紀錄，未修改程式或部署。

同日新增收藏頁需求：分「附近收藏」與「所有收藏」兩頁籤；前者由位置／半徑查詢，開站等待後端時可暫以本機完整快照篩選；後者不帶位置／半徑，讀完全部分頁後才可依後端 `id` 同步 IndexedDB，保留 Google 詳情並清掉已不存在的收藏快照。附近或不完整結果不得清本機資料。登入恢復時預設先開啟本機收藏畫面，再等後端資料更新；IndexedDB 備份上傳不可順手清除這份開站快照。尚未實作，詳見同一需求紀錄。

## 2026-12-07｜eatGoMap 收藏快照與使用期間喚醒討論紀錄

使用者確認需求方向，已記於 [`COLLECTION_SNAPSHOT_AND_ACTIVE_WAKEUP.md`](../platform/frontend/projects/eatGoMap/docs/COLLECTION_SNAPSHOT_AND_ACTIVE_WAKEUP.md)：有本機 Token 時 `/me` 非阻塞發出，Cloudflare 收藏快照先顯示，認證成功後取合作方最新收藏覆蓋並刷新快照；僅分頁在前景使用期間，約 10 分鐘未真正呼叫 Render 才補輕量請求，切到背景停止。無快照、後端資料重開、Token 失效、快照權限與更新責任均列為待定。這是需求紀錄，未修改程式、未部署，後續須另依 World／Worker／API 導讀形成執行書。

同日補充確認並依使用者修正：Tako、Julie 共用一份由 Cloudflare API 管理的收藏快照；**只有合作方已確認的資料可寫入快照，合作方完整清單應是覆蓋快照的依據**。先前「把同步中收藏寫進共同快照、阻止後端清單覆蓋」的說法已撤回。若要即時回饋，僅在當前畫面暫示「處理中」，不作共同事實。仍需處理較舊的後端回應晚到、新舊資料與權限的技術細節。

## 2026-12-07｜eatGoMap 旅遊日誌 M1／M2 結案，待 M3 試用

已發布 Staging `dep_eatgomap_v0.1.30`，Commit `1747faf868b11ad6418f2a2cf362e77ee2797fe3`：M3 第 1 輪回饋「補打卡時間與打卡者破版」已修正（兩欄 `minmax(0, 1fr)`、輸入框 16px、340px 以下上下排列），Chrome 390／360／320px 無溢出；iOS 實機待使用者確認。Actions run `47769382776` 成功，Release 資產完整，線上載入 `style-Cxkmy2Yq.css`。

已發布 Staging `dep_eatgomap_v0.1.29`，功能 Commit `9397ad187c6612430001f29727dd3847a30902f6`，供 M3 手機試用（`/journal`）。GitHub Actions run `47767042780` 的建置、D1 Gate、Cloudflare 部署、公開端點與 eatGoMap API persistence smoke 全部成功；Release ZIP／manifest／SHA-256 完整。線上 `/journal` 回應 200，載入 `index-B9GOXW2m.js`，含補打卡、資料格式、三色顯示與 `eatGoMapMapCanvasStore`。未納入部署 Commit：`platform/backend/public` 建置產物、`docs/assets/EatGoMap_行前規劃的流程.jpeg`（來源為使用者、未被文件引用）。

接手 AI 依前一停止點續做，M0–M2 已驗收；完整證據記於[旅遊日誌執行書](../platform/frontend/projects/eatGoMap/docs/TRAVEL_JOURNAL_EXECUTION_PLAN.md)「M1／M2 結案紀錄」。

- **接手修正**：移除 `map-home` 寫死的 `/journal` 跳轉（INV-04）；`BottomNav.vue` 欄數隨註冊項目調整，圖示／徽章改由 `meta.nav` 的 `icon`、`showCount` 宣告；新增 `travel-journal/journalRepository.js` 作為唯一資料介面；足跡圖聚焦點改為最後繪製。
- **驗證**：`npm run test:eatgomap-journal` 8/8（含模組邊界靜態檢查）、eatGoMap Cloudflare Build（輸出至暫存目錄）、`git diff --check` 通過。390px iframe 手機流程、桌機外框流程、拔除建置（導覽剩地圖／收藏兩欄）、隔離（日誌操作零網路請求、IndexedDB 前後 18 筆）、`map-home` 唯讀回歸（收藏 18 筆、Google Map、打卡／留言 GET 200、Console 無 error）均通過。未新增真實打卡。
- **下一步**：M3 由兩位成員試用，每輪記錄回饋，最多 3 輪；已知待議：SVG 相鄰標記重疊、切換頁面地圖重建、留言／心得用詞、「⋯」選單。M4 尚未開始。
- **展示擬真（12-07）**：假資料改為台北／台南／大阪三趟 28 筆打卡，搭配 SVG 場景插畫照片，畫面依流程圖重做；修正新建日誌 UTC 日期偏移與 Grid 列被壓成 0 的重疊問題。測試 12/12、Build、`git diff --check` 通過，390px 瀏覽器檢查通過。台北週末改用 18 個共同收藏地點的名稱與座標快照（IndexedDB 唯讀取得，打卡內容仍為 mock），測試 13/13；「全部」檢視時陽明山／天母把市區點擠成一團，SVG 不足，其後接上真實 Google 地圖，並依使用者指示重構為元件模組 `map-canvas`（D010）：經 Container 註冊 `eatGoMapMapCanvasStore`，提供 `load()`／`drawFootprint()`；`map-home` 與日誌都是使用端，缺席時各自退回。`map-home/googleMaps.js` 已用 `git mv` 移到 `map-canvas`（此 rename 已進入暫存區）。測試 15/15、Build、`git diff --check` 通過；完整版本、拔除 `map-home`、拔除 `map-canvas` 三種組合已在瀏覽器驗證。另提前處理「全部」地圖縮放：`map-canvas` 新增 `viewport.js`，預設先框住打卡集中區，日誌提示畫面外點數並可「顯示全部」；測試 16/16、瀏覽器驗證通過。點選地圖編號會顯示地點名稱、時間與作者（Google InfoWindow；SVG 版為名稱標籤），已實測。檢視頁的日期、地圖與分頁已固定，只有清單獨立捲動，「查看地圖」會捲到該筆打卡；390×780／390×667 已驗證。點地圖編號時，清單會捲到該筆並標示（`drawFootprint` 新增 `onSelect`），點空白處取消；瀏覽器已驗證。編輯打卡清單頁新增足跡起訖選擇（全程／各日，`journalRoute.js`、日誌欄位 `route_anchors`），地圖標「起」「終」；測試 17/17、瀏覽器已驗證。拖拉排序與個人／兩人分線待使用者另行討論。編輯頁新增「資料格式」按鈕，顯示按完成調整會存下的日誌 JSON 與引用打卡，供規劃後端資料表；瀏覽器已驗證。起訖改為預設自動（null＝自動、缺時間不當自動起訖，地圖淡色標示），編輯清單打勾改為右側三色顯示切換（綠都顯示／黃只在清單／灰都不顯示，欄位 `check_in_display`）；測試 19/19、瀏覽器已驗證。新增補打卡：編輯清單兩筆之間「+」、時間預設中間值、搜尋收藏，找不到時跳地圖 `/?q=&return=/journal` 新增收藏再回來（`map-home` 新增 q／return 路由參數）；補打卡只存日誌 session、不寫合作方 API；測試 20/20、瀏覽器已驗證，登入後實際新增收藏的路徑未測。未驗證：`map-home` 的「地圖能力模組未啟用」分支須登入才會執行，為避免在合作方 Production 建立 token 而未實測。尚未 Commit／部署。
- **M3 準備**：已修正 `PROJECT_CONTEXT.md` §6／§8 的 Check-in 過時描述與 `map-home` 側欄說明文字；執行書新增「M3 試用紀錄」表與每輪必問項目。Build、`git diff --check` 通過。試用需先 Commit 並部署 Staging，待使用者授權。
- **工作樹注意**：本功能尚未 Commit／Push／部署。`platform/backend/public` 有先前一般 Build 產生的已追蹤刪改與未追蹤資產，非產品原始碼，未清理；`docs/assets/` 的使用者流程圖（含新增 `EatGoMap_行前規劃的流程.jpeg`）保留。建置請用 `platform/frontend` 的 `npm run build:cloudflare`，避免再寫入 backend/public。

## 2026-12-07 eatGoMap 旅遊日誌執行規劃

使用者以兩張截圖指出日誌與收藏整頁樣式不同；已修正 `travel-journal/pages/index.vue` 的桌機版為與 `map-home` 一致的雙欄展示背景、左側 460px 小手機框與右側說明區，並將日誌手機框的白色頂部、字級、卡片密度與背景色對齊。原因是先前只統一底部導覽，日誌仍使用置中單欄與撐開的 Grid row。eatGoMap Cloudflare Build、`git diff --check` 通過；瀏覽器桌機與 390px 手機畫面已檢查，桌機雙欄和手機單欄均正常。合規複查：修改限於 `travel-journal` 視覺層，未改 Module 註冊、Store／Storage 或 API；符合 Layout World 與 Project／Module 資料邊界。M1 仍有既定真實資料回歸待完成。

依使用者要求統一主要導覽樣式：Project `BottomNav.vue` 已沿用原地圖／收藏導覽的三個 SVG 圖示、漸層底色、52px 高度、11px 字級、選取膠囊與收藏數量徽章；`map-home` 只傳入收藏數量，`travel-journal` 使用同元件。桌機瀏覽器檢查地圖與日誌頁視覺一致、導覽仍在小手機外框內；eatGoMap Cloudflare Build 與 `git diff --check` 通過。合規複查：純 Project 視覺元件，僅使用已註冊路由 metadata 與頁面提供的顯示數量，未改 Module 註冊、Store／Storage 或 API 邊界。M1 其餘回歸仍待完成。

依使用者桌機回報修正主要導覽跑出小手機外框：新增 Project `layout/BottomNav.vue`，由 `map-home` 與 `travel-journal` 頁面放入各自手機容器；`LayoutRoot.vue` 恢復單純 RouterView。瀏覽器桌機檢查地圖、收藏、日誌三頁導覽均在外框內，390px 手機收藏頁也在底部；eatGoMap Cloudflare Build 與 `git diff --check` 通過。合規複查：導覽元件只從 Router 已註冊 metadata 建立視覺項目，未載入模組、解析 Container 或改變 API／Store／Storage；符合 Layout World 視覺責任與 World Boundaries 3–6。M1 真實資料回歸仍待完成。

M1 接續：`travel-journal` 已透過 Container 註冊 session Store，建立頁同頁顯示時間區間候選足跡預覽；5/5 `test:eatgomap-journal`、Cloudflare Build 與 `git diff --check` 通過。390×844 瀏覽器驗證 `/journal` 建立表單、五筆候選與底部導覽，切至 `/favorites` 及 `/` 可達，地圖及 Tako 身分顯示正常。瀏覽器在 Vite HMR 後曾短暫出現 `World not started`，重載後恢復；正式回歸尚需驗證真實收藏／打卡資料和拔除模組後的導覽，因此 M1 不結案。合規複查：Project 註冊獨立模組，Layout 只渲染 Router metadata，假資料不進真實 API／IndexedDB；後續仍須核對完整資料流。一般 `npm run build` 曾由既有 plugin 複製生成資產到 `platform/backend/public`，這些變動尚在工作樹，未清理或提交。

M1 進度：已在 `project.config.js` 註冊 `travel-journal`，新增 `/journal` 與 `/favorites`，將底部導覽改由 Project Layout 依已註冊路由顯示，`map-home` 改以路由切換地圖／收藏；新模組頁面已具展示日誌清單、建立、候選調整、檢視及打卡詳情初版，足跡以座標投影 SVG 顯示。`npm run build` 成功，`curl /journal` 回 HTTP 200；尚未完成瀏覽器人工回歸、Store 註冊、完整單元測試與 M1 驗收。一般 build 的既有 Vite plugin 同時複製產物至 `platform/backend/public`，該區生成變更屬本次建置，勿當成產品原始碼修改。下一步先修整第一版流程與測試，再做手機瀏覽器驗收及合規複查。

接續完成 M0：`travel-journal/mockData.js` 建立六筆固定打卡、兩筆日誌與可重置深拷貝，Node 欄位／重置檢查通過；定案 `/favorites` 與地圖共用頁面元件、Project 視覺層導覽、模組內 SVG 足跡及 build-time 模組入口。M0 合規複查：假資料僅在新模組目錄，未註冊、未進既有 Store／Storage、未呼叫 API，符合 World Boundaries 2–6、8 與 Layout World §5 的規劃邊界。M1 已開始：新增 `journalTime.js` 時區換算、區間篩選、穩定排序及已選路線點純函式，Node 樣本驗證通過；尚未完成路由、導覽、Store、畫面與完整單元測試，不可標記 M1 通過。下一步實作 M1 導覽／獨立模組及畫面，回歸既有 map-home。

依使用者「執行」開始 M0，已核對 `map-home` 路由、頁面底部導覽、Project Layout、平台 `resolveNavProjection`、Check-in 欄位與模組 Runtime。執行書新增 M0 現況及導覽、SVG 足跡、build-time 模組入口方向。固定假資料實體尚未建立，M0 尚未結案，M1–M4 未開始。下一步先完成 M0 樣本及驗證，再進入 M1。合規初查依 World Boundaries 2–6、8、Layout World §5、Module Structure；目前僅文件記錄，實作後須複查註冊、Store／Storage、API 與拔除能力。

已新增 `platform/frontend/projects/eatGoMap/docs/TRAVEL_JOURNAL_EXECUTION_PLAN.md`，以既有五步流程圖為約五成的設計方向，第一版仍以完整可操作、可驗收成品為目標，後續持續迭代。規劃 M0 樣本、M1 建立、M2 調整檢視、M3 第一版完成與試用迭代、M4 後端 JSON 契約討論。尚未實作日誌或後端介接。合規複查：文件屬 eatGoMap Project，未改 World、Container、Module 註冊、Store／Storage 或 API；World Boundaries 2／3／4／8、API Rules 及 AI_WORKFLOW §5.1 的規劃檢查通過，實作證據待各里程碑驗證。現有未追蹤流程圖屬使用者既有素材，保留原狀。

同日依使用者決定第二次修訂執行書：日誌改為獨立模組 `travel-journal`，以 build-time 是否註冊取代 run-time feature flag（INV-05／06／13）；底部導覽改由路由 `meta.nav` 與 `resolveNavProjection` 產生，列為 M1 前置重構並須回歸 `map-home`。時間規則改依真實 Check-in 的 `visited_date`／`visited_time`（可為 null）／`timezone` 換算絕對時間，顯示用各打卡時區；假資料欄位對齊真實 Check-in，作者沿用 Tako／Julie。新增日誌地圖技術（建議 SVG 示意）、M4 不得跨模組 import `map-home` API、隔離驗證方式與拔除驗收。M0 待定案：導覽渲染位置（須對照 Layout World §5）、收藏路由形式、地圖技術、入口開關機制。仍未實作；`git diff --check` 通過。

## 2026-12-06 eatGoMap Check-in 與 Place 留言串接

已發布 Staging `dep_eatgomap_v0.1.28`，功能 Commit `28920d2887a4a65f2ff1771da105aee799badb02`。登入使用者選擇器與頁首目前使用者頭像已移除舊版內嵌人物圖，統一使用透明背景的 `man-icon.svg`／`woman-icon.svg`，與評分、打卡及留言畫面一致。GitHub Actions run `47639063586` 的部署與 Smoke Gate 全部成功，Release 資產完整，線上載入 `index-C88Ah04Z.js` 與 `style-DOMlT8fE.css`。

已發布 Staging `dep_eatgomap_v0.1.27`，功能 Commit `5efdaa14babcaa426fce6c183f79d2c8bfb8ab8d`。`GET /places` 的 `radius` 已依合作方契約改用公尺；UI 仍顯示 1／3／5 公里，請求分別送出 1000／3000／5000。GitHub Actions run `47634463155` 的部署與 Smoke Gate 全部成功，Release 資產完整，線上載入 `index-DmVIvBgS.js`。

已發布 Staging `dep_eatgomap_v0.1.26`，功能 Commit `046a2da269c80e1d4800a23c13d9d99ce88e97a8`。GitHub Actions run `47633629845` 的建置、Worker 測試、D1 Gate、Cloudflare 部署、公開端點與 eatGoMap API persistence smoke 均成功；Release ZIP／manifest／SHA-256 完整。線上載入 `index-uERe_Piz.js` 與 `style-BeJohWnB.css`。進入新增或編輯打卡表單時，右上角打卡入口會隱藏，離開編輯狀態後才恢復顯示，避免使用者誤判目前是否正在編輯。

已發布 Staging `dep_eatgomap_v0.1.24`，功能 Commit `ecff24112be8116d02181fc7acbd587014028267`。GitHub Actions run `47631596190` 的建置、Worker 測試、D1 Gate、Cloudflare 部署、公開端點與 eatGoMap API persistence smoke 均成功；Release ZIP／manifest／SHA-256 完整。線上載入 `index-Qq9HYh0Y.js`、`style-BeJohWnB.css` 及透明男女 SVG，可核對到整數角色評分、收藏分類與平均統計內容。

Place 清單改為在取得 GPS 後以 `GET /places?page=…&latitude=…&longitude=…&radius=…` 傳送目前位置與 1／3／5 公里顯示半徑；首次自動定位、右下角定位按鈕與半徑切換都呼叫同一條 Store／API 流程。Store 保存本次位置篩選，使打卡後的強制 hydrate 不會退回無位置參數。2026-12-06 實測 Production 對多組位置參數仍回相同 11 筆且不驗證非法值，故目前先完成前端契約，實際範圍篩選仍待後端啟用。

收藏清單的編輯與顯示已移除 `custom_rating`／共同評分；儲存收藏欄位時也不再把 `custom_rating` 放入 PATCH，避免覆蓋後端既有值。評分只由個人打卡的整數星形介面建立。收藏分類由下拉選單改為「美食／景點」兩個直接點選的按鈕，使用 `aria-pressed` 與選取樣式呈現目前值。

Google 搜尋結果卡移除無作用的「查看詳情」按鈕，左側改為「美食／景點」兩段式選擇；按收藏或書籤時以此明確選擇送出 `category`，不再從上方地圖 mode 隱含推定 type。

使用者提供的 `man-icon.svg`／`woman-icon.svg` 已納入 map-home assets，先移除 SVG 最底層 `#23262c` 全幅背景 path，轉檔驗證角落 alpha 為 0。評分點選器、打卡紀錄及留言／打卡頭像改用 Tako 男生與 Julie 女生圖示；未選評分為灰階，選取後恢復彩色，歷史 `.5` 分以最後一個角色圖示半彩呈現。右上統計改為「平均 X」，不再使用星形符號。

搜尋結果若已收藏，按「打卡」會以 `google_place_id` 找到 Store 中對應的後端 Place，並以 `openCheckInForm` 選項在切換收藏詳情的同一流程先開啟新增表單，再載入活動資料；載入完成後仍維持編輯表單，不會停在搜尋卡或打卡紀錄列表。

依最終討論取消前端所有重複打卡與冷卻限制；同一帳號可在同一地點連續建立獨立打卡紀錄，是否接受仍以合作方後端回應為準。個人評分介面改為五顆灰色星形按鈕，點擊選取 1–5 顆完整星星，前端只送整數評分；紀錄依分數直接繪出完整星星，不再使用數字或半星。

已發布介面修正版 Staging `dep_eatgomap_v0.1.23`，功能 Commit `b69825de5fa958899ffce1f0eb32b69352d67e98`。GitHub Actions run `47620841002` 的建置、Worker 測試、D1 Gate、Cloudflare 部署、公開端點與 eatGoMap API persistence smoke 均成功；Release 三項資產完整。線上首頁載入新版 `assets/index-D07vL6sR.js`，可核對到打卡統計、活動載入與留言輸入內容。

地圖上的收藏 Marker 點開後，地點詳情預設切到「打卡」分頁；使用者仍可手動切換資訊與留言。地點詳情的載入／錯誤狀態與內容面板改為互斥，避免產生額外 Grid row；一般內容及留言清單在超過可視高度時顯示內部垂直捲軸，標頭、分頁與留言輸入區維持可見。右上角打卡入口依畫面回饋精簡為較小、靠右對齊的圓形 icon 與「打卡」字樣，打卡次數與平均星數移到該按鈕上方，資訊面板底部不再重複顯示。

已發布 Staging `dep_eatgomap_v0.1.22`，功能 Commit `5c0d432286ea3046b8a38580992d028b9662a6cc`。GitHub Actions run `47619235297` 成功，完成前端建置、Worker 測試、D1 Schema 相容檢查與 migration、Worker／Static Assets 部署、公開端點及 eatGoMap API persistence smoke；不可變 Release 的 ZIP、manifest 與 SHA-256 均已發布。線上 `https://eatgomap-staging.takoson68.workers.dev/` HTTP 200，載入資產 `index-B2h_hYIZ.js`，可核對到「新增打卡」、「記錄這次造訪」、「留言討論這個地點」與活動載入文案。

合作方 HackMD《Eat Travel Map API v1 契約》已以 `takoson68@gmail.com` 權限讀取，文件整理日期為 2026-12-05，Check-in 與 Place 留言標示已部署 Production。實際以帶 `Accept: application/json` 的未登入請求確認所有新路由回 HTTP 401，CORS 預檢回 HTTP 204 並允許 Authorization／Content-Type；再以臨時 Tako token 唯讀驗證 `GET /check-ins?per_page=2&page=1`、`GET /places` 與 `GET /places/{id}/comments?per_page=2&page=1` 均 HTTP 200、分頁 envelope 符合契約，token 隨後 HTTP 204 撤銷，未建立正式資料。

前端新增 `activityApi.js`，涵蓋 Check-in 列表／單筆／建立／修改／刪除與 Place 留言列表／建立／修改／刪除，統一沿用合作方 Bearer Token 並自動讀完分頁。地點詳情已移除頁面記憶體的假打卡／假留言與「下一版開放」遮罩；打卡表單支援 realtime、backfill、日期時間、IANA timezone、整數星等評分與 2,000 字心得，留言支援 2,000 字內容，兩者依目前登入者顯示編輯／刪除。Place Store 另保留 `average_personal_rating` 與 `is_archived`。

依使用者畫面回報修正打卡按鈕的 Pug 屬性誤顯示問題；入口現在顯示綠色勾選圖示、「新增打卡」與「記錄這次造訪」。留言時間以本機時區顯示到分鐘，不顯示秒數；原始 API timestamp 保留於 `datetime`。本機 `http://localhost:5180/` 以 Tako 登入後，地點 21 的 Check-in／留言 GET 均 HTTP 200，按鈕與真實表單可見，Console 無 error／warning；測試 token 已撤銷，未新增打卡或留言。

## 2026-12-02 IdbBox 跨網域備份端點

`world.iDB.Box` 已支援 `url` prop，頁面可用 `IdbBox(url="https://example.com/api/idb-backups")` 指定完整跨網域端點；上傳、清單、下載與還原共用該 URL。省略時維持 Project `indexedDB.apiBase` 加 `/api/idb-backups`，或同源 `/api/idb-backups`。chatCore `/console` 與 `/ip-test` 已改為明確傳入由 Project 設定組成的完整端點，正式引用方式已同步至平台備份文件、World 使用手冊、共用元件索引及 chatCore 文件。

外觀介面依使用者決定只開放最外層：`IdbBox(class="project-backup-button")` 的 class 會明確落在 `.idb-box__trigger` 觸發按鈕；點開後 Teleport 至 body 的對話框維持平台共用樣式，不新增 dialog class API。

依本機測試需求，備份 API 與前端 Token Gate 已允許 localhost、loopback 及 RFC 1918 私有網段匿名使用，上傳者記為 `local-anonymous`；公開 Worker 網域仍走原本登入驗證。此例外只以實際 API URL hostname 判斷，不由客戶端參數自行宣告環境。

eatGoMap 收藏頁的 `IdbBox` 在本機開發使用 eatGoMap Worker `http://localhost:8790/api/idb-backups`，不再誤送 chatCore 專用 8787；Staging 建置則使用同源 `/api/idb-backups`，避免 HTTPS 頁面誤打使用者 localhost 或觸發 Mixed Content。另移除未採用的 `dialog-class`，並修正 chatCore Worker 對 Durable Object 回應直接修改不可變 headers 所造成的 HTTP 500：先複製 Response 再加入 CORS headers。

部署前 Gate 發現 eatGoMap 使用合作方 token，而平台備份原先只讀 ModuCore Session；若直接發布，Staging 入口會固定被判定未登入。現已讓 `IdbBox` 可明確傳入 Project 外部 Bearer Token，平台 HTTP 能力保留該 Authorization，不寫入共用 Token Store；eatGoMap Worker 在公開網域以合作方 `/me` 驗證 token 後才允許備份，本機私有網段仍走既有匿名測試例外。Staging 使用同源備份 API，不開放公開匿名備份。

共用 Worker 同樣先複製 Durable Object Response，再加入 `x-trace-id`，避免 eatGoMap 8790 的 `/api/idb-backups` 雖已進入 handler 卻因不可變 headers 回 HTTP 500。

本機 eatGoMap 8790 已以未登入、`X-Project: eatGoMap` 實測 POST 成功，回傳備份 ID、時間、39 bytes、1 chunk 與 `local-anonymous`；隨後 GET 清單可讀回。診斷過程共寫入兩份 39 bytes 的本機 smoke 備份。IndexedDB／Private Chat 相關測試 9/9 通過，eatGoMap Cloudflare Build 93 modules 成功，本次檔案範圍 `git diff --check` 通過。

瀏覽器從 `http://localhost:5180` 呼叫 eatGoMap 8790 時發現共用 Worker 未處理 CORS OPTIONS，正式 POST 尚未進入後端。共用 API Worker 已補上預檢及成功／錯誤回應的 `Access-Control-Allow-Origin`、允許標頭、方法與 `Vary: Origin`；chatCore 專用 Worker 原有 CORS 流程不變。

以 `Origin: http://localhost:5180` 實測 OPTIONS 回 HTTP 204，允許 `Content-Type` 與 `X-Project`；匿名 POST 回 HTTP 200 並保存第三份 40 bytes 的 CORS smoke 備份。Worker 相關測試再次 9/9 通過。

整包備份格式依使用者決定升級為可讀 v2 單一 JSON：頂層直接呈現 `format`、`version`、`project`、`exportedAt`、`databases`，一般 Object／Array 與紀錄值保持原樣，只有特殊 structured-clone 型別和共享／循環引用使用局部 `$moducore` 標記。還原端自動辨識並相容既有 `codec: 1` v1 備份。

驗證：legacy codec、v2 可讀格式、特殊型別／共享與循環引用、跨資料庫覆蓋及失敗回滾共 4/4 Node 測試通過；eatGoMap Cloudflare Build 93 modules 成功，本次檔案範圍 `git diff --check` 通過。既有已上傳 v1 檔案不改寫，新上傳才使用 v2。

依使用者進一步要求新增 `IdbBox mode="data"`：eatGoMap 由 Project 設定宣告 `map-home / places`，只保留具有有效後端數字 `id`、`google_place_id`、`category` 的新版紀錄，直接輸出 Place 物件根層陣列；平台的 database/store/key/revision/value/data 包裝不會上傳。Project mapping 固定輸出合作方欄位，從 camelCase／舊名稱注入同義資料，缺值保留 `null`，`is_archived` 預設 `false`，並將 `map_details`、`google_details`、`details` 或舊地圖欄位正規化為 `map_details`。此模式只提供資料上傳，不宣稱可還原完整 IndexedDB；原 `mode="backup"` 保留完整備份。

依實際 payload 複查，送出時若 `custom_name`、`custom_address`、`custom_phone`、`latitude`、`longitude` 為空，會分別由 `map_details` 的 name、address、phone、coordinates.lat/lng 回填；`map_details` 本身仍保留。此回填只存在上傳 payload，不改寫 IndexedDB 或合作方 API 主紀錄。

精簡匯出、v2／legacy codec、特殊型別與跨資料庫回滾測試合計 5/5 通過；欄位 mapping 後 eatGoMap Cloudflare Build 95 modules 成功，本次檔案範圍 `git diff --check` 通過。真實瀏覽器需重新整理 5180 後再上傳，既有後端版本不會被自動改寫。

驗證：`node --test scripts/test-indexeddb-archive.mjs` 3/3 通過；chatCore 與 eatGoMap Cloudflare Build 分別成功（106／93 modules transformed）；本次檔案範圍的 `git diff --check` 通過。全工作樹檢查另被 eatGoMap 頁面三行既有行尾空白阻擋，本次未覆蓋該使用者修改。合規複查：URL 只控制元件的 API transport endpoint，外部 class 只控制最外層觸發按鈕；備份資料仍由 Project／tenant 範圍的 Container Service 收集，Bearer Token 與 `X-Project` 仍由平台 HTTP 能力附加，未改變 Module、Store、Storage 或後端資料隔離責任。未執行真實跨網域瀏覽器上傳，目標 Worker 仍須配置 CORS、有效 Session 驗證及 `IDB_BACKUPS` binding；本次未部署、未 Commit／Push。

後續部署 Gate 已清除 eatGoMap 頁面行尾空白，並補上 Staging 同源端點及合作方 token 驗證，取代上一段「尚未部署」狀態。最終驗證為 Worker 87/87、前端 API 4/4、project-b Auth 11/11、IndexedDB archive 4/4，eatGoMap／chatCore Cloudflare Build 與 eatGoMap Wrangler dry-run 均成功；`git diff --check` 通過。依 World Boundaries 2、3、8 與 API Rules 複查，備份仍按 `PROJECT_ID`／`X-Project` 隔離，資料經 Container Service 與 API 交換，公開 eatGoMap Worker 只接受合作方 `/me` 驗證成功的 Bearer Token，本機匿名例外不適用公開網域。

eatGoMap Staging v0.1.20 已發布：功能 Commit `0b9ebb8c325a8e3d292cb7a95a5ec102059d2366`、Tag `dep_eatgomap_v0.1.20`、GitHub Actions Run `46811069358` 全部成功；Cloudflare Version ID 為 `5be241fd-6a13-4e08-bb5f-f7e537410650`，GitHub Deployment 為 `8216752852`。Workflow 完成 Build、Worker 測試、D1 相容／Migration、Worker／Static Assets 部署、公開 health、收藏 API Smoke、Release ZIP／manifest／checksum 與 Deployment 紀錄。線上 `/api/health` 回報 database ok；未帶 token 的 `/api/idb-backups` HTTP 401，Julie 臨時合作方 token 可 HTTP 200 讀取備份清單且測試後已撤銷，未寫入遠端備份資料。Staging：https://eatgomap-staging.takoson68.workers.dev/ 。

eatGoMap Staging v0.1.21 已發布：功能 Commit `c8a20ad9c6841beaadfc31bf162d5d558bbd48ae`、Tag `dep_eatgomap_v0.1.21`、GitHub Actions Run `46832249061` 全部成功；Cloudflare Version ID 為 `7841fd35-169e-4337-9a13-855296ec0b14`，GitHub Deployment 為 `8219416674`。Workflow 完成 Build、前端 API 與 Worker 測試、D1 相容／Migration、Worker／Static Assets 部署、公開 health、收藏 API Smoke、Release ZIP／manifest／checksum 與 Deployment 紀錄。線上首頁 HTTP 200、`/api/health` 回報 database ok、bundle 包含 `mode="data"` 精簡上傳；帶 `X-Project: eatGoMap` 但未登入的 `/api/idb-backups` 正確回 HTTP 401，本次未建立遠端備份資料。Staging：https://eatgomap-staging.takoson68.workers.dev/ 。

## 2026-12-01 eatGoMap 今日收尾摘要與後續

今日已完成合作方 Auth 與共同收藏主流程：Tako／Julie 登入、登入狀態恢復與登出已接上 `/users`、`/auth/tokens`、`/me`、`/auth/token`；登入後會先取得全部 `/places` 分頁，再初始化地圖。共同收藏的查詢、新增、單筆讀取、編輯與刪除均改走合作方 Place API，前端不再引用舊 `/api/eatgomap/favorites`。401 失效登入、CORS、分類與篩選、重複收藏及不存在資源等主要成功／錯誤流程均已實測，測試資料與 token 已清理。

IndexedDB 已改成後端 Place 主紀錄：以後端 `id` 作為本機 key，保存 `google_place_id`、`category`、`custom_*`、`latitude`、`longitude`、`created_by` 與 timestamps；Google Places 取得的名稱、地址、電話、座標及快取狀態只放入 `google_details`。已修正 reactive Proxy 導致的 `DataCloneError`，並完成登入載入四筆收藏、新增台北 101 收藏、Tako 編輯共同欄位、Julie 讀回及清理資料的瀏覽器 E2E。

收藏卡片已支援共同自訂名稱、地址、電話、備註、評分及分類編輯；分類畫面統一為「美食／景點」，後端值維持 `food`／`attraction`。「旅遊日誌」名稱維持不變，留言／日誌區保留畫面並以半透明遮罩顯示「下一版開啟功能」。功能已依序發布 eatGoMap Staging v0.1.17、v0.1.18、v0.1.19，線上畫面、health 與 Console 驗證通過。

同日已整理平台全部待提交變更，與最新 `origin/world-oop` rebase 後以 Commit `51754d5cae87942c824d15bdb7316d6e0f8cdd7a`（`feat - 整合跨專案平台能力與文件`）推送至 `world-oop`。推送前修正 Worker Miniflare 模組清單，Worker 85/85、前端 API 3/3、project-b Auth 11/11、IndexedDB archive 3/3 通過；project-b、dineCore、flowCenter、chatCore、eatGoMap Cloudflare Build 均成功。推送完成時本機與遠端 SHA 一致且工作樹乾淨。
後續依優先順序處理：

1. 等合作方部署 Check-in route；目前 `GET／POST /check-ins` 為 HTTP 404。部署後續測清單、單筆、新增、PATCH、DELETE、`place_id` 篩選及兩位使用者的 403 權限，確認契約後再建立前端 client。
2. 等後端確認 `latitude`／`longitude` 契約，再決定是否把 Google 座標注入後端欄位；定案前只保存 API 回傳值，Google 座標留在 `google_details`。
3. 規劃下一版留言、照片與日誌資料模型及 API；在後端契約可用前，維持目前遮罩，不建立假持久化流程。
4. 補強 Google Place 詳情失敗處理，包括手動重查、無效 Place ID 修正與清楚的失敗狀態；目前已有一筆既有 Place ID 連續查詢失敗。
5. `world.iDB` 整包備份尚未部署；後續需做真實瀏覽器的跨資料庫備份／還原、中斷回復及多分頁驗收。project-b、dineCore、flowCenter 的 World／Router 修復亦待補實際瀏覽器角色切換驗收。

## 2026-12-01 eatGoMap 合作方 Place 與 IndexedDB 資料格式

共同收藏本機資料已改為後端 Place 主紀錄：IndexedDB `map-home/places` 以後端整數 `id` 的字串形式作為記錄 key，資料保留 `google_place_id`、`category`、`custom_*`、`latitude`、`longitude`、`created_by`、打卡數及 timestamps。Google Places 取得的名稱、地址、電話、座標與快取狀態集中在 `google_details`，不覆蓋後端欄位；後端尚未定案的 `latitude`／`longitude` 只保存 API 回傳值，不由 Google 座標自行注入。讀取 `GET /places` 時會用 `google_place_id` 尋找舊版 IndexedDB／Storage 快取補入 `google_details`，不刪除舊紀錄。頁面收藏判斷改用 `google_place_id`，清單選取、移除與詳情更新使用後端 `id`。

2026-12-01 已用 Julie 完成合作方 API live smoke：登入與 `/me` 分別 HTTP 201／200；`GET /places` HTTP 200；首次 `POST /places` HTTP 201，相同 `google_place_id` 重複送出 HTTP 200 並回傳同一後端 `id`；`GET /places/{id}` HTTP 200；`DELETE /places/{id}` HTTP 204，刪除後清單不再包含測試資料。接續由 Julie／Tako 驗證 `PATCH /places/{id}`：五個 `custom_*` 均可部分更新，`null` 可清除，兩人可讀寫同一筆；`category: "travel"` 會 HTTP 422，合法後端值為 `food`／`attraction`。前端收藏編輯表單已改為 PATCH 名稱、地址、電話、共同備註與共同評分，成功後才同步 IndexedDB。所有 smoke 測試資料均已清理、token 均已撤銷。另觀察到分頁 envelope 內 URL 使用 `http://`，已記入 `PARTNER_API_TEST_MAP.md`。

同日曾恢復 eatGoMap 本機 HTTPS GPS 測試入口：目前區網 IP 為 `192.168.50.44`，沿用 Mac Keychain 已信任的 eatGoMap 本機 CA 重簽包含該 IP、127.0.0.1 與 localhost 的伺服器憑證。因 `5174` 已被另一個普通 HTTP Vite 服務占用，曾以 `https://192.168.50.44:5175/` 啟動並確認 TLS、首頁與 Project 身分；但 worktree 缺少 Google Maps Key，且使用者的 Key 有網域限制，因此已依指示關閉 5175 HTTPS 服務，`platform/frontend/.env` 恢復為原本的 `chatCore`。憑證保留在 Git 忽略目錄，未修改 Google Cloud 設定。

接續探測 Check-in Production API：Julie 建立臨時 Place 後，以合法 `backfill` payload 呼叫 `POST /check-ins`，以及呼叫 `GET /check-ins`、`GET /check-ins?place_id={id}&page=1`，三者皆 HTTP 404，訊息為 `The route api/v1/check-ins could not be found.`。因無法取得 Check-in id，單筆、PATCH、DELETE 與其他使用者 403 權限尚不能驗證，前端不先建立假 Check-in client。臨時 Place 已刪除，Julie／Tako token 均撤銷，無測試資料殘留。等待後端部署 route 後再續測。

Place API 後續實測亦完成：`category=food|attraction`、`created_by`、`check_in_status=checked|unchecked`、組合條件與 page 1 均 HTTP 200；非法 category、created_by、check_in_status、page 0 皆 HTTP 422 並回欄位 errors；不存在 Place 的 GET／PATCH／DELETE 均 HTTP 404；POST 缺必要欄位為 HTTP 422。兩筆 Julie／Tako 測試 Place 已刪除，token 已撤銷，清單恢復為空。正式前端收藏已完全使用合作方 `/api/v1/places`，不再呼叫 `/api/eatgomap/favorites`；`listFavorites()` 並改為依 `meta.last_page` 自行請求全部頁面，不跟隨後端回應內的 `http://` links。平台 Worker 的舊 route 僅保留舊部署／回退相容，沒有前端引用。

合作方跨網域 CORS 亦完成驗證：eatGoMap Staging 與 `http://localhost:5180` 對登入及 Place GET／POST／PATCH／DELETE 所需 OPTIONS 均 HTTP 204，允許 Authorization 與 Content-Type；實際以 Staging Origin 完成登入 201、受保護清單 200、新增 201、刪除 204、撤銷 204，每個 response 均有 `Access-Control-Allow-Origin: *`。測試 Place 與 token 已清理。前端可直接呼叫 Render `/api/v1`，不需要舊 localhost／Worker proxy；CORS 現況為全來源，不是網域 allowlist。

登入資料流已明確解耦地圖：新登入、切換 Tako／Julie、或重開頁面還原有效 token 後，都先強制呼叫 `GET /places` 載入全部共同收藏頁面，再初始化 Google Map。即使缺少 Maps Key 或地圖載入失敗，收藏 Store 的 force hydrate 會將同步狀態切回 loading，並保留同一時間只執行一組 hydration promise，避免重複請求。

使用者瀏覽器曾仍呼叫舊 `/api/eatgomap/favorites`，查明 `localhost:5180` 當時由 `/Users/zhangyu/Desktop/mytemp/moducore_platform` 的 `world-oop` 舊 checkout 提供，並非目前 Codex worktree；不是瀏覽器 cache。依使用者指示已改由目前 worktree 重新啟動同一個 `http://localhost:5180/`，沿用舊 checkout 本機 `.env.local` 的 Maps 環境變數但未複製或輸出金鑰。現行 PID 60135 的 cwd 為本 worktree `platform/frontend`，Project 確認為 eatGoMap，實際 served `favoritesApi.js` 只包含合作方 `/api/v1/places` 與多頁載入，不含舊收藏 endpoint。

瀏覽器登入後成功取得 4 筆後端 Place，但 Google 詳情初次寫入 IndexedDB 發生 `DataCloneError`：後端 `created_by` 進入 Vue Store 後成為 reactive Proxy，更新 `google_details` 時把該 Proxy 一起傳給 `IDBObjectStore.put()`，無法 structured clone。`normalizePlaceRecord()` 已將 `created_by` 收斂成只含 `id`、`display_name`、`avatar_code` 的純物件；頁面亦改為在手動更新失敗時顯示已遮蔽 API Key 的精確錯因。eatGoMap Cloudflare build 78 modules 通過。瀏覽器完整重載後，4 筆收藏均成功顯示 Google 名稱、地址與可用電話，地圖亦顯示四個具名收藏 Marker，證明 Google Details 已寫入 IndexedDB 並由 UI 讀回；未新增、修改或刪除後端收藏。

前端新增收藏 E2E 亦通過：Tako 於 Google Places 搜尋「台北101」，選取台北101購物中心後按收藏，畫面提示成功、Badge 4→5、地圖新增 Marker，收藏頁立即顯示名稱、地址與電話，確認 `POST /places`、後端 Place id、Google details、IndexedDB 與 UI 串接完整。測試完成後以原四筆 Google Place ID 白名單精確辨識唯一新增 Place id 12 並 HTTP 204 刪除，另撤銷清理 token；瀏覽器重載後清單與 Badge 恢復 4，原收藏完整，Console 無 error／warning。

共同自訂欄位前端 E2E 通過：恢復台北101 Place id 12 後，Tako 由收藏編輯表單 PATCH 自訂名稱、地址、電話、共同評分 4.5 與共同備註，UI 立即顯示；Julie 使用獨立 token GET 同一 Place，五欄逐一相符，確認兩人共享。清理時先由 Julie PATCH 五欄為 `null` 並驗證全部清除，再 DELETE Place、撤銷 token；瀏覽器重載後恢復原四筆且 Console 無錯。另確認 soft-delete 恢復會保留原 category：即使 POST 傳 attraction，id 12 仍回原本 food。

Auth 錯誤流程已於 2026-12-01 複測：無 token、亂碼 token、撤銷後 token 對 `/me` 與 `/places` 均正確回 HTTP 401 `Unauthenticated.`，有效 token 則 HTTP 200；11 月 30 日的 500 問題已由後端修正。前端 `partnerApi` 現在保留 HTTP status：`getPartnerMe()` 收到 401 會清除 localStorage token 並回傳未登入，`revokePartnerToken()` 對 401 視同已登出且仍清除 token，避免失效 session 卡住重新登入；favorites API error 亦保留 status／payload。測試 token 已撤銷，未動收藏資料。

Project 現行文件已完成收斂：新增 accepted 決策 `D009_partner_place_api.md`，明定合作方 Place API、後端 id IndexedDB 主紀錄、`google_details` 與共同 `custom_*` 邊界；`index.md`、`PROJECT_CONTEXT.md`、`docs/index.md`、`PROJECT_BRIEF.md`、`MAP_HOME_PROTOTYPE.md`、Module／API 入口與 `project.config.js` 已同步改為目前實作。D006–D008 與舊 Worker／D1 說明保留為已被取代的歷史紀錄，不再作為現行資料來源。`VITE_PROJECT=eatGoMap npm run build:cloudflare -- --outDir /tmp/eatgomap-doc-reconcile` 成功（78 modules），`git diff --check` 通過；其後已依下段發布 v0.1.17。

eatGoMap Staging v0.1.17 已發布：功能 Commit `c7f496905ae2115c5da0eb0a23b75da3c9d1cfdf`、Tag `dep_eatgomap_v0.1.17`、GitHub Actions Run `46597197625` 全部成功。Workflow 完成獨立前端建置、API token 傳輸測試、Worker 82/82、D1 Schema 相容檢查與 Migration、Worker／Static Assets 部署、公開 health、舊收藏 API persistence Smoke、不可變 Release 三資產與 Deployment 紀錄；Cloudflare Version ID 為 `bc11dec4-5a57-4241-a565-0113311925ea`。線上 bundle 已確認包含合作方 `https://eat-travel-map-api.onrender.com/api/v1` 與 `/places`；`/api/health` 回傳 database ok。真實瀏覽器以 Tako 登入後成功載入 4 筆共同收藏、Google 地圖與三筆具名地點詳情，日誌未開放畫面保留，Console 無 error／warning。網址：https://eatgomap-staging.takoson68.workers.dev/ 。第四筆既有 Place ID 的 Google 詳情先前已連續失敗兩次，UI 正確顯示停止自動查詢；這是既有資料狀態，不影響合作方收藏清單載入。

收藏卡片已增加分類顯示與編輯選項：點擊名稱後可在「美食／旅遊」間切換，分別以 `food`／`attraction` 連同其他共同欄位送至 `PATCH /places/{id}`；成功回應才更新 Store 與 IndexedDB。前端會拒絕兩者以外的分類值。eatGoMap Cloudflare build 78 modules、前端 API token transport 3/3、`git diff --check` 與本機瀏覽器表單回填／兩選項顯示均通過；使用者已授權發布 v0.1.18。

eatGoMap Staging v0.1.18 已發布：功能 Commit `a29f714200ce4dd136bf37dfde83d485241ded6e`、Tag `dep_eatgomap_v0.1.18`、GitHub Actions Run `46598908957` 全部成功；Cloudflare Version ID 為 `5850f6d5-f40b-4562-9000-5f582a256eb2`。Workflow 完成 Worker 82/82、D1 相容／Migration、遠端 Smoke、Release 三資產與 Deployment `8189195535`。部署前以臨時 Place 實測 `food → attraction` PATCH HTTP 200，Place 與 token 均已清理。線上瀏覽器確認五筆收藏均顯示分類，編輯表單正確回填並提供「美食／旅遊」兩選項，Console 無 error／warning；`/api/health` 回傳 database ok。網址：https://eatgomap-staging.takoson68.workers.dev/ 。

收藏分類的前端用語已由「旅遊」調整為「景點」：地圖篩選、圖例、收藏卡片與編輯下拉選單統一顯示「美食／景點」，後端契約值仍維持 `food`／`attraction`；「旅遊日誌」與旅程概念不變。內部篩選 mode 亦由 `travel` 收斂為 `attraction`，避免 UI 名稱被誤送至 API。eatGoMap Cloudflare build 78 modules、API token transport 3/3、`git diff --check` 與本機瀏覽器畫面均通過；其後已依下段發布 v0.1.19。

eatGoMap Staging v0.1.19 已發布：功能 Commit `45fee97d1b156d7e74552010e9e68b7f4657044c`、Tag `dep_eatgomap_v0.1.19`、GitHub Actions Run `46600540761` 全部成功；Cloudflare Version ID 為 `9fbab502-84de-412a-925d-9cac307e6cf6`，GitHub Deployment 為 `8189406896`。Workflow 完成 Worker 測試、D1 相容／Migration、遠端 Smoke 與 Release 三資產。線上瀏覽器確認地圖篩選、圖例及收藏編輯下拉選單均顯示「景點」，「旅遊日誌」維持原名，Console 無 error／warning；`/api/health` 回傳 database ok。網址：https://eatgomap-staging.takoson68.workers.dev/ 。

## 2026-12-01 eatGoMap 合作方 API 契約與假資料比對

依使用者提供的《Eat Travel Map API v1 契約草案》與目前前端程式完成第一輪盤點，報告位於 [`2026-12-01_eatgomap_partner_api_mock_data_comparison.md`](./_reports/2026-12-01_eatgomap_partner_api_mock_data_comparison.md)，端點測試地圖已補上契約端點清單。契約涵蓋登入、共同收藏／共同 `custom_note`、文字 check-in／個人評分與 comment；獨立留言串、照片及 Trip 不在 MVP。除四個登入端點外，其餘契約端點都尚未實測。撤銷或缺少 token 時 `GET /me` 實際 HTTP 500，草案預期 401。

此段盤點時的「尚未接合作方 API」現況已由上方 2026-12-01 最新紀錄取代：登入 token、Place CRUD、分頁、前端 Place／IndexedDB mapping、Google details、新增收藏與 `PATCH custom_*` 均已完成 live API／瀏覽器驗收；重複收藏實際採 HTTP 200 回傳既有 Place。尚未完成的是未部署的 Check-in route、留言與其他下一階段功能；共享欄位已由 Tako 寫入、Julie token 讀回驗證。

## 2026-11-30 eatGoMap 合作方 API 測試地圖起始紀錄

新增 [`PARTNER_API_TEST_MAP.md`](../platform/frontend/projects/eatGoMap/docs/PARTNER_API_TEST_MAP.md)，以單一 Project 文件累積合作方 API 網址、逐端點測試流程、實際狀態碼及待確認事項，並已登錄於 eatGoMap `docs/index.md`。首輪驗證 `GET /users`、`POST /auth/tokens`、有效 token `GET /me`、`DELETE /auth/token`；建立與查詢成功，撤銷成功。撤銷後與無 token 的 `GET /me` 均回 HTTP 500，非預期 HTTP 401，Render request ID 已記錄，供後端追查。測試 token 已撤銷，文件不保存 token。後續每測完端點就更新此測試地圖，直到完成 API 範圍盤點。

## 2026-11-30 world.iDB 整包備份

新增 Project 層級 IndexedDB 整包備份能力：頁面可透過 `world.iDB.Box` 使用共用元件；資料收集、上傳與恢復由 Container Service 及平台 Store 管理。固定 `/api/idb-backups` 經登入驗證後交由 Project 專屬 SQLite Durable Object，備份按 Project 隔離並記錄上傳者；單份上限 16 MiB，分塊完成後才公開。還原具本機日誌、跨資料庫失敗回復及 Object Store 結構處理，chatCore 兩頁已接入，原聊天快照 API 保留。

此能力尚未部署遠端；真實瀏覽器跨庫中斷恢復仍待驗收。Node 測試涵蓋編碼、跨庫覆蓋、回滾、分塊儲存、Project／Session 邊界，chatCore／eatGoMap 建置與 Worker dry-run 已通過。依 World Boundaries 2、3、8 與 API／Engineering 規則複查，服務由 Container 註冊、World 公開，元件由共用入口載入，API 依驗證身分與 Project 隔離。

## 2026-11-30 共用元件入口與 eatGoMap 文件校正

新增 `src/components/index.js` 作為共用元件程式入口，chatCore 備份頁改由該入口引用，並補齊 `LoginButton` Sass 預設色。同步校正 eatGoMap Project 入口與來源登錄，讓 `layout/`、`modules/`、`styles/`、Google Maps／Places、收藏與 IndexedDB 現況對應實際程式；此為 2026-11-30 的歷史校正，現行 API 與資料流以上方 2026-12-01 紀錄及 D009 為準。

## 2026-11-23 World 邊界修復與稽核

完成平台 World 規則稽核及第一、二批修復：Module Discovery／Reset 生命週期、project-b 與 dineCore 的跨模組能力取得、project-b／dineCore／flowCenter 的 Router 權限裁決均回到 World、Container、Module 與 Layout 的既定責任層。詳細證據保存於 [`2026-11-23_world-compliance-audit.md`](./_reports/2026-11-23_world-compliance-audit.md)。相關 Node 測試、Project Auth／API 測試、Cloudflare Build、記憶體 Router 整合與差異檢查通過；真實瀏覽器角色切換與後端整合仍屬待驗證範圍。

## 2026-11-23 AI 工程結案門檻

更新 `AI_WORKFLOW.md`、`AGENTS.md` 與操作導引，明訂每次工程任務的 World 憲法／Engineering 合規複查、偏離修正、重新驗證與停止點紀錄；Engineering Changelog 已登錄。此批變更未修改 World 定義，文件路徑、章節連結與差異檢查通過。

## 2026-11-19 yi-ly 詳細問事 AI 成篇 Prompt Staging v0.1.10

外部 AI 交接 Prompt 改為要求最終輸出一篇前後連貫、可直接閱讀的完整問事文章：以主問題起筆，依緣起、當下、趨勢建立敘事脈絡，再將三首林辭的延續、轉折、呼應或矛盾與整體梅花易數融入同一條分析線，最後綜合補充變數、注意條件與可行方向。Prompt 明確禁止只做條列摘要或四份互不相連的解釋，也禁止為了成篇而勉強串連資料；結果頁本身維持原始資料呈現。

前端 v0.1.10 建置、API transport 3/3、Worker 82/82 及 yi-ly Worker dry-run 均通過。程式 Commit `398bdd27e0dd6fe02b2eb408b32e1e18bcebf1b4`、Tag `dep_yi-ly_v0.1.10` 已推送；GitHub Actions `44487446801` 成功完成 D1 相容檢查、Migration、語料 Seed、部署、公開 API Smoke、Release 發布與 Deployment 紀錄。線上 bundle `index-CWIT1hQA.js` 已確認包含 `v0.1.10`、「請 AI 整合成篇」及完整文章要求；`/api/health` 回報 Worker／D1 正常。Release ZIP、manifest、checksum 均已發布。Staging：https://yi-ly-staging.takoson68.workers.dev 。工作樹原有 `platform/frontend/.env` 修改未納入部署。

## 2026-11-19 yi-ly 詳細問事自訂變數 Tag Staging v0.1.9

詳細問事「其他」變數改為可重複加入的自訂 Tag：輸入短名稱後按「加入標籤」或 Enter，會顯示為可移除的已選 Tag，並可繼續加入清單中沒有的不同變數；內建與自訂 Tag 合計維持最多五項。

前端 v0.1.9 建置、API transport 3/3、Worker 82/82 及 yi-ly Worker dry-run 均通過。程式 Commit `1da4bdeee181439e27eb182efd24f195597fc95a`、Tag `dep_yi-ly_v0.1.9` 已推送；GitHub Actions `44485991106` 成功完成 D1 相容檢查、Migration、語料 Seed、部署、公開 API Smoke、Release 發布與 Deployment 紀錄。線上 bundle `index-DDXz3vpg.js` 已確認包含 `v0.1.9` 與「加入標籤」；`/api/health` 回報 Worker／D1 正常。Release ZIP、manifest、checksum 均已發布。Staging：https://yi-ly-staging.takoson68.workers.dev 。工作樹原有 `platform/frontend/.env` 修改未納入部署。

## 2026-11-19 yi-ly 詳細問事 Staging v0.1.8

金錢卦的起卦方式列已在「時機取數」後新增「詳細問事」，進入後視為內頁，不再重複顯示上層金錢卦／梅花易數按鈕。詳細問事依序收集緣起、當下、趨勢三次完整起卦原始輸入，確認前不揭示結果；每一階段六爻完成後停留於完成畫面，由使用者按「開始下一階段」才繼續。時機取數會直接進入下一階段倒數，不返回設定頁；手動三錢則直接開啟下一階段六爻輸入。使用者可依問題分類勾選最多五個相關變數 Tag，或以「其他」加入短名稱。三步完成後按「確認此次詳細問事」，該刻即為整體梅花易數起卦時間，系統才一次查詢並顯示三首《焦氏易林》林辭、梅花總勢與可複製給外部 AI 的受限 Context。Tag 只表示因素相關，不推定實際方向。詳細問事本機歷史保存尚未實作。

前端 v0.1.8 建置、API transport 3/3、Worker 82/82 及 yi-ly Worker dry-run 均通過。程式 Commit `d27c274d6f681d1e781e993e0a9b818052369f20`、Tag `dep_yi-ly_v0.1.8` 已推送；GitHub Actions `44484017094` 成功完成 D1 相容檢查、Migration、語料 Seed、部署、公開 API Smoke、Release 發布與 Deployment 紀錄。線上首頁及 bundle `index-DClAUk0f.js` HTTP 200，已確認包含 `v0.1.8`、詳細問事與補充變數；`/api/health` 回報 Worker／D1 正常。Release ZIP、manifest、checksum 均已發布。Staging：https://yi-ly-staging.takoson68.workers.dev 。工作樹原有 `platform/frontend/.env` 修改未納入部署。

## 2026-11-19 yi-ly 三時問事方向確認（尚未實作）

使用者確認下一個多步驟卜問方向為「三時問事」，用於背景與發展較複雜的事情。一次 ConsultationSession 固定分為緣起、當下、趨勢三步，每一步獨立完成起卦並取得完整本卦／之卦及一首《焦氏易林》林辭；三步完成後才一起揭示、分步閱讀並形成總結。此為本站設計的卜問結構，不宣稱古法；趨勢不等於必然未來。詳細問事另可選配補充變數：依問題分類提供 Tag 讓使用者直接勾選，最後只有「其他」短文字欄，不要求撰寫原因；Tag 只表示相關因素，不得推定方向或具體事實。主問題、三步原始輸入及 Tag 完成後，使用者必須按下「確認此次詳細問事」，系統才鎖定資料、以該刻計算整體梅花易數，並一次揭示三首林辭與整體結果；確認後若要修改須重新開始整次問事。已更新 D003、卜法分類與需求規格，尚未開始 UI、資料模型或流程實作。

## 2026-11-19 yi-ly 版本標籤位置調整（尚未部署）

金錢卦與梅花易數 Header 的版本標籤已由 Logo 後方移至「易占」標題正後方，兩者共用同一列排列樣式。`VITE_PROJECT=yi-ly npm run build:cloudflare` 通過。尚未 Commit／Push／部署；工作樹原有 `platform/frontend/.env` 修改不屬本次。

## 2026-11-18 yi-ly 梅花易數 AI 交接與 UI Staging v0.1.7

梅花易數結果頁新增「複製梅花易數結果，貼到外部 AI 詢問」，整合問題、分類、起卦時間與時區、年月日時取數、本卦／互卦／變卦、動爻、體用五行關係、《周易》原文及來源。複製引言採用使用者提供的五段定稿；相同作品與版本的來源只列一次，不同卦頁連結合併同列。經文未載入時仍可複製卦象資料並註明缺文，自動複製受限時提供手動選取文字；不呼叫站內 AI。同步將提問 textarea 改成明確紙色輸入欄，並把版本標籤移到 Logo 後方。`MEIHUA_METHOD_SPEC.md` 已補交接範圍與邊界。

`VITE_PROJECT=yi-ly npm run build:cloudflare` 通過。Commit `bf1225443cb2d0098956409b173efa1e092cc85c`、Tag `dep_yi-ly_v0.1.7` 已推送；GitHub Actions `44276232847` 成功，Build、Worker 測試、D1 Migration／語料 Seed、部署、公開 API Smoke 與 Release 資產發布均通過。Staging 首頁與 JS bundle HTTP 200，已確認 bundle 含 `v0.1.7` 及使用者定稿 prompt；`/api/health` 回報資料庫正常。網址：https://yi-ly-staging.takoson68.workers.dev 。本機 `platform/frontend/.env` 未納入部署。

使用者回報本機經文 API 500。查明 5181 前端有啟動，但其代理目標 `127.0.0.1:8787` 的 Yi-Ly Worker 未啟動。已啟動 `wrangler.yi-ly-local.jsonc` Worker；問題中的 `011101 → 111101` API 直連與 Vite 代理目前均 HTTP 200。

## 2026-11-18 yi-ly 提問欄位辨識度調整（已部署於 v0.1.7）

金錢卦與梅花易數共用的「今日所問」textarea 改為紙色填寫區，增加完整細框、內距、文字游標、hover 提示及硃砂色鍵盤聚焦狀態，讓可輸入區域更明確。保留既有文字與提問流程。`VITE_PROJECT=yi-ly npm run build:cloudflare` 通過；尚未 Commit／Push／部署。工作樹原有 `platform/frontend/.env` 修改不屬本次。

依使用者補充，已將金錢卦與梅花易數頁面的版本標籤移到 Logo 正後方；金錢卦歷史按鈕留在 Header 右側。調整後 Build 通過，已隨 v0.1.7 部署。

## 2026-11-18 yi-ly 梅花易數方法規格草案

新增 `platform/frontend/projects/yi-ly/docs/MEIHUA_METHOD_SPEC.md`，將梅花易數定位為獨立起卦／解讀方法，共用既有《周易》語料但不混入金錢卦或《焦氏易林》詩籤。草案聚焦年月日時起卦，已用易學網「觀梅占」「牡丹占」核對取數、本卦、動爻與變卦；並補明一般互卦位置、乾坤無互例外及體用判定。新增 `lunar-javascript` 1.7.8 曆法轉換依賴與梅花計算服務，按記錄的產品慣例轉換本地時區、年支、農曆月日與時支；邊界案例尚待逐項驗證。卜法 UI 現採同層 `modules/casting/methods/coin/`、`methods/meihua/`，各含 `index.vue` 與專屬計算服務；`pages/index.vue` 整合切換，語料查詢 API 留在 casting 層。方法選擇位於 logo 列下方，按鈕只顯示方法名稱；兩種卜法各自在選擇器下方顯示適用方向與提問例句。梅花時間欄位另說明選擇實際起卦時刻、非事件預計發生時間，並解釋其用於年月日時取上卦、下卦與動爻。近期 UI 調整將方法切換改為朱砂紅藥丸、分類選中改為墨色、起卦主按鈕加古銅金細邊；使用者確認滿意的「起卦」圓相保持原樣。梅花頁呈現時間取數、本卦／變卦／互卦、體用及共用《周易》經文。此為可建置的初版切片，來源 Gate、日期邊界核驗、完整解讀、歷史保存與 AI 複製仍待後續。草案來源方向仍待確認，未核准整套方法發布。Staging 已部署 yi-ly v0.1.6：Commit b4bd273、Tag dep_yi-ly_v0.1.6、Workflow 44272179713 全部成功。Cloudflare Build、API 測試 3/3、Worker 測試 82/82、Worker dry-run、遠端 Migration／語料 seed 及公開端點 Smoke 均通過；Release ZIP、manifest、checksum 已發布。線上首頁與 bundle HTTP 200，bundle 確認含 v0.1.6、金錢卦及梅花易數。網址：https://yi-ly-staging.takoson68.workers.dev 。梅花方法來源及曆法邊界 Gate 仍待後續核驗；本機 .env 修改未納入部署。

## 2026-11-18 yi-ly 首頁顯示發佈版本（尚未部署）

首頁頂部新增版本標籤，Staging 由 Workflow 注入的 `VITE_RELEASE_VERSION` 顯示 `vX.Y.Z`，本機建置顯示「本機版」。一般 Yi-Ly build 通過；再以 `VITE_RELEASE_VERSION=0.1.6` 建置並確認 bundle 含 `v0.1.6`。未 Commit／Push／部署。工作樹既有 `platform/frontend/.env` 修改不屬本次。

## 2026-11-18 yi-ly 本機歷史管理與卦象回看 Staging v0.1.5

按「重新起卦」會清空問題、重設分類與六爻，保留目前選擇的起卦方式。歷史新增搜尋、改名、多選刪除、版本化 JSON 匯出／匯入；匯入驗證格式並用新 ID 加入，不覆蓋原紀錄。歷史清單標示經文快照與語料版本，結果頁可回看六爻原始輸入及換算，來源區明確標示版本／署名／授權。已更新 Project 規格與入口。前端 build 通過。Commit `bebc02d`、Tag `dep_yi-ly_v0.1.5` 已推送；Workflow `44253349948` 成功，Worker 測試、Bundle、D1 相容／Migration／語料 seed、Worker 部署與公開 Smoke 通過。線上首頁載入 `index-DvLo3YTt.js`，確認含全部新功能；`/api/health` 回報資料庫正常。Release ZIP、manifest、checksum 已發布。Staging：https://yi-ly-staging.takoson68.workers.dev 。完整離線啟動仍未實作；本機 `platform/frontend/.env` 未納入。

## 2026-11-17 yi-ly 本機卦象保存修正 Staging v0.1.4

使用者回報保存卦象失敗，並確認歷史只需保存於前端裝置。查得保存按鈕原先要求經文 API 成功載入才可用，且 IndexedDB 寫入版本直接呼叫 `crypto.randomUUID()`，在部分區網 HTTP 瀏覽器可能不可用。已調整為卦象完成即可保存，經文可缺席並於重開後重試；IndexedDB revision 加入 `randomUUID`、`getRandomValues` 與時間／隨機值相容備援，保存錯誤顯示具體原因。`VITE_PROJECT=yi-ly npm run build:cloudflare` 通過。Commit `572a325`、Tag `dep_yi-ly_v0.1.4` 已推送；Workflow `44062136894` 成功，Worker 測試、D1 檢查、部署與 Smoke 通過。線上首頁載入 `index-BGaEvsk2.js` 且已確認包含修正，`/api/health` 顯示資料庫正常。保存責任仍為前端 IndexedDB，不新增後端寫入。Staging：https://yi-ly-staging.takoson68.workers.dev 。本機 `platform/frontend/.env` 未納入。

## 2026-11-17 yi-ly AI 解籤提示 Staging v0.1.3

複製給外部 AI 的提示已改為「逐句釋詞與意象 → 分析情勢與象徵 → 將詩意對照問題提出可能方向」，要求列出詩句依據、區分原文／字義／推論，並保留不確定性。Commit `ee52fa4b40f7b031d3d6108055c27f50d374c3c1`、Tag `dep_yi-ly_v0.1.3` 已推送；GitHub Actions `44057100849` 成功，Worker 測試、D1 檢查與部署 Smoke 通過。Release ZIP、manifest、checksum 已發布；線上首頁載入 `index-DQEc9bBF.js`，確認含新版提示，`/api/health` 顯示 Worker 與 D1 正常。Staging：https://yi-ly-staging.takoson68.workers.dev 。本機 `platform/frontend/.env` 修改未納入。

## 2026-11-17 yi-ly 紙墨 UI Staging v0.1.2

易占首頁完成緊湊比例與宣紙水墨視覺，起卦／倒數圓相改為由左下起筆逐段描繪；複製來源列會移除版本欄位中重複的來源名稱。同步將 Yi-Ly 加入 Tag 部署手冊。Commit `7aa69c97b746c43e4f116ef134c68a509bc32957`、Tag `dep_yi-ly_v0.1.2` 已推送；GitHub Actions `44055061517` 完成成功，前端 build、Worker 82 項測試、Worker dry-run、D1 相容檢查／migration／語料 seed、Staging Worker 部署與 Smoke 全部通過。Release ZIP、manifest、checksum 已發布。首頁載入 `index-BXInvZjj.js` 與 `style-MJksN1Fy.css`；`/api/health` 回傳 Worker／D1 正常。Staging：https://yi-ly-staging.takoson68.workers.dev 。本機 `platform/frontend/.env` 修改未納入部署提交。

## 2026-11-17 yi-ly Staging 首次發布與 UI 微調

新增獨立 `yi-ly-staging` Worker／D1 發布目標；遠端 D1（`b06bec43-9087-48d0-92f5-a7869e44d5c4`）已套用 Migration 並匯入來源語料。Seed 為 11 MB：64 卦、1,005 段卦頁原文、795 段傳文、4,096 首焦氏易林，142 個來源頁。Commit `1453951` 與 Tag `dep_yi-ly_v0.1.0` 已推送，Workflow `44045082761` 成功，公開首頁、D1 health、reading API 與 smoke 均通過。首次 smoke 在 Worker 資產傳播完成前遇到 HTTP 404；人工重跑後通過，後續發布流程已加入有限重試。最新版 UI 加入手機安全區、560px 內容最大寬度、左上「易」刷新按鈕、較清楚的提問／起卦視覺層級與鍵盤 focus 樣式；手機 390px 預覽及刷新操作確認正常，前端 build 通過。UI／smoke 重試修正已提交於 `5fb0404` 並以 `dep_yi-ly_v0.1.1` 部署；Workflow `44046027931` 成功。已再次確認首頁 HTML 200、`/about` 200、D1 health 正常、乾淨卦象查詢回傳井之升與對應易林詩辭；線上載入新版 CSS/JS。Staging 網址：https://yi-ly-staging.takoson68.workers.dev 。`.env` 未納入提交。

## 2026-11-17 yi-ly 第一版卜卦 UI 與唯讀經文查詢

已新增 `casting` Module：支援實體三錢六爻手動輸入及倒數後六鍵計時取數，完成本卦／之卦計算與結果呈現；核心經文及傳文由 Worker 唯讀 `/api/yijing/reading` 按卦畫查詢，附來源、版本、授權及機器整理聲明。傳文預設折疊；《焦氏易林》結果直接展開並置於「經文原文」前，只有使用者勾選才加入外部 AI 複製內容。卜卦歷史預設不保存，使用者透過保存按鈕明確寫入 World IndexedDB；首次保存需自行輸入名稱，之後預填最近一次使用者自訂名稱。Vite 開發代理已為 `yi-ly` 指向本機 Worker `127.0.0.1:8787`。驗證：前端 production build 成功；本機瀏覽器完成一次金錢卦及考變占切換檢視；未跑測試。剩餘：朱熹考變占二、四變原典核對、離線下載／啟用、簡明導讀及正式遠端 Worker/D1 部署。未 commit/push/deploy。

後續更新：結果頁已增加原文通覽／朱熹《易學啟蒙・考變占》切換。考變占依動爻數選取卦辭、爻辭或用九／用六；二變以上爻優先、四變以下爻優先依目前產品規則表實作，介面與決策文件均標示仍待原典例證核對。選擇的閱讀方式會寫入本機歷史並帶入外部 AI Context。以本機 D1 和瀏覽器完成一次六爻全動實際操作，手動輸入解析為第 1 卦乾之第 2 卦坤，唯讀 API 回應 200，切換考變占後顯示乾卦用九；前端 production build 成功。其他本站分析視角、離線流程與簡明導讀仍未完成。

使用者回饋後，《焦氏易林》詩辭調整為結果頁直接展開並置於「經文原文」上方；原文閱讀方式仍分開切換，詩辭只有勾選「複製時附帶此詩辭」才加入外部 AI Context。三錢按鈕改以「正／反」呈現，輔助文字說明正面 3 點、反面 2 點，技術值映射維持不變。這兩項 UI 調整已通過前端 production build。

2026-11-17 排除前端 `/api/yijing/reading` 500：前端 Vite 代理目標是 `127.0.0.1:8787`；重現時專用 Wrangler Worker 未啟動。啟動 `wrangler.yi-ly-local.jsonc` 後，同一組 `basePattern=011010&changedPattern=011000` 經 Worker 直連及 `192.168.50.113:5181` 前端代理均回 200，資料為井之升並含對應易林詩辭。目前本機 Worker 保持執行，使用者可重整頁面確認。已將雙終端啟動方式補入 `corpus/tools/index.md`。

已將外部 AI 交接收斂為「複製問題與《焦氏易林》詩籤」單一操作，複製模板只含使用者問題、詩籤原文、來源署名與權利聲明，以及要求 AI 不引用其他卦辭／傳文／術數並區分原文與推論的提示；不會自動開啟或送出到 AI。支援 Clipboard API 與區網 HTTP 下的相容複製備援；備援失敗時顯示可手動選取複製的全文。已同步更新產品需求與技術架構文件。

使用者指定預設起卦方式為「時機取數」；首頁初始狀態已切至六鍵計時，手動實體三錢仍可切換，重新起卦沿用目前方式。D003、需求規格與 Project 情境同步更新。

使用者改定歷史紀錄名稱：第一次保存留白並必須由使用者輸入，後續預填最近一筆 `nameOrigin=user` 的紀錄名稱；舊版系統預填 TAKO 的歷史不作為初次預填來源。前端 build 通過。使用者授權部署後，已新增 `yi-ly-staging` Staging 白名單、獨立 Worker 設定、專用 D1、Migration 與發布時來源語料 seed 步驟；目前正進行首次 Staging 發布。

## 2026-11-17 yi-ly 本機 D1 資料庫

使用者決定經文不經人工校字或改寫，資料庫直接由既有來源快照與機器解析 staging 建立。已新增 `platform/worker/migrations/yi-ly/` 專用 schema、本機 Wrangler 設定及 `corpus/tools/build-d1-seed.mjs`。本機 D1 載入 64 卦、1005 段卦頁原文、795 段傳文及 4096 首《焦氏易林》；來源頁 142 筆。易林初次匯入發現篇內序號會重複，已新增 migration 取消錯誤唯一限制並補齊。核對結果：64 卦畫、4096 唯一易林配對、來源頁缺漏 0、卦畫長度錯誤 0。僅修改本機 D1，沒有遠端資料操作。下一步適合先做金錢卦確定性演算與結果 schema，再做結果頁及 AI 複製；避免先接 AI，讓原始卦象和選讀規則清楚可見。

## 2026-11-17 yi-ly 周易語料與焦氏易林整理（來源紀錄）

使用者確認納入《焦氏易林》，並將朱熹《易學啟蒙・考變占》列為選配閱讀方式。易林按本卦→之卦保存林辭，收錄目標 64×64＝4096 條；焦延壽只記為傳統題署，不把作者歸屬爭議寫成定論。考變占已記錄 0–6 動爻選讀表；二變、四變屬依例推演，三變主次需依原書例表進一步核對。已改採易學網《焦氏易林［四庫全書版］》，64 個本卦頁均完成文字擷取，取得 4096 條非空正文及 4096 個唯一配對；第 56 卦篇第 49 條來源圖示誤標為第 4 卦，正文按文字標籤／卦名定位並保留異常旗標。全文仍需人工校勘，尚未進 canonical 或 release；未實作閱讀 UI。詳見 `corpus/reviews/2026-11-17-jiaoshi-yilin-complete-capture.md`。

《陸敕先校宋本》雖標示校對完成，但第 34 卦篇第 38 條明示缺文並以四庫本代文，故排除；`/article/2162` 為缺頁注本，也不採用。現採易學網《四庫全書版》（`https://www.eee-learning.com/book/giauii`），依據《欽定四庫全書》子部術數類。網站聲明古籍原文屬公共領域，非商業合理轉載／引用須完整署名及提供原網頁連結。收錄只包含本書林辭，不混採其他版本、不抓取其他作品、不下載圖檔或自行 OCR；易林第一版不要求離線包。兩冊先前下載的 1907 掃描 PDF 已在文字收錄完成後刪除。來源 metadata 在 `corpus/sources/jiaoshi-yilin-candidates.json`。

使用者補充資料量分層架構：基礎語料（含易林 4096 條）、卦級分類、版本化規則與執行期組合。已加入資料管線 schema 草案，新增易林配對、卦分類、閱讀規則等邏輯資料集；以來源 passage ID 組合，不為每個卦變重複人工撰稿。用神規則須綁定指定卜法／流派。第一版維持外部 AI 複製 Context，站內 LLM 只列未來可能、不視為已決策。分類清單與 64 卦覆蓋策略尚未定稿。

已為原 9 個傳文入口完成 parser v4 staging，共 795 段候選資料；64 卦 staging 為 parser v2，共 1005 段。入口中 5 篇為轉址，已另存目標頁固定 revision，未動原始 73 頁 manifest／快照。《大象》《小象》《彖》《文言》保留為卦頁平行來源見證；《序卦》《說卦》《雜卦》《繫辭上》《繫辭下》保留為獨立傳文。《彖》《大象》差異已抽查；《另》模板現以主讀＋一作異文方式呈現在 staging，原始 wikitext 保留。《小象》暫以 ICU 轉繁後配對 378 條，一般爻位有 74 條候選文字差異；其中 6 筆已用 CText 歷代引文作 comparison-only 旁證，未匯入語料。四筆來源爻位標記已與顯示文字分開。詳見 [平行來源比對](../platform/frontend/projects/yi-ly/corpus/reviews/2026-11-17-parallel-witness-comparison.md)。其他待確認項目包括「逐」章 6 段映射、依順序暫定的爻位及文言變體。資料仍是 `needs-human-review`，尚未進 canonical/release。下一步分類《小象》剩餘候選差異，轉換文字只供比對，不覆蓋來源原文。

## 2026-11-16 yi-ly Corpus 原始快照與 64 卦 staging

已在 `platform/frontend/projects/yi-ly/corpus/` 建立資料工作區。`tools/fetch-wikisource.mjs` 依固定目錄 revision `7907208` 取得 73 個子頁，包括 64 卦與 9 個傳文篇目；逐頁保存原始 MediaWiki wikitext、page/revision ID、固定 URL 與 SHA-256，73 筆 checksum 均核對通過。`tools/stage-hexagrams.mjs` 已產生 64 卦、1005 筆候選段落；卦序 1–64 唯一完整，各卦都有卦辭、六爻、彖傳與大象候選，未分類段落為零。所有內容仍待人工校勘；小象未明列爻位時依來源順序暫定映射，乾文言來源群組已保留。初審見 `corpus/reviews/2026-11-16-qian-kun-staging-review.md` 與 `corpus/reviews/2026-11-16-hexagram-staging-batch.md`。9 個傳文項目的解析和關係初審已完成，詳見最新停止點。

## 2026-11-16 yi-ly 易經解卦企劃與空骨架

建立 `yi-ly` 新 Project 的標準空骨架、需求規格、技術架構計畫與兩份決策紀錄。專案已確認免會員、手機優先、第一版只複製給外部 AI；離線經文需使用者同意後下載，卜卦歷史預設不保存，選擇保存時預設名稱為 `TAKO`。多種推算需求收斂為同一卦象的閱讀框架：形勢／變動／趨勢為預設，時序、內外及行動框架仍待決定是否納入 MVP。`VITE_PROJECT=yi-ly npm run build:cloudflare` 通過，尚未建立業務模組或後端實作。

## 2026-11-11 iDB_box 共用備份元件

`/console` 與 `/ip-test` 改用共用 `iDB_box.vue`，將上傳、下載與備份清單收進單一對話框。頁面將事件接回 chatCore 備份 Store。前端建置與私人聊天測試 5 項通過。

## 2026-11-11 chatCore 專案共用備份

新備份寫入 chatCore 共用空間。所有已登入實驗會員共用清單與下載權限，清單標註上傳者。舊的會員備份於原上傳者開啟清單時匯入。前端建置、私人聊天測試與 Worker handler 模擬儲存測試通過。Miniflare 仍受本機監聽權限限制。

## 2026-11-11 chatCore 多版本備份與還原

`/console` 與 `/ip-test` 提供上傳、備份清單與選取還原。Worker 以固定 `/api/backups` 保留登入帳號的多份原始快照並可讀取舊版單份備份。前端驗證完整快照後，以單筆交易覆蓋聊天 IndexedDB 的 `messages`、`outbox`。前端建置、私人聊天測試及 Worker handler 模擬儲存驗證通過。Miniflare 整合測試受限於本機監聽權限，尚未完成瀏覽器端到端驗收。

## 2026-11-11 chatCore 新訊息自動捲動

`/console` 與 `/ip-test` 在對話清單掛載或尾端訊息變更時，於 Vue 更新畫面後捲至清單底部。chatCore 前端建置與私人聊天測試 4 項通過，另以 Vue 排程測試兩頁的清單掛載、批次新增訊息及僅更新訊息狀態的行為。尚未進行雙瀏覽器實際捲動驗收。

## 2026-11-11 chatCore IP 多人聊天與 IndexedDB 測試

依使用者修正要求，UUID 產生方式保留原本的 `crypto.randomUUID()` 路徑；只有該函式不存在時才使用 `crypto.getRandomValues()` 備援，兩種方式並行。新備援仍需後續多人聊天與備份流程驗收。

使用者提供 `/ip-test` 房間連線失敗截圖；區網 HTTP origin 不提供 `crypto.randomUUID()`，在產生裝置 ID 時先拋錯。備援 UUID 涵蓋裝置、房號、Peer 與訊息 ID。已在 `http://192.168.50.44:5181/ip-test` 實際以 `admin2` 登入並加入 `room-00126450-bb6`，畫面顯示「房間已加入，等待其他參與者」。Cloudflare 前端建置通過。

已修正 `/ip-test` 入房 WebSocket 開發網址，改用頁面 hostname 的 8787 埠；區網 IP 實際 WebSocket 加入房間成功。Worker 新增已建立／加入房號的共用清單；取得 Ticket 後登錄房號，`/ip-test` 登入後讀取，`/console` 重載時同步舊本機房號。兩個 Origin 的 IndexedDB 仍各自隔離。區網 API 登入、Ticket、清單查詢均 HTTP 200，前端 Cloudflare build 通過。清單為曾建立／加入的房號，不代表在線狀態；本機測試清單含驗證用房號 `room-ip-list-check`。

已在 DineCore Staging 將兩個既有合成 `member` 帳號設為可用測試密碼；開發環境 `/console` 預填 `admin1`、`/ip-test` 預填 `admin2` 及各自密碼。兩個帳號經本機 ChatCore Worker 登入均回 HTTP 200；區網 IP 的 `admin2` 登入及 CORS 亦回 HTTP 200。測試完成後移除前端預填密碼。本機 8787 Worker 目前連至 DineCore Staging Auth Service，需保持服務運作。未在此紀錄保存密碼或 Token。

獨立 `/ip-test` 頁面以 localhost 或區網 IP 開啟，支援房間清單、房號加入／建立、P2P 聊天及 IndexedDB 備份。不同 Origin（例如 `http://localhost:5181/ip-test` 與 `http://<本機IP>:5181/ip-test`）使用不同 IndexedDB。兩頁預填不同合成會員帳密，方便雙方聊天測試。樣式維持 scoped，避免通用 `input`、`.primary` 選擇器影響其他頁面。

`/ip-test` 登入介面已恢復；頁面遇到網路錯誤時會提示 Worker 網址。使用 `wrangler.chatcore-staging.jsonc` 本機啟動 Worker 需配置本機 `CHATCORE_SESSION_SECRET`，`AUTH_SERVICE` service binding 已設為連至 DineCore Staging。

## 2026-11-10 本機 Project 開發埠配置

HTTP 開發埠以 5180 固定留給 eatGoMap（Google Maps 來源白名單），其他 Project 從 5181 開始，埠衝突時由 Vite 選下一個可用埠。HTTPS 開發維持 5174。

## 2026-11-10 chatCore 本機 IP 測試網址

在 `.env` 增加 `VITE_DEV_HOST=0.0.0.0`，Vite 會提供區域網路網址。聊天與備份 Worker API 開發基址跟隨頁面 hostname 的 8787 埠。新增 `/ip-test` 專注聊天路由、房間代碼加入與本機聊天室清單。Build 通過；localhost 與目前 LAN IP 的 `/ip-test` 均回 HTTP 200。Worker 尚需獨立啟動，登入與上傳才可端到端驗收。

## 2026-11-10 eatGoMap 固定本機測試來源

確認保留 eatGoMap 的 HTTP 開發埠 5180 與 strictPort。Google Maps JavaScript API 金鑰按網站來源授權，本機測試須使用固定的 host 與 port。原因已補入 Vite 設定旁的註解與前端索引。

## 2026-11-10 本機 Vite Project 統一由 .env 選取

本機 HTTP 與 HTTPS 開發服務由前端 `.env` 的 `VITE_PROJECT` 選擇 Project，同步套用至前端設定入口與 API Project 標頭。移除 `.env.local` 的專案覆寫及 HTTPS 指令固定的 eatGoMap；發布建置保留 CI 指定目標。已確認本機載入 chatCore，並驗證開發與發布的選擇規則。

## 2026-11-09 eatGoMap 本機收藏寫入排查

前端 5180 的收藏 API 原回應 HTTP 500，原因為本機 Worker 8790 未啟動。已套用本機尚未執行的 D1 migration 0004、0005 並啟動 Worker，健康與收藏清單回應正常。使用隔離瀏覽器連實際本機 API，驗證自訂名稱和日記寫入新 IndexedDB 並於重整後讀回；驗證攔截了 Google Maps 請求。使用者另指出地圖金鑰需允許目前測試網址，Google Cloud 設定未調整。

## 2026-11-09 eatGoMap 收藏接入 world.iDB

收藏詳情、自訂欄位與查詢失敗次數接入 map-home 專屬 IndexedDB。舊 Storage 只用於遷移與清理；成功載入 API 收藏清單並寫入有效收藏後才清理舊快取。會員選擇仍由平台 Store 使用 localStorage。前端建置通過，使用測試瀏覽器的真實 IndexedDB 與模擬收藏 API 驗證舊逐筆／清單遷移、API 失敗保留、編輯、重整、移除與失敗次數保留。依賴目前工作樹內的 world.iDB 平台實作，尚未部署。

## 2026-11-09 平台 IndexedDB 備份觸發元件

新增 `IndexedDbBackupButton.vue`，支援預設按鈕與自訂 DOM 觸發，沿用 World 的分類確認、上傳及清除流程。World 使用手冊已補上按鈕與連結範例。

## 2026-11-09 World 使用手冊

新增前端 `src/world使用手冊.md`，記錄既有 World 公開入口與 IndexedDB 讀寫、分類備份和選擇性清除範例，並從前端索引導讀。

## 2026-11-09 平台 IndexedDB 統一入口

新增 `world.iDB.save/get/list/remove/upload`，由目前 Project 取得租戶並透過 Container Service 以租戶及模組隔離資料庫，同一入口提供分類讀寫、刪除、上傳與成功後的版本比對清除。保留既有儲存與備份轉接入口。

## 2026-11-09 平台 IndexedDB 分類備份

新增 `world.services.indexedDbBackup()`，由 Project 提供分類與已授權的上傳方法。確認視窗支援選擇分類與選擇性清除，清除僅處理成功上傳且版本未變動的紀錄。新資料採模組命名空間，既有 Project、資料與 Worker 皆未接線。Project A、eatGoMap 建置通過，Chrome 以實際 IndexedDB 驗證取消、失敗保留、成功清除與保留其他分類及並行寫入。

## 2026-11-09 chatCore 手動聊天備份

獨立備份模組提供 `world.store('chatCoreBackup').requestUpload()`，聊天頁按鈕開啟確認視窗。確認後經已註冊的聊天 Store 匯出 IndexedDB 訊息與待送訊息，以明文 JSON 經 chatCore Worker 上傳。SQLite Durable Object 按帳號保存最新一份，單份上限 1 MiB。前端建置、快照與 Worker 上傳測試通過。尚未部署，下載與還原待後續處理。

## 2026-11-09 eatGoMap 會員選擇與定位圖示置中 Staging v0.1.15

已發布 `dep_eatgomap_v0.1.15`，Commit `3528cf6632ceb0234dd68004a70cf36effa0ef28`，GitHub Actions `42561388541` 成功。發布包含會員 Store、頭像與選擇畫面、定位圖示置中及身分決策說明。前端建置、API 測試 3/3、Worker 測試 81/81、Wrangler dry-run、Staging 健康與收藏 API Smoke 通過。Release ZIP、manifest、checksum 與部署紀錄已確認。線上 390×844 瀏覽器驗證首次選擇、切換頭像、重整保留與準星置中，該次驗證攔截 Google Maps 請求。

## 2026-11-09 eatGoMap 定位按鈕圖示置中

右下角定位按鈕以格線將準星水平與垂直置中。前端建置通過，390×844 瀏覽器驗證圖示與按鈕中心重合。尚未部署。

## 2026-11-09 eatGoMap 初次進入會員選擇

首次進入時顯示全頁男生／女生選擇，選擇後才載入地圖及收藏。會員 Store 經模組註冊，由平台 Store 持久化保存本機選擇；搜尋欄頭像隨選擇更新並可切換。收藏、API 與權限維持既有流程。前端建置通過，已用 320×568、390×844、1280×900 驗證首次選擇、雙頭像、重整保留、切換與取消。驗證使用備用地圖及模擬收藏 API，尚未部署。

## 2026-11-09 eatGoMap 雙列頁首與浮動導覽 Staging v0.1.14

已發布 `dep_eatgomap_v0.1.14`，Commit `5ff5b4431b19ab567faab4fa19e84f1079f20c0d`，GitHub Actions `42556840259` 成功。發布僅包含 map-home 頁面，其他工作樹修改保留。隔離建置、前端 API 測試 3/3、Worker 測試 81/81、Wrangler dry-run、線上 D1 相容性與收藏 API Smoke 均通過。Release 包含 ZIP、manifest 與 checksum，部署紀錄已寫入。線上健康端點確認資料庫正常，首頁載入的 JS/CSS 含雙列頁首、裝飾頭像及浮動導覽。手機實機與真實底圖互動未另驗收。

## 2026-11-09 eatGoMap 字標與雙列搜尋頁首

依新參考圖將 EatGoMap 字標與三個篩選置於第一列，搜尋欄與裝飾性頭像置於第二列，保留既有浮動導覽。只調整 map-home 頁面呈現。Cloudflare 前端建置通過，在本機備用地圖驗證 320、390、1280 px 寬度的頁首排版、篩選與頁籤切換。尚未驗收真實底圖或手機實機，尚未部署。

## 2026-11-09 eatGoMap 專用本機 HTTP 連接埠

eatGoMap 的 Vite HTTP 開發連接埠固定為 5180，占用時直接提示。既有 HTTPS 5174 與其他 Project 的預設連接埠維持原設定。已啟動並確認 localhost:5180 回應 HTTP 200、專案設定為 eatGoMap，另以 Vite 設定確認 project-a 預設 5173。原型文件已同步新網址、Google Maps 來源與 IndexedDB 分區說明。

## 2026-11-09 eatGoMap 頂部搜尋與浮動導覽

依兩張參考圖調整 `map-home`。頂部採淺底固定區塊、獨立品牌標誌、灰色搜尋欄與同列篩選；底部採固定於應用畫面下方的深綠浮動導覽與淺綠選取狀態。地圖延伸到導覽後方，地點卡片、定位按鈕與收藏清單底部留出導覽空間。本次只改頁面呈現，沿用既有模組註冊、Store、Storage 與 API 資料流。

Cloudflare 前端建置與指定檔案 diff 檢查通過。使用本機備用地圖與模擬收藏 API，在 320×568、390×844、1280×900 驗證導覽位置、三個頁籤切換及旅遊篩選。尚未驗收真實 Google 底圖或手機實機，尚未部署。

## 2026-11-05 eatGoMap 假資料地點詳情卡 Staging v0.1.13

已發布 `dep_eatgomap_v0.1.13`，Commit `5eae3bb46849844a9b8552fa76a613f87eb72281`。收藏地標卡新增資訊／打卡／留言分頁、記憶體假留言與假打卡，以及可互動的新增留言／打卡表單；假資料只存於目前頁面狀態，不寫 IndexedDB 或呼叫 API。只將 `platform/frontend/projects/eatGoMap/modules/map-home/pages/index.vue` 納入本次 Commit，工作樹其他修改保留。

隔離乾淨工作目錄執行 Cloudflare build 與前端 API 測試成功；Worker 測試 81/81 通過，Wrangler dry-run 通過。GitHub Actions `42007648209` 成功，完成 Worker／Static Assets 部署、D1 相容檢查、健康檢查、eatGoMap 收藏 API Smoke、Release 與 Deployment 記錄。線上 `/api/health` 回傳 `{ ok: true, service: eatgomap-staging, database: ok }`；首頁載入的 JS/CSS 已確認包含詳情卡和打卡／留言介面。Staging：https://eatgomap-staging.takoson68.workers.dev/ 。尚待手機實機查看卡片大小；建議重新載入或關閉後重開捷徑以取得新資產。

## 2026-11-05 eatGoMap 收藏詳情與紫色 Marker Staging v0.1.12

已發布 `dep_eatgomap_v0.1.12`，Commit `25ca37883c98d863bb1d070d600de431b9a5589c`。本版修正 `world.createStore` action 內部重複傳入 store 造成 Place 詳情無法寫入 IndexedDB、支援 `fetchFields()` 回傳的 `{ lat, lng }` location literal、收斂頁面開啟時自動詳情查詢為一次，並加入可點擊的亮紫色收藏星號 Marker 與 eatGoMap 自有資料卡。資料卡顯示名稱／自訂名稱、地址／自訂地址、電話與個人日記；打卡、評分、照片尚無資料契約，因此只顯示尚未建立狀態。

部署前 Cloudflare build 196 modules、Worker 測試 81/81 通過。GitHub Actions `42000192497` 成功，D1 Schema 相容檢查、Migration、Worker／Static Assets 部署、公開端點、收藏 API persistence Smoke、Release 與 Deployment 記錄均通過。線上健康檢查回傳 `{ ok: true, service: eatgomap-staging, database: ok }`，首頁 HTTP 200。Release 已建立並包含 ZIP、manifest、checksum。Staging：https://eatgomap-staging.takoson68.workers.dev/ 。未執行手機端紫色 Marker 點擊與 IndexedDB 實機驗收；手機若仍顯示舊資產，需強制重新整理或關閉後重開捷徑。

## 2026-11-05 eatGoMap 本機收藏 GetPlace／IndexedDB 根因修正

收藏地圖 Marker 改為高辨識亮紫色星號（`#a855f7`），卡片縮圖同步使用紫色漸層。Marker 現在可點擊並開啟 eatGoMap 自有地點卡，顯示本機保存的名稱／自訂名稱、地址／自訂地址、電話與個人日記；打卡、評分與照片尚無資料契約，卡片明確顯示未建立狀態且不偽造內容。「建立打卡」目前只提示功能尚未建立。D008 與 MAP_HOME_PROTOTYPE 已同步。Cloudflare build `/tmp/eatgomap-purple-favorite-marker` 成功（196 modules），本次檔案 `git diff --check` 通過。未部署或 Commit／Push；尚待本機重載後點擊紫色 Marker 驗收。

階段式 Log 找到最終根因：`world.createStore` 會把底層 store 自動注入 action 第一參數，但 `map-home/store.js` 的 action 內部呼叫寫成 `store.persistPlace(store, payload)`，重複傳入 store，導致 `persistPlace` 實際收到的 `place` 是 Store 本身並拋出「拒絕保存沒有有效 Place ID 的地點資料」。已將六處同型呼叫全部改為 `store.persistPlace(payload)`，並移除本次暫時診斷 Log；精確搜尋確認不再存在 `store.<action>(store, ...)`。Cloudflare build `/tmp/eatgomap-store-action-args-fix` 成功（196 modules），本次檔案 `git diff --check` 通過。未部署或 Commit／Push；本機完整重載後，既有空殼收藏會重新查詢一次並應正確保存詳情。

使用者再次提供 IndexedDB 截圖，兩筆有效 Place ID 仍只有空殼，`detailsFetchedAt`、失敗數與錯誤皆為 0；已確認 Google `fetchFields()` 回傳完整，因此追蹤範圍收斂到 Store 正規化、Storage set/get 與讀回核對。新增不會觸發額外請求的階段式 Console 診斷：`[eatGoMap][Place Details] Store 正規化結果`、`[eatGoMap][IndexedDB] 準備寫入地點詳情`、`[eatGoMap][IndexedDB] 寫入後原始讀回`、`[eatGoMap][IndexedDB] 地點詳情保存失敗`，頁面 catch 另輸出 `[eatGoMap][Place Details] 更新收藏詳情失敗`。Cloudflare build `/tmp/eatgomap-storage-trace` 成功（196 modules）。待使用者完整重載後提供最先停止的 Log；尚未部署或 Commit／Push。

使用者提供實際 `fetchFields()` Log，確認 `response.place`、`responsePlace`、`requestedPlace` 均含正確 `id`、`displayName`、`formattedAddress`、`location: { lat, lng }` 與 `nationalPhoneNumber`。實際落地斷點是頁面只用 `place.location?.toJSON?.()` 取座標；本次回傳的 `location` 可直接讀取 `{ lat, lng }`，若沒有 `toJSON()` 就會被轉成 `undefined` 並遭完整性檢查拒絕。現改為 `toJSON()` 結果或原始 location literal，並移除暫時原始資料 Log。D008 已記錄實際欄位與兩種 location 形狀。Cloudflare build `/tmp/eatgomap-location-literal-fix` 成功（196 modules）。未部署或 Commit／Push；本機需完整重載一次驗證 IndexedDB。

依使用者要求先觀察實際 SDK 資料格式，不再調整欄位映射。`fetchPlaceDetails()` 現在於 `fetchFields()` resolve 後立即以 `[eatGoMap][Place Details] fetchFields 原始回傳` 輸出當次 `placeId`、完整 `response`、`response.place` 與原始 `requestedPlace`；不包含 API key，也沒有新增請求。Cloudflare build `/tmp/eatgomap-place-details-console-log` 成功（196 modules）。需完整重載本機頁面後在 Console 搜尋上述前綴，展開物件確認實際欄位，再決定保存映射。

使用者重載後提供 IndexedDB 截圖：有效 Place ID 記錄仍為空欄位、`detailsFetchedAt: 0`、失敗數／錯誤皆為 0，證明該次只完成 hydrate，詳情刷新沒有走到成功或失敗落地。進一步移除切換「收藏」頁籤時的整批刷新入口；頁面生命週期增加一次性 Gate，僅在 hydrate 與 Places library 完成後逐筆 `await` 過期詳情更新。`fetchFields()` 優先讀正式回傳的 `response.place`，並兼容 Google 官方範例採用的原始 `requestedPlace`。Cloudflare build `/tmp/eatgomap-single-refresh-fix` 成功（196 modules）。未重載使用者頁面、未呼叫 Places API、未部署或 Commit／Push；仍需使用者再次完整重載後觀察同一 ID 是否只出現一次 `GetPlace`，以及 IndexedDB 成功欄位或明確失敗狀態。

追查實際資料流後確認，瀏覽器 Network 中 `GetPlace` 的位置式陣列是 Google Maps JavaScript API 的內部傳輸格式，不會直接交給 eatGoMap Store；先前在 Store 依陣列索引正規化，因此沒有接上真實執行路徑。`Place.fetchFields()` 的正式回傳型別是 `{ place: Place }`，頁面原先丟棄回傳值並改讀建構時的原始 `Place`。現已改由回傳的 `place` 讀取 `displayName`、`formattedAddress`、`location`、`nationalPhoneNumber`，再交給 Store 驗證及寫入 IndexedDB；移除 Store 對內部位置式陣列的猜測。

頁面開啟時的詳情自動更新已收斂成單一入口：收藏 hydrate 與 Places library 都完成後只執行一次，不再由 items watcher 重複觸發。Store 保留同 Place ID 請求合併與最多兩次失敗限制。`favoriteId()` 另拒絕字串 `undefined`／`null`；hydrate 會依有效 API 收藏清單移除 `eatGoMap:place:undefined` 等歷史髒 key。未猜測或限制 Google Place ID 的合法字串格式。

精確 `git diff --check` 通過。`npm run build:cloudflare -- --outDir /tmp/eatgomap-place-response-fix` 成功（196 modules）。全工作樹 `git diff --check` 仍只回報既有 `_workspace/成熟常用指令.txt` 尾端空白，本次未修改。診斷與修正期間沒有重載 localhost、沒有觸發 Places API、沒有修改 D1／IndexedDB、沒有部署或 Commit／Push。本機 Vite `http://localhost:5173/` 正在執行且已提供新程式；要驗收必須完整重載一次，讓先前 `World not started` 的頁面重新 boot。預期每個缺漏／過期且未達兩次失敗上限的有效收藏 Place ID 只送出一次 `GetPlace`，成功後同一筆 IndexedDB 應有名稱、地址、座標與大於 0 的 `detailsFetchedAt`；電話若 Google 無資料可為空。Staging 驗收才需要另行部署。

## 2026-11-05 eatGoMap 位置式地標資料映射修正

使用者提供底圖地標的實際位置式陣列，含索引 6 電話、8 地址、11 `[lat, lng]`、30 `[名稱, 語系]`。原 Store 僅讀具名欄位物件，因此此陣列若送入會漏掉名稱／地址／座標並使資料無法落地。`map-home/store.js` 現在會將此陣列與 Places 具名欄位物件統一正規化；更新詳情時先驗證名稱、地址與有效座標，格式缺漏則記錄一次失敗並遵守每個 Place ID 最多兩次連續失敗的既有限制。`D008` 已記錄欄位索引及其輸入形狀限制。`npm run build:cloudflare -- --outDir /tmp/eatgomap-array-mapping-check` 成功（196 modules）。未執行測試、未部署、未 Commit／Push。注意：目前底圖 click event 在應用程式中仍只提供 Place ID，`Place.fetchFields()` 路徑回傳具名 Place 欄位；這次修正讓 Store 能接納使用者提供的陣列格式，但尚未證明該陣列會由現行瀏覽器事件自動送進 Store。要用該筆特定資料立即補存，仍需其 Place ID 及來源連線。

使用者接著明確要求修好「點收藏 → 取得資料 → IndexedDB」流程。已確認原流程為先 POST Place ID，再透過 `Place.fetchFields()` 取得名稱、地址、電話、座標並寫本機。新增保存後立即從同一 Storage capability 讀回核對；資料不完整或座標超界不視為成功。點擊時若 Places library 未載入，現在會在建立收藏前停止並提示。Build `npm run build:cloudflare -- --outDir /tmp/eatgomap-favorite-idb-write-check` 成功（196 modules）。尚未在瀏覽器端對真實地標做點擊驗收，未部署、未 Commit／Push；既有達兩次失敗的 ID 仍不會自動重試。

使用者提供本機收藏頁仍只有 Place ID 的截圖。追查新增收藏時，Store 的 ID 清單監看器會啟動詳情查詢，而按鈕處理器也立即呼叫更新；Store 會合併相同 Place ID 的請求，但 UI 層原先看到 `loadingFavoriteIds` 就直接回傳 `false`，未等待進行中的請求，導致按鈕流程過早判定資料未保存。已移除 UI 層這個短路，讓兩條路徑共用並等待 Store 同一請求。待 build 與瀏覽器驗收；未執行測試、未部署、未 Commit／Push。

Cloudflare build `npm run build:cloudflare -- --outDir /tmp/eatgomap-favorite-race-check` 成功（196 modules）。用戶本機頁面檢查時，當前 localhost tab 已空白，console 顯示 Vue setup 的 `World not started`；因此沒有重載頁面，避免載入收藏時自動再次呼叫 Places，未能做真實收藏驗收。尚未部署、Commit／Push。

## 2026-11-05 eatGoMap Places Details 重試循環與收藏錯因追蹤 v0.1.11

使用者回報收藏後詳情未落地、查詢失敗時畫面重複跳錯，並要求同一 Place ID 連續兩次失敗就停止。v0.1.9 對收藏項目 ID 做 alias 正規化／缺值防護；v0.1.10 加入 Place Details 15 秒逾時、名稱／地址／座標完整檢查與兩次失敗上限，僅在詳情確實寫入 IndexedDB 時回報成功。測試瀏覽器顯示三筆收藏各已達兩次失敗，停止後續呼叫。直接原因為 `watch(...items, { deep: true })` 監聽到失敗次數寫回 Store，立即再次觸發同一 Place Details 查詢；v0.1.11 改為只監聽收藏 ID 清單變動，另將錯誤訊息（隱藏 API key）存到 IndexedDB 並顯示於收藏卡。Staging v0.1.11 已發布：Commit `f729972a901ef8a4aad0cc582d3c4e7fa018341e`、Tag `dep_eatgomap_v0.1.11`、Workflow `41991236856` 成功。前端 build 74 modules、Worker 測試、部署 Smoke 與健康檢查均通過。Place Details 精確錯因仍無法從既有失敗還原，因先前版沒有保存錯誤訊息，且測試瀏覽器內該三筆 ID 已到兩次上限，不會為了診斷再呼叫。曾恢復先前已存在的 Place ID `ChIJG9CYlmCpQjQRUPsSe31WS4I`，但稍後 API 清單再次變動；最新唯讀檢查只回傳 `ChIJ0aRZ3GepQjQRc_WIUd_mZiY`，不再自行增刪以免覆蓋使用者測試。每次 `Place.fetchFields()` 是一次 Places Details 嘗試；目前每個 ID 每個瀏覽器最多兩次連續失敗，IndexedDB 本機保存失敗數，不是跨裝置全域限制。Staging：https://eatgomap-staging.takoson68.workers.dev/ 。

## 2026-11-05 eatGoMap 收藏重整後清單修正 v0.1.8

使用者回報按收藏後重整，收藏資料不見。查證 Staging D1 已有收藏 Place ID `ChIJG9CYlmCpQjQRUPsSe31WS4I`；前端 `hydrate()` 對 `world.services.storage().list()` 傳入尾端冒號的 namespace（`eatGoMap:place:`），違反 Storage key 格式並中斷收藏清單載入。已修正 namespace 與逐筆 key 篩選，Commit `00056145c09da76a4fa8612b8170c5294e917b61`、Tag `dep_eatgomap_v0.1.8` 已推送並部署；GitHub Actions `41987985774` 成功，健康檢查回傳 `{ ok: true, service: eatgomap-staging, database: ok }`。部署後重新載入頁面並進入「收藏」，介面顯示 `1 個收藏地點` 與已保存 Place ID，確認清單重整後仍存在。驗證使用的獨立瀏覽器沒有該地點的 IndexedDB 詳情，所以呈現短 ID 與 Place ID；使用者原瀏覽器若保有本機詳情仍可顯示名稱／地址。Staging：https://eatgomap-staging.takoson68.workers.dev/ 。

## 2026-11-05 eatGoMap Place ID 與 IndexedDB 詳情更新流程

依使用者確認的流程完成本機修改：D1 `eatgomap_favorites` 收斂為只含 `place_id`，Worker API 僅支援清單 GET、Place ID POST 與 DELETE；新增 `0005_place_id_only.sql` 保留既有 ID 並移除來源、建立時間及自訂欄位。前端 Store 經 `world.services.storage()` 以 `eatGoMap:place:{place_id}` 逐筆保存名稱、地址、座標、電話、使用者自訂名稱／地址及個人日記。搜尋結果沿用當次欄位；底圖 POI 在收藏成功後以 ID 查詳情。缺資料或詳情超過 30 天時，在載入收藏時按 ID 查詢並更新，同 ID 請求合併；API 回傳 ID 清單仍是收藏權威，移除收藏時刪除對應本機資料。

新增決策 D008 並更新 Project 文件、Worker 測試契約與 Staging Smoke 腳本。Worker 測試 81/81、前端 API 檢查 3/3、前端 Cloudflare build 74 modules、專用 Worker dry-run 與隔離本機 D1 五筆 Migration 均成功。已發布 `dep_eatgomap_v0.1.7`，Commit `5e47fa8533cc2379b4d067670f2852afbd0e7fe3`；GitHub Actions `41987102117` 完成，遠端套用 Migration、部署 Worker／Assets 與收藏 API Smoke 均通過，健康檢查回傳 `{ ok: true, service: eatgomap-staging, database: ok }`。部署網址：https://eatgomap-staging.takoson68.workers.dev/ 。已在瀏覽器開啟新版首頁；尚未手動驗收收藏、重新整理、逾期重查與 Marker 流程。Google 官方條款對 Place ID 與座標有明確留存說明，但此實作依使用者要求暫存名稱、地址及電話；D008 已註明需另行確認這些欄位的適用政策，不宣稱符合 Google 留存條款。

注意：工作樹有大量其他既存修改，本次僅在 eatGoMap 收藏流程及其直接文件、Worker API/Migration 範圍內修改；未清理或覆蓋其他 Project 變更。

## 2026-11-05 eatGoMap 前一階段收藏落地與地圖標記

使用者要求收藏成功後進入收藏列表，資料保存於瀏覽器，以便地圖顯示收藏點。已完成前端流程：收藏先 POST Worker API/D1，成功後寫回 `eatGoMapFavoriteStore` 並透過 `world.services.storage()` 保存 API 投影；可用座標另存在瀏覽器，地圖據此建立深綠星號 Marker。搜尋結果收藏沿用 Places API 當次已取得的座標；底圖 POI 收藏不額外查 Place Details，也不保存 map click event 的游標位置。尚無座標的收藏仍會顯示於收藏頁，使用者可明確載入地點資訊取得位置。

Google Place ID 可長期保留；Google Places 緯經度於瀏覽器快取最多 30 日並在到期時清除。Google 回傳名稱／地址只留在當次頁面記憶體；收藏列表重整後若沒有使用者自訂名稱會先顯示 Place ID 短碼，使用者可手動輸入名稱／地址保存。依 Google [Places API policies](https://developers.google.com/maps/documentation/places/web-service/policies) 與 [Maps Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms)。

Cloudflare build 74 modules 成功；未執行測試、未部署、未 Commit／Push。尚待瀏覽器實際點收藏／重整／觀察地圖標記驗收；Staging D1 Migration/Worker 仍未部署。

## 2026-11-05 憲法優先導讀與一致性修正

使用者要求 AI 導讀明確以 World 憲法為最高準則，並指出 eatGoMap、chatCore 曾未依模組 Store 規則實作。已調整 `AGENTS.md`、`_ai-context/AI_IMPLEMENTATION_GUIDE.md`、`_ai-context/導讀規則.md` 與 `_ai-context/index.md`：工程前完整閱讀 RootIndex 指定的 World 主鏈 00–09；把憲法與適用 Contract 轉成檢查點；入口衝突依 `STARTUP_DECLARATION.md` 停止受影響工作；結束前逐項檢查，不得以現況或測試通過合法化違規。未修改 `_VibeCore/world/`。

eatGoMap 已增加並註冊 `map-home/store.js`，收藏狀態由 Worker API/D1 為權威，透過 `world.services.storage()` 快取；Google Places 名稱／地址／座標不進本機持久層或 D1，底圖 POI 收藏不呼叫 Place Details。已修正 `saveManualLabels` 重複呼叫 PATCH API 的錯誤。D1 遠端 Migration 尚未套用、Worker 尚未部署。

chatCore 已增加並註冊 `private-chat-lab/store.js`；房間清單與 deviceId 改用平台 Storage capability，訊息/outbox 執行狀態進模組 Store。但檢查發現 `messageRepository.js` 仍直接呼叫 IndexedDB，違反 `platform/frontend/src/app/container/services/storage.md` 的唯一 I/O 入口規則；先前 M2 報告以可靠持久化作例外，不能凌駕正式 Contract。此項尚未修正，故不可宣稱 chatCore 已符合憲法。下一步需回到 `platform/frontend/index.md` 與 services 索引，設計具備原子交易與不靜默降級語意的正式 Storage capability，再將 Repository 改由 capability 執行；不要以模組私自操作 IndexedDB 充當豁免。

eatGoMap 與 chatCore Cloudflare build 均成功（分別 74、83 modules）；未執行測試。`git diff --check` 只回報先前已修改的 `_workspace/成熟常用指令.txt` 有尾端空白，本次未觸碰該檔。未部署、未 Commit／Push。保留工作樹其他既有修改。

## 2026-11-05 eatGoMap 暫用 D1 API Staging 部署準備

使用者補充收藏頁需能點擊名稱，手動輸入自訂名稱與地址並存入 D1。前端編輯欄只回填先前已存的使用者自訂值；Google Places 回傳值只在目前頁面暫存，需要時另以 Place ID 查取，不自動放入自訂欄。D1 保存 Place ID、自訂欄位；Google 回傳座標最多 30 天並由每小時排程及讀取路徑清除。已新增 0003 自訂欄位 Migration、PATCH API、收藏頁編輯 UI 與測試；待 Migration／Worker 測試、前端 build、部署流程驗證。Cloudflare 已建立空的 `eatgomap-staging-db`（APAC，UUID 已寫入設定），遠端 Migration 尚未套用，Worker 尚未部署，也未 Commit／Push／Tag。Google Maps 儲存政策：[Places policy](https://developers.google.com/maps/documentation/places/web-service/policies)、[Service Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms)。

## 2026-11-05 eatGoMap 底圖 POI 免 Place Details 流程

已將 Google 底圖 POI 點擊改為保留原生資訊窗，透過 Maps click event 的 `placeId` 顯示 eatGoMap 自有收藏操作；此路徑不呼叫 Place Details，也不擷取原生資訊窗文字。收藏目前僅存在頁面記憶體，尚未接後端／跨裝置同步。Places 搜尋建議選取仍呼叫 Place Details 取得名稱、地址、座標。已同步 D004、模組索引、Prototype 與 Project Brief。尚待 Cloudflare build 與實機 POI 點擊驗收；未部署、Commit 或 Push。

## 2026-11-04 eatGoMap Google 原生 POI 資訊窗與收藏決策

已確認底圖 POI 收藏採 Google 原生資訊窗展示 Google 提供的內容；eatGoMap 另放自有收藏操作，收藏時只保存 `placeId` 及收藏者、時間等自有資料，不呼叫 Place Details，也不擷取原生資訊窗文字。Google 原生資訊窗內容依 POI 而異，不能由 eatGoMap 直接換色、插入收藏按鈕或讀取欄位；若建立自己的 `InfoWindow` 可控制內容、標題與寬度等，但那是自訂資訊窗。已新增決策 `D004_google_native_poi_favorite.md`。此項決策於 2026-11-05 落實在底圖 POI 點擊路徑；搜尋建議選取仍使用 Place Details，收藏目前僅為頁面記憶體示意。

## 2026-11-04 eatGoMap 底圖 POI 點選與卡片關閉

啟用 Google Maps 底圖 POI 點選；Map click event 含 placeId 時呼叫 Places Place Details，阻止 Google 預設資訊窗，並載入共用地點卡片。POI 選取不再疊加第二個 marker；搜尋選取仍會顯示搜尋 Marker。卡片 × 清除選取、搜尋欄及建議，並移除搜尋暫存 Marker。Cloudflare build 72 modules 通過；本機瀏覽器以有效 Place ID 觸發 Map click event，確認卡片顯示店名／地址、搜尋欄維持空白；再點 × 確認卡片消失且搜尋欄空白。尚未部署／Commit／Push；實機點擊底圖 POI 尚待驗收。

## 2026-11-04 eatGoMap 首頁初始不選取地點

首頁 `selectedPlaceId` 初始設為空，地點卡片只在選取地圖 Marker 或搜尋結果後顯示；切換美食／旅遊篩選時若原選取地點不符合篩選，會清除選取而不自動挑選另一地點。Cloudflare build 72 modules 成功；本機瀏覽器確認 Google 地圖載入、搜尋欄存在、初始卡片隱藏。尚未部署或 Commit／Push。

## 2026-11-04 eatGoMap 搜尋選取卡片未渲染修正

使用者回報卡片未顯示並提供 Vue console error。根因是空選取時 `selectedPlaceDetail` 無保護讀取 `null.detail`，搜尋結果時卡片範本又直接從空的預設地點讀取 tone，兩者會中斷 Vue render。新增統一 `activePlace` 投影並讓空選取 computed 安全回傳；Google PinElement 改直接傳入 marker，移除 deprecated `.element` 使用。Cloudflare build 72 modules 成功；在本機瀏覽器實際搜尋「幸花雞白湯拉麵」並選取建議後，建議選單收合，地圖移至三重店，卡片顯示店名／地址與「收藏」按鈕；沒有 Vue render error 或 PinElement deprecation warning。未部署／Commit／Push。

## 2026-11-04 eatGoMap 選取搜尋建議後關閉清單並顯示卡片

選取 Places 搜尋建議時，立即清空建議清單並以建議名稱／place ID 顯示地點卡片；Place Details 回傳後補上正式名稱、地址並移動地圖。Cloudflare build 72 modules 成功；尚未送出真實 Places 查詢做端對端驗收。

## 2026-11-04 eatGoMap 搜尋結果卡片收藏／打卡切換

搜尋結果選取後，地點卡片改顯示 Google Places 的名稱與地址。新地點主要按鈕顯示「收藏」；按下後加入前端記憶體中的示意收藏，狀態提示變為「已收藏 · 尚未打卡」，主要按鈕切換為「打卡」。書籤可取消收藏並恢復「收藏」按鈕。示意收藏只存活於本次頁面執行期間，reload 會清除；實際共享收藏／打卡需待合作方 API 契約與串接完成。尚未部署、未 Commit／Push。

## 2026-11-04 eatGoMap 店家與地址搜尋

搜尋欄已串接 Google Maps JavaScript API 的 Places Autocomplete Data API；輸入至少 2 個字後顯示最多 6 個店家／地標或地址建議，使用 autocomplete session token，並以目前地圖視野作為位置偏好。選取建議會取得名稱、地址與座標，地圖移至結果並顯示搜尋標記。Places library 初始化失敗時仍保留底圖與定位。Cloudflare build 72 modules 成功；本機瀏覽器確認搜尋 placeholder、Google 地圖與手機 viewport 設定。尚未送出 Places 查詢，Google Cloud Places API (New) 啟用、帳單與真實建議流程尚未確認；未部署、未 Commit／Push。

## 2026-11-04 eatGoMap 停用頁面手勢縮放

依使用者要求，僅在 `map-home` 首頁掛載時將 viewport 設為 `maximum-scale=1, user-scalable=no`，避免手機捏合手勢放大整頁；Google Maps 地圖手勢仍由地圖本身處理。離開頁面時還原原 viewport，避免影響其他頁面。原型文件已記錄此行為與實機驗收待辦。尚未執行手機實機驗收、Build 或部署。

## 2026-11-04 eatGoMap 本機 HTTPS 開發與預設地點

依使用者要求設定可供 iPhone 同網段測試 GPS 的本機 HTTPS 開發服務。新增 `npm run dev:https`，Vite 綁定 `0.0.0.0:5174`，使用位於 `platform/frontend/.certs/`（Git 忽略）的本機伺服器憑證；本機 CA 私鑰留在 `~/Library/Application Support/eatGoMap/dev-https/`，CA 已加入 Mac 使用者 Keychain SSL 信任。伺服器目前已啟動，網址 `https://192.168.50.113:5174/`；公開 CA 憑證 `/Users/zhangyu/Downloads/eatgomap-dev-ca.cer` 需 AirDrop 到 iPhone 並安裝、啟用完整信任後才能在手機信任 HTTPS。curl TLS 憑證驗證成功，Chrome 瀏覽器 `window.isSecureContext` 為 true。Google 地圖預設中心改為台北中山區約 `{ lat: 25.0641, lng: 121.5336 }`；載入時若定位獲准仍會移至裝置實際座標。尚未部署；尚待 iPhone 安裝 CA 後實機允許定位驗收。

## 2026-11-04 eatGoMap 首次載入定位與定位圖示修正 v0.1.6

使用者要求網站載入地圖時即詢問目前位置，並指出定位按鈕圖示歪斜。已在 Google Map 初始化後自動呼叫瀏覽器 Geolocation；授權時地圖移至座標並顯示藍點，拒絕時顯示 GPS／網站位置權限提示，定位按鈕仍可重試。定位按鈕已換成對齊的 SVG 準星。Cloudflare 建置 72 modules 成功；使用載入前注入的模擬座標驗證首次載入即新增定位 marker、地圖定位完成訊息、Header/body 顏色相同及 SVG 無旋轉。Staging `v0.1.6` 已部署：Commit `b30171db2928d3714b1067d5b9c8a3fde8594112`、Tag `dep_eatgomap_v0.1.6`、Workflow `41793045701` 成功；公開 Staging 隔離瀏覽器驗收通過。

## 2026-11-04 eatGoMap 目前位置定位與 Header 背景一致性修正 v0.1.5

針對 Header 與頁面背景交界色差，原因是相同漸層在不同大小元素分開繪製；已改用共用純色 `#0d6961`。定位按鈕接入瀏覽器 Geolocation：使用者點擊並授權後取得一次座標、將 Google Map 平移至座標並顯示目前位置點；權限拒絕、定位不可用、逾時與非 HTTPS 環境均提供 GPS／瀏覽器位置權限提示。本機以模擬座標 37.7749,-122.4194 驗證地圖移動與藍點，也驗證權限拒絕訊息；背景值確認 Header、html、body 同色。Staging v0.1.5 已部署：Commit `3fc937b6211299c24c845a3af1a37ee10915c479`、Tag `dep_eatgomap_v0.1.5`、Workflow `41792429522` 成功；公開頁面確認三處背景均為 `rgb(13, 105, 97)`，Google Maps 與定位按鈕正常載入。實際 GPS 讀取須使用者點擊並允許瀏覽器定位。

## 2026-11-04 eatGoMap 手機版地圖首頁版面調整

依使用者提供的 iPhone 畫面完成調整：底部導覽列固定 56px；Header 精簡為左側單獨 Logo、右側搜尋框，移除中英文標題與兩個使用者圖示，篩選列保留。手機版頁面、`html` 與 `body` 背景使用 Header 相同的深綠漸層。`VITE_PROJECT=eatGoMap npm run build:cloudflare -- --outDir /tmp/eatgomap-header-compact-check` 成功（72 modules）。Staging v0.1.4 已部署：Commit `ce6d5756409a3f27e561432f62a2cac5b8bffd18`、Tag `dep_eatgomap_v0.1.4`、Workflow `41791094205` 成功；瀏覽器確認 Logo、搜尋框同列，標題／使用者按鈕移除、Google Maps 載入、導覽列 56px，頁面 Smoke 通過。

## 2026-11-04 eatGoMap Staging Logo 重新整理 v0.1.3

使用者將網站加入主畫面後，希望可由左上角 Logo 主動重新載入，取得最新部署版本。品牌圖示與標題已改為按鈕，點擊執行 `window.location.reload()`。Staging `v0.1.3` 已以 Commit `4072a74c6f9cdd64e36cc179e737e893c91c6010`、Tag `dep_eatgomap_v0.1.3` 部署成功；GitHub Actions Workflow `41787400517` 完成，建置 72 modules、API transport、Worker 測試及 Staging Smoke 通過。已在公開瀏覽器點擊 Logo，確認瀏覽器導覽類型為 `reload`，重新載入後 Google Maps 仍正常 (`window.google.maps` 存在、`.gm-style` 節點 1 個)。

## 2026-11-04 eatGoMap Google Maps 原型與 Staging v0.1.2

首頁已整合 Google Maps JavaScript API、難波底圖與五個合成 Advanced Marker；搜尋框調為 40px。Staging v0.1.2 已部署至 `https://eatgomap-staging.takoson68.workers.dev`：Commit `bcab258c79c4abe38e3df0c44be67ab5639a8332`、Tag `dep_eatgomap_v0.1.2`、Workflow `41786674646` 成功，已在公開瀏覽器確認 `window.google.maps` 與 `.gm-style` 地圖節點存在，頁面顯示 Google 地圖資料與難波底圖。Google Key 由 GitHub `staging` Environment Secret 注入 eatGoMap 建置，不寫入 Git；前端 Key 可由瀏覽器取得。依使用者決定，最終網域尚未確定，Google Cloud 網域/API 限制稍後再設定。建置、API transport、Worker 測試、Wrangler dry-run 與 Staging 部署流程均通過；地點仍為合成標記，後端功能尚未串接。

## 2026-11-04 eatGoMap Staging 部署設定與首次草圖發布

使用者要求將 `eatGoMap` 部署至 Staging 供檢視草圖，並授權新增部署設定。新增靜態 Worker 目標 `eatgomap-staging`（`https://eatgomap-staging.takoson68.workers.dev`）、手動 workflow 選項與 `dep_eatgomap_vX.Y.Z` Tag 白名單。本次版本 `0.1.0` 已於 Commit `d1f1d8d0ad815f44c555edd602d3c533280585b5` 部署，Tag 為 `dep_eatgomap_v0.1.0`，GitHub Actions Workflow `41781429189` 成功；首頁與 `/version-check` 均回 HTTP 200 並含 `id="app"`，GitHub Release 已保存 ZIP、manifest、checksum。前端建置 71 modules、API token transport 3/3、Worker 78/78、Wrangler dry-run 與 Release ZIP 封裝均通過。目標不綁 D1、不呼叫合作方 API，僅包含合成資料首頁。版本控制台白名單未擴充，因此此 Project 不會出現在版本控制台。

## 2026-11-04 eatGoMap 地圖首頁視覺原型

依使用者要求，`eatGoMap` 已從純文件骨架推進為可載入的地圖首頁視覺原型。新增 `map-home` Module、`/` 公開路由、Project LayoutRoot 與全域樣式入口；畫面沿用草稿的暖白／深綠色系、搜尋列、美食／旅遊與距離篩選、難波靜態地圖質感、合成 Marker、地點卡片及地圖／收藏／日誌底部導覽。分類、距離及 Marker 可做本機 UI 互動；所有地點與狀態都是合成假資料，未串 Google Maps、定位、後端 API、照片服務或正式身分。後續先由使用者檢視首頁視覺與資訊層級，再決定是否調整定稿；不得將此畫面視為地圖或 API 功能完成。

## 2026-11-04 eatGoMap Project 文件與草稿備份完成

依使用者要求建立 `platform/frontend/projects/eatGoMap/` 文件型 Project 骨架，暫定名稱 `eatGoMap`、顯示名稱「食旅共享地圖與日誌」。已建立 `project.config.js`、Project `index.md`、`PROJECT_CONTEXT.md`、`docs/`、`decisions/`，並以純文件入口保留 `layout/`、`modules/`、`styles/`；沒有建立 Vue 頁面、路由、模組註冊或 API 程式。HackMD 初步需求已另存 2026-11-04 Markdown 原文快照，整理後的介面架構、前後端外部 API 邊界、兩人私人使用與身分延後決策亦已收斂到 Project 文件；原始 PNG 另備份至 `docs/assets/`。前後端維持獨立 Repository、另設共用契約 Repository 的構想已記錄為 `proposed`，尚未與後端確認，因此未建立遠端 Repository、Submodule 或其他 Git 連線。`platform/frontend/projects/index.md` 已登錄此 Project，並明確標示目前不可載入。後續先與後端確認共用文件工作流，再決定是否採用 `eatGoMap-contracts` 與引用方式；開始實作前另需確認第一個里程碑與正式 API 契約討論範圍。

## 2026-10-29 工作區索引直接維護未完成清單

依使用者要求，`_workspace/index.md` 現在直接列出精簡未完成事項及詳情連結，避免每次恢復工作都展開大量文件。清單目前包含 ChatCore M4a（先檢視 M4 結果、等使用者決定）及 M1b 跨實體網路／TURN 成本驗證；M1b 不阻擋 M4 Gate。`_ai-context/紀錄管理規則.md` 已明定 index 摘要與 `CURRENT_WORK.md` 最新停止點需同步維護；`_workspace/_reports/index.md` 的 chatCore 尚未建立描述已更新。相對 Markdown 連結檢查通過，未改程式碼、未 Commit／Push。後續先讀 `_workspace/index.md`，再只開啟使用者選定待辦的詳情。

## 2026-10-29 chatCore M4 身分與房間 Ticket 實驗

依使用者「下一步」完成執行書 M4。ChatCore 專屬 Worker 代驗 dineCore 帳密、立即撤銷上游 dineCore Bearer，並為 `CHATCORE_MEMBER_USERNAMES` 名單內會員簽發 30 分鐘 chatCore scope Session；前端沿用既有 auth/token store。Ticket 綁定會員、tenant、deviceId、roomId，60 秒且只可使用一次。WebSocket 僅接受 Ticket；peerId 由 Worker 產生，同房轉送 Signaling。每房限制 20 個不同會員與 20 個在線裝置，同帳號多裝置可有獨立 peerId。M4 暫用全域合成實驗名單作 cohort membership，尚無逐房成員管理，留待 M4a。

合成 Worker Auth Service 自動測試 4/4 通過，涵蓋 Project 標頭、跨 tenant Bearer 拒絕、會員 allowlist、Session 映射／登出撤銷、Ticket replay、同房轉送、跨房目標拒絕、匿名 WS 拒絕與第 21 裝置拒絕。完整 Worker suite 78/78，ChatCore Cloudflare build 82 modules，Wrangler deploy dry-run 通過。已建立 dineCore Staging 合成測試會員 `admin1`、`admin2`、`admin3`（一般 member），並驗證其登入／登出。以本機 Miniflare 和臨時本機 secret 經真實 Staging Auth Service 完成本機整合；另對已部署 ChatCore Staging 實測登入、Session 還原、Ticket、WebSocket 入房及登出撤銷，全部通過，並在 `/console` UI 成功登入後登出。`dep_chatcore_v0.1.6`／Commit `454e38d`、Workflow `40847827037` 成功，含 Worker 全量測試、靜態頁、匿名 Ticket smoke、Release 與 Deployment 紀錄。`v0.1.5` 曾部署但 Workflow 卡在 smoke 腳本未釋放拒絕 response，已取消其 run；修正後 v0.1.6 完整通過。M4 Gate 通過，結果見 `platform/frontend/projects/chatCore/docs/M4_RESULT.md`。M1b 跨實體網路／TURN 成本仍待驗證；M4a 未開始，等使用者檢討決定。

測試會員是 dineCore Staging 的一般 member 帳號，使用者表示實驗結束時若需清除可再清理，目前保留以供後續實驗使用。此里程碑已部署並完成 M4 Gate；先檢討 M4 結果，再依使用者決定是否開始 M4a。沒有進行跨實體網路／TURN 成本測量，該項保留給 M1b 實驗。

## 2026-10-29 chatCore M3 Gate 通過，等待檢討

依使用者「下一步」指示，完成執行書 M3：Private Chat Lab DataChannel 使用 `chatCore.v1` envelope 與穩定 `messageId`；收件端在解析後回 received、IndexedDB 寫入／確認成功後回 persisted；重複 ID 不重複保存。發送端逐本次目標 Peer 投影 received／persisted／READ，所有目標 Peer persisted 才移除本機 outbox。10 秒未確認標逾時並保留手動重試；重試沿用同一 ID。READ 僅在頁面前景、聊天室區域實際可見、訊息 IntersectionObserver 可視至少 60% 且已保存時寫入本機並發送。

實驗中加上 256 KiB DataChannel bufferedAmount 上限；高於上限拒送並保留 outbox，不做流量排程。M3 不含伺服器 queue、離線 Peer 保證、跨裝置 history/read 同步、會員授權或 E2E。實作限制在 chatCore 模組；新增 repository/read policy 測試與 `docs/M3_RESULT.md`。

驗證：Cloudflare build 82 modules；Private Chat Lab 3/3、既有前端 Chat runtime 8/8 通過。兩個本機瀏覽器環境成功傳輸 10 則合成文字；僅可視訊息發出 READ，訊息捲入可視區後才補 READ。暫時注入接收端 IDB unavailable，觀察到 received 1/1、persisted 0/1、10 秒逾時及 outbox 保留；恢復 IDB 後沿用同 ID 重試，收件端保存並回 persisted，注入碼已移除。未以瀏覽器故意丟 ACK；ACK 重複冪等由資料層測試覆蓋。未部署、未 Commit／Push、未改 Worker／公開聊天室。

結果記於 `platform/frontend/projects/chatCore/docs/M3_RESULT.md`。M3 Gate 通過；先由使用者檢討，再決定是否進 M4。M1b 跨實體網路與 TURN 成功率／成本仍待驗證。

## 2026-10-29 chatCore M2 Gate 通過，等待檢討

依使用者「從執行書下一步開始」指示，完成 M2 IndexedDB 本機 history/outbox。檢查 `world.services.storage()` 發現其 IDB 失敗會靜默降級 memory，模組無法確認持久化，因此依執行書新增模組私有薄型 repository，未修改平台核心。發送訊息與 outbox 原子寫入後才交給 DataChannel；接收訊息 IDB 保存成功後才標示已保存。DataChannel 接受不作為 delivered/persisted 證明；因 M3 ACK 尚未存在，未確認 outbox 保留並可手動重試，UI 明示重試可能造成重複。

同時完成前述 chatCore UI 待辦：外層與內層捲軸統一；左側最近房間清單保留 30 項；點擊切入並連線；網址／欄位有房間代碼時以「加入聊天室」為藍色主按鈕。房間目錄只存 localStorage；訊息與 outbox 存 IndexedDB；兩者都不跨裝置同步。當前仍是最多五人通用實驗房間，未區分一對一／群組類型。

驗證：Cloudflare build 81 modules；前端 Chat runtime 8/8、Worker 77/77；本機 Worker + Chrome 與 In-App Browser 兩個隔離瀏覽器環境建立 DataChannel，傳送／接收、重載 history/outbox、未確認 outbox 重試均已人工驗證。測試注入 IndexedDB 不可用時 UI 顯示儲存錯誤，發送端未送出資料。未部署、未 Commit／Push。M1b 跨實體網路與 TURN 仍待驗證；M2 不代表 M3 ACK Gate 通過。

結果記於 `platform/frontend/projects/chatCore/docs/M2_RESULT.md`。下一步先由使用者檢討 M2，再決定是否開始 M3；不得把 DataChannel send 成功標成收件端已保存。

## 2026-10-29 最新續作：chatCore 參考 Gemini UI 細節調整

使用者提供 Gemini UI 分享連結作為細節參考。依參考畫面調整時保留實際程式資料，不沿用畫面中的虛構 Peer 名稱、18ms 延遲、封包遺失率或示範訊息。修正專注聊天模式原本缺少房間控制的可用性問題：未連線時可直接在專注模式建立新聊天室或輸入房間代碼加入；整合模式繼續使用實驗卡內的房間控制。同步細修：版號仍顯示建置值、改為通道傳輸加密說明並標明非 E2E、修正多人聊天室名稱、通道名依實作顯示 `chat-text`、移除固定百分比的虛假流量條、傳輸狀態分開呈現 Partial／Connecting。

驗證：`VITE_PROJECT=chatCore VITE_RELEASE_VERSION=0.1.2 npm run build:cloudflare -- --outDir /tmp/chatcore-ui-refine-check` 成功（80 modules）；`git diff --check` 通過。本機 `/console` 瀏覽器已切換兩種模式，確認專注模式顯示建立／加入控制，填入代碼後加入按鈕啟用。這輪尚未部署；`dep_chatcore_v0.1.2` Staging 仍為前一版 UI。

再依使用者意見將整合／訊息區原生捲軸改為深色細捲軸（Firefox 與 WebKit 樣式）；瀏覽器確認捲軸寬 8px、軌道為深色，視覺不再出現白色粗條。Build 與 diff check 通過，未部署。

唯一下一步：由使用者檢視本機細節調整，再決定是否部署下一個 Staging patch 版。


## 2026-10-29 最新續作：chatCore 聊天實驗頁雙模式 UI

依使用者最新確認，沒有登入／角色機制時，整合視圖與專注聊天兩種模式都開放給測試者使用；兩者共用同一聊天室連線，整合視圖不代表管理員權限。`modules/private-chat-lab/pages/index.vue` 已改為深色三欄整合視圖及可切換的專注聊天版面，整合模式包含 Project 導覽、能力卡、房間控制、實際 Peer/ICE 狀態與右側聊天；聊天可建立／加入房間、複製邀請連結及以 Enter 傳送合成文字。未加入會員角色、歷史持久化或檔案傳送。`runtime.js` 的參與者摘要包含本機 Peer ID。Project 索引、Context、設定能力名稱及入口文案已對齊雙模式決策。

驗證：明確設定 `VITE_PROJECT=chatCore` 後 staging build 成功（80 modules）；`git diff --check` 通過；本機 `/console` Accessibility tree 確認雙模式切換、整合視圖元件與聊天室控制可載入。第一次未指定 Project 的 staging build 使用現有 `.env` 建置 dineCore，未作為 chatCore 驗證。之後依「部署」指示發布 `dep_chatcore_v0.1.2`（Commit `5323f9a`）；Workflow 40834185811 通過 Worker／Static Assets 部署、SPA smoke 與五人 Signaling smoke。線上頁首 `v0.1.2` 及兩種模式切換已由瀏覽器確認。

唯一下一步：在本次 Staging 版以多瀏覽器驗證五人 RTCDataChannel Full Mesh，尤其是跨裝置／網路、訊息廣播及單一 Peer 離線後的恢復；Signaling Workflow smoke 不代表已完成該項 P2P 驗收。結果記於 `platform/frontend/projects/chatCore/docs/M1B_RESULT.md`。


## 2026-10-29 最新停止點：chatCore P2P M0a Gate 通過，等待使用者檢討

依使用者連續「下一步」指示，完成 M0a：建立獨立 `platform/frontend/projects/chatCore/`，提供 `/` 實驗入口與 `/console` 控制台，經 Project 自有 `modules/index.js` 註冊路由。控制台列出會員管理、聊天室管理、一對一私人連線三項尚未開放能力；Game Demo Staging 連結由本地設定登錄並另開分頁，不攜帶 token／ticket。Project 文件、里程碑計畫及 M0 結果已由 `docs/index.md` 導讀，工作區報告目錄保留存檔。結果見 `platform/frontend/projects/chatCore/docs/M0A_RESULT.md`。

`VITE_PROJECT=chatCore` Cloudflare build 成功，產物位於 `/tmp/moducore-chatcore-m0a`；瀏覽器直接載入入口與控制台深層路由成功。另以本機瀏覽器檢視 dineCore 桌邊入口與 game-demo 遊戲／公開聊天室入口，均可載入。未修改平台 Router／Container、其他 Project 或公開聊天室；未執行測試套件、未部署。

唯一下一步：由使用者檢討 M0a 的 Project 定位、控制台資訊及連結方式，再決定是否進入 M1（兩個瀏覽器建立 RTCDataChannel）。不得自動進入 M1。

## 2026-10-29 前次停止點：chatCore P2P M0 首次 Gate 未通過

已依 `P2P_CHAT_MILESTONES.md` 執行 M0，結果見 `_workspace/_reports/2026-10-29_chatcore_p2p_plan/M0_RESULT.md`。獨立 chatCore Project／tenant、dineCore 作過渡期外部身分來源、chatCore-scoped Auth 轉接與私人 Chat namespace 已形成可測試候選方案；未建立 Project 或產品程式。前端 Chat 8/8、公開 Chat 契約 4/4、Worker 公開 Chat 8/8、Auth 13/13 本機通過。game-demo Staging 公開聊天室送出合成訊息後當頁可見，但重整及另一分頁沒有歷史回放；dineCore Staging 桌邊點餐入口可見。此差異已記錄 `ISSUE-20261029-001`；唯讀部署紀錄顯示 active Chat Worker 版本早於本機歷史持久化 commit，為最有力解釋，線上新版尚未驗證。M0 Gate 判定 failed，依階段規則未進 M0a；未修改產品程式、安裝套件、部署或寫入會員資料。

唯一下一步：若使用者決定另行發布本機已驗證的 Chat Worker 至 Staging，需依部署流程執行並重做 M0 手動 Gate；通過後先檢討結果，再決定是否進 M0a。M0 本身不包含部署，不得將本機測試通過當作線上歷史驗收通過。

## 2026-10-29 前次停止點：chatCore 獨立 Project 定位確認（當時尚未建立頁面、未啟動 M0）

已依使用者確認的 11 項決策建立 `_workspace/_reports/2026-10-29_chatcore_p2p_plan/P2P_CHAT_MILESTONES.md`，定位為獨立 chatCore Project 的漸進式技術實驗。原先誤置於 dineCore `docs/` 的文件已移出；dineCore 僅為第一階段身分來源，chatCore 的 Project／tenant 授權邊界須在 M0 確認。文件定義 M0～M9：公開聊天室隔離、2 Peer DataChannel、IndexedDB history/outbox、received／persisted／READ、正式 Session／ticket／ACL、7 天逐收件者離線 queue、5 裝置 Full Mesh、PWA 前景／背景、10／20 裝置成本壓測與 7 天備份提醒。已明定不做跨裝置歷史同步、任一裝置 persisted 即完成 user-scope delivery、WebSocket 採前景活動與背景重連實驗、第一階段只使用合成明文，且不修改平台核心或既有公開聊天室。

本輪修正規劃文件歸屬與索引，並依使用者要求新增 M0a：chatCore 專屬進入頁面、控制台與日後 Project 連結區。M0a 要求獨立 `VITE_PROJECT` 載入、由 Project 模組註冊路由、以本地設定登錄受控連結、目標 Project 自行驗證身分。後續需求補入 M4a（聊天室與既有會員管理）、M4b（一對一邀請／私人連線）、M10（獨立共用會員身分及 Project 授權邊界）、M11（控制台新增共用會員）。現有 Worker 帳號與 Session 以 tenant 分隔且沒有一般會員建立 API；dineCore 會員僅作過渡實驗來源，不預先透過 chatCore 新增 dineCore 帳號。尚未建立 chatCore Project 頁面、未修改產品程式碼、未安裝套件、未執行測試或部署。所有新里程碑尚未開始。

唯一下一步：由使用者另行明確指定是否開始 chatCore Project 建立或 M0；未取得指令前不得自動進入實作。

## 2026-10-27 續作停止點：scale-hardening 報告結案（暫不部署）

使用者確認 `_workspace/_reports/2026-10-27_platform_chat_scale_hardening/` 報告到此為止，暫不部署到 Staging 驗證。M1（前端排序效能）、M2（DO 內建 SQLite 歷史持久化）、M3（WebSocket Hibernation）均已完成並通過本機測試，報告狀態已標記 `done`（本機範圍）。未 Commit／Push／部署，`wrangler.chat-poc.jsonc` 未修改。`_workspace/PLATFORM_CHAT_EXECUTION_MILESTONES.md` 的 M6 是否正式啟動、M4／M5 的手機與跨房間隔離人工驗收，均未另外處理。

唯一下一步：無待辦；下一步工作項目由使用者另外提出。

## 2026-10-27 續作停止點：scale-hardening M3（WebSocket Hibernation）完成

`PublicChat` Durable Object 改用 Hibernatable WebSockets：`server.accept()` + `addEventListener` 改為 `state.acceptWebSocket(server)` + `webSocketMessage`／`webSocketClose`／`webSocketError`；連線中繼資料改用 `serializeAttachment`／`deserializeAttachment` 存活於 hibernation 之間，`this.connections` Map 移除改以 `state.getWebSockets()` 為唯一連線來源；每連線一個 `setTimeout` 的 idle 斷線改為單一 DO `alarm()`（`setTimeout` 在 DO hibernate 後會遺失，`alarm` 由 storage 持久排程不會）；`playerSequence` 改存入 `state.storage`，避免 hibernate／回收後重新從 0 計數與既有連線的 `playerNumber` 衝突。

新增兩項測試：idle timeout 由 alarm 驅動正確關閉閒置連線、不影響仍活躍連線（驗證時改為輪詢 DO 內部連線數，而非依賴 ws client 端 `close` 事件到達時機，因實測後者明顯落後於 DO 內部狀態）。`chat-poc.test.mjs` 8/8、Worker 全量測試 74/74 通過，重跑 3 次無 flaky。

**未能驗證的項目**：Miniflare 5.x 未提供強制觸發 DO 記憶體回收／喚醒的測試 API，因此「DO 被真正 hibernate 後再喚醒，既有連線 attachment 不遺失」只驗證了讀寫邏輯正確，未能在本機獨立複測真實 hibernate-wake 週期；這是 Cloudflare Hibernation API 自身的文件保證，但本輪沒有獨立證據。另外 `processedRequests`（請求去重 Map）仍只存在記憶體，跨 hibernate 可能遺失，為已知殘留風險（已記錄於 scale-hardening 報告，機率低、前端有 `messageId` 去重擋住重複顯示）。

未 Commit／Push／部署，`wrangler.chat-poc.jsonc` 未修改。`_workspace/_reports/2026-10-27_platform_chat_scale_hardening/EXECUTION_PLAN.md` 的 M1／M2／M3 均已完成。

唯一下一步：使用者決定是否授權部署到 Staging 驗證真實 Hibernation 行為，或是否正式啟動 `PLATFORM_CHAT_EXECUTION_MILESTONES.md` 的 M6。

## 2026-10-27 續作停止點：PLATFORM_CHAT_EXECUTION_MILESTONES.md M1 殘留 Gate 補齊

依使用者要求補齊 M1 剩餘兩項 Gate：
1. **連線關閉後不殘留可觀察的連線與計時器**：在 `PublicChat.fetch` 新增內部除錯分支（`X-Chat-Internal: 1` + `/internal/connections`），僅能透過持有 `PUBLIC_CHAT` DO binding 的呼叫方存取，未經過公開 Worker 路由，不對外部網路暴露；`chat-poc.test.mjs` 新增測試驗證連線關閉後 `connections.size` 正確遞減至 0。
2. **Staging smoke test 通過**：查證既有 Commit `346d843`（`docs(platform-chat): record staging verification`）與 `CURRENT_WORK.md` 歷史紀錄，確認 `dep_platform-chat_v0.1.3`／Commit `0b2d391` 已於 Staging 完成兩個遠端 WebSocket 客戶端廣播 smoke，Release 與 verified deployment state 已建立；本次只是把既有證據補上 Gate 勾選，未重新部署或重跑遠端 smoke。

`chat-poc.test.mjs` 7/7、Worker 全量測試 73/73 通過。`PLATFORM_CHAT_EXECUTION_MILESTONES.md` 的 M1 已全數勾選並更新總覽表格與第 12 節為「M0/M1/M2/M3 完成，M4/M5 進行中，M6/M7 未開始」。M1 全數 Gate 通過後，規則上已可啟動 M6，但是否正式宣告 M6 開始由使用者決定；本次未宣告 M6 開始，也未 Commit／Push／部署。

唯一下一步：使用者決定是否正式啟動 M6，或繼續執行 `_workspace/_reports/2026-10-27_platform_chat_scale_hardening/EXECUTION_PLAN.md` 的 M3（WebSocket Hibernation）。

## 2026-10-27 最新停止點：Platform Chat 里程碑狀態校正 + 效能／快取硬化 M1／M2 完成

`_workspace/PLATFORM_CHAT_EXECUTION_MILESTONES.md` 的總覽表格與原第 12 節「當前停止點」長期停留在下方「M1 完成，下一步進入 Staging smoke」的舊狀態，但 M2～M5 各節自己的 Gate／結果早已記錄大量完成項目，且與實際原始碼（`platform/frontend/src/chat/*`、`platform/worker/src/chat-poc.js`、`magic-siege`／`game-demo` 的 chat opt-in 設定、dineCore `chat-admin` 模組）及本機 `git tag dep_platform-chat_v0.1.0~v0.1.10`、數十筆 `platform-chat` commit 一致。已校正該文件總覽表格與第 12 節為：M0／M2／M3 完成，M1／M4／M5 進行中（各自殘留項目已列出），M6／M7 未開始。

另依使用者要求，針對「效能、資料變多後暫存快取、DOM 節點過多」三個問題建立獨立執行書 `_workspace/_reports/2026-10-27_platform_chat_scale_hardening/EXECUTION_PLAN.md`，完成其中 M1（前端 `MessageStore` 排序效能優化、新增 `addMessages` 批次合併）與 M2（`PublicChat` Durable Object 改用自帶 SQLite storage 保存最近 50 筆訊息並在新連線回放 `chat.history`）。前端 `test:chat` 8/8、Worker `chat-poc.test.mjs` 6/6、Worker 全量測試 72/72 通過。未 Commit／Push／部署；未宣告 `PLATFORM_CHAT_EXECUTION_MILESTONES.md` 的 M6 已開始（該文件規定 M6 需等 M1 殘留 Gate 通過才能開始）。

唯一下一步：使用者決定是否補齊 M1 殘留 Gate（連線清理驗證、Staging smoke test）以正式解鎖 M6，或繼續執行 scale-hardening 報告的 M3（WebSocket Hibernation，風險較高、與 M1 殘留 Gate 直接相關，尚未開始）。

## 2026-10-27 最新停止點：Platform Chat M1 本機 Proof of Concept 完成

M1 已建立隔離的 `platform/worker/src/chat-poc.js`、`PublicChat` Durable Object、`wrangler.chat-poc.jsonc` 與 4 項 WebSocket／廣播／錯誤／房間隔離測試。`node --test test/chat-poc.test.mjs` 4/4 通過，Wrangler dry-run 通過；未接入 `magic-siege`、未建立 Chat UI、未修改既有 Worker route、未安裝套件、未 Commit／Push／部署。Node.js 長駐 WebSocket 僅完成比較，未另建伺服器。

唯一下一步：取得明確部署授權後，將隔離 Chat PoC 部署至 Staging 執行 smoke test；Staging Gate 通過前不進入 M2。

## 2026-10-27 最新停止點：Platform Chat M0 完成

已依 `PLATFORM_CHAT_EXECUTION_MILESTONES.md` 完成 M0 平台邊界與契約凍結。Chat 明確定位為平台能力；`chat.js` 僅作組合與生命週期協調者，底層重用原始 `Container` 實例，不依賴 `magic-siege`。新增 `platform/chat-contract/index.js`、索引與 4 項執行期驗證測試；測試 4/4 通過，`git diff --check` 通過。未建立 WebSocket route、Durable Object、Chat UI，未安裝套件、未 Commit／Push／部署。

唯一下一步：執行 M1，先比較並驗證候選 WebSocket 後端與目前 Cloudflare 部署條件，再決定正式 transport 方案；第一階段不加入聊天歷史資料庫。

## 2026-10-23 最新停止點：第二關地圖規格建立

已建立 `magic-siege/docs/LEVEL_2_MAP_DESIGN.md`，定義第二關的 14×9 雙折回路線、障礙布局、布防節奏與完成 Gate。第二關先沿用現有塔、敵人與十波系統，避免與新關卡同時擴張新塔種或 Meta。

唯一下一步：將第二關路線與障礙資料接入關卡切換，讓第一關勝利後可進入第二關準備階段。

## 2026-10-23 最新停止點：M5 十波勝利人工驗收完成

使用者已在本機瀏覽器完成第 1 波至第 10 波人工長局，確認第 10 波結束會正確跳出勝利畫面。十波核心自動測試、加速功能與最小循環均已完成；目前剩餘主要是實機觸控及分頁／輸入邊界的最終驗收。

唯一下一步：完成實機觸控與分頁／輸入邊界驗收，再決定是否將 M5 整體標記完成。

## 2026-10-23 最新停止點：M5 HUD 金幣與加速按鈕遮擋修正

發現加速按鈕與金幣 HUD 原本同處右上區域，會遮住金幣數值；已將金幣圖示／標籤／數值往左移，為 1×／2×／4× 速度按鈕與暫停按鈕保留獨立空間。`magic-siege` Build 與 `git diff --check` 通過。

唯一下一步：重新整理瀏覽器確認右上 HUD 實際視覺間距。

## 2026-10-23 最新停止點：M5 加速後最小人工循環完成

本機瀏覽器完成「建塔 → 開始第 1 波 → 切換 2×／4× → 進入第 2 波準備 → 查看上一波結算 → 重新開始」循環。人工畫面確認第 2 波準備、上一波結算、生命／金幣延續；重開後回到第 1 波、生命 20、金幣 100 並清除塔與結算。

唯一下一步：若繼續 M5，進行完整十波瀏覽器長局；核心自動化十波與目前最小人工循環均已完成。

## 2026-10-23 最新停止點：M5 戰鬥加速功能完成

右上角新增 1×／2×／4× 戰鬥速度按鈕，僅放大戰鬥模擬時間；準備、結算與暫停不會自行推進。simulation 已補 speed 狀態與切換驗證，專屬測試目前 10/10 通過，`magic-siege` Build 與 diff check 通過。

唯一下一步：在瀏覽器完成第 1 至第 10 波人工長局，並確認 2×／4× 加速與暫停互動。

## 2026-10-23 最新停止點：M5 核心十波長局自動驗證完成

新增 battlefield simulation 的固定布防長局測試：八座固定位置的 Lv.3 魔法塔可完整通過第 1 至第 10 波，未進入失敗並正確進入勝利結局；專屬測試目前 9/9 通過。這證明戰鬥核心的十波最小閉環可重現，但不等於瀏覽器人工 UX 長局已完成。

唯一下一步：在本機瀏覽器完成第 1 至第 10 波人工長局，記錄每波布防、生命、金幣與結局，再決定是否宣告 M5 Gate 通過。

## 2026-10-23 最新停止點：M5 觸控與地圖外輸入人工確認

本機瀏覽器以指標觸控路徑實際操作建塔與選取，並點擊地圖外；面板顯示「未選取」與取消提示，未發生沿用舊選取消費。這只證明觸控與輸入邊界路徑可用，不等於完整十波人工長局通過。

本輪嘗試等待第一波完整結束時瀏覽器觀察逾時，未作為驗收通過證據。

唯一下一步：以較短的波次驗證流程補完第 1 波至第 10 波的人工長局，記錄每波布防、生命、金幣與結局。

## 2026-10-23 最新停止點：攻破魔法城 M5-A 最小閉環企劃完成

已依 `magic-siege` 專案決策研究 `Infinitode 2` 官方介紹、官方商店資料與官方更新說明，並與現有企劃及實作比對。企劃書已升為 v1.2，將 MVP 最小閉環定義為「波前讀取 → 布防決策 → 戰鬥執行 → 波後回饋 → 下一波調整」；M5 拆出當前小階段 M5-A，範圍限定為下波敵人預覽、單波結算快照、每塔累計傷害／擊殺。多塔種、塔經驗、提前呼叫波次、倍速、採礦、研究樹與地圖編輯器明確排除。

本輪只修改 `magic-siege` 企劃／里程碑／進度文件與本停止點，未修改遊戲程式、未 Commit／Push／部署。唯一下一步：實作 M5-A，先補下一波預覽、單波結算與塔貢獻統計，完成專屬測試、Build、`test:game` 與第 1 → 第 2 波人工閉環驗收。

## 2026-10-23 續作停止點：M5-A 實作與自動驗證完成

M5-A 已實作於 `magic-siege/modules/battlefield`：store 新增本波快照與上一波結算；simulation 追蹤波次擊殺／突破／金幣／生命變化，以及每座塔實際命中傷害與擊殺歸屬；sketch 新增下波小怪／大怪預覽、威脅提示、上一波結算與塔貢獻資訊。未新增塔種、Meta、倍速或平台能力。

驗證：battlefield simulation 8/8、`VITE_PROJECT=magic-siege npm run build`、平台 `npm run test:game` 8/8 通過。Build 僅有既有 Rollup 註解與 bundle size 警告。人工瀏覽器驗收尚未完成，未宣告 M5-A Gate 通過。

唯一下一步：以 `VITE_PROJECT=magic-siege npm run dev` 進行第 1 波至第 2 波人工驗收，確認預覽、波後結算、塔統計與重開清除，再進入觸控、分頁暫停與完整十波試玩。

## 2026-10-23 續作停止點：M5-A 人工驗收完成

本機 dev 人工驗收通過：建塔、開始第 1 波、進入第 2 波準備；画面顯示下波預覽、上波結算與塔傷害／擊殺統計；重開後回到生命 20、金幣 100、第 1 波並清除塔與統計。M5-A Gate 通過。

唯一下一步：開始 M5 下一小階段：觸控、分頁暫停、輸入邊界與完整十波人工試玩。

## 2026-10-23 續作停止點：M5 分頁暫停完成

`magic-siege/modules/battlefield/pages/index.vue` 已加入 `visibilitychange` 處理：分頁離開時僅在 Game 處於 running 戰鬥狀態自動暫停，回到頁面後恢復；準備階段不會被誤判為暫停。

驗證：`VITE_PROJECT=magic-siege npm run build`、battlefield simulation 8/8、平台 `npm run test:game` 8/8、`git diff --check` 通過。Build 仍有既有 Rollup 註解與 bundle size 警告。分頁切換的實際瀏覽器驗收尚未完成。

唯一下一步：驗證觸控、地圖外輸入邊界與完整十波人工試玩。

## 2026-10-23 續作停止點：M5 輸入邊界完成

`magic-siege` 已補強地圖外輸入：點擊地圖外會取消格子選取並顯示提示，不會沿用舊選取觸發建塔、升級或拆除；模擬層也拒絕無選取的建造。p5 現有 `pointerdown` 對觸控使用統一指標座標轉換，不另增加平台觸控層。

驗證：battlefield simulation 8/8、`VITE_PROJECT=magic-siege npm run build`、平台 `npm run test:game` 8/8、`git diff --check` 通過。

唯一下一步：完成觸控人工驗收與完整十波人工長局。

## 2026-10-22 最新停止點：AI 文件入口與專案知識路由整理

已整理根目錄 `AGENTS.md` 為 Repository 快速入口與關鍵字路由；新增 `platform/`、前端、Project Registry、舊 PHP、Worker、Release Console、效能、Project docs 與 Workspace 主題索引。`_ai-context/index.md` 改為最小初始化集合與按需路由；原 `_ai-context/_index.md`、`_workspace/_index.md` 已正名為標準 `index.md` 並更新引用。`AI_PROJECT_ENTRY.md` 修正 Project 清單、既有文件例外與 Worker 移植現況。`GEMINI.md` 收斂為轉址入口，啟動聲明不再要求先回覆固定口令；舊 DineCore PHP/MySQL Skills 和破壞性 MySQL 範例已標明適用範圍，避免與 Worker/D1 混用。根目錄架構報告移至 `_workspace/_reports/`。此前「我要部署」Staging Tag 路由仍保留，並連到正式流程和操作手冊。

驗證：新增／修改導讀文件的相對 Markdown 連結逐一解析通過；索引盤點已覆蓋治理／AI／Workspace／平台／Project docs 主要入口，`git diff --check` 通過。生成物 `.wrangler-dist/` 不增加手寫索引；未 Commit／Push／部署，工作樹其他既有修改均保留。

目前下一步：使用者可依 `AGENTS.md` 任務路由指定任一知識領域；若擴大到所有歷史治理子目錄，先從各上層 `index.md` 逐區審核，不全量移動或覆蓋文件。若使用者之後說「我要部署」，依已整理路由進入 Staging 發布流程。

## 目前階段

### 2026-10-22 最新停止點：Tag 防重用閘門與 Staging v0.1.4 驗收完成

管理頁已成功部署 verified Release 並回退 previous；新 Tag `dep_game-demo_v0.1.2`、`v0.1.3` 均成功自動部署，畫面版本膠囊已驗證與 Tag 一致。證據及 Run／Cloudflare Version 見 `_workspace/_reports/2026-10-21_tag_release_version_console/EXECUTION_PLAN.md`。

本輪新增部署前閘門：一般 Tag 更新拒絕；若同名 Release 已存在或 GitHub API 無法確認 Release 狀態則 fail-closed。Commit `f14f6546a3787d4faaa5b2a354f8ab15905b149d` 已 Push；Worker 測試 66/66、Wrangler dry-run、YAML 語法與 diff check 通過。全新 Tag `dep_game-demo_v0.1.4` 的 Run `39718382703` 成功，閘門步驟通過、Release 三資產建立、遊戲 Smoke 通過，fresh browser 顯示 `v0.1.4`。一般分支 Push 仍不會部署。管理員若同時刪除 Tag 與 Release 後重建，仍可繞過 GitHub 既有紀錄，需靠 Repository 管理權限／Tag ruleset 管控。

下一步：自動部署步驟手冊已建立於 `_workspace/範本/自動部署指令使用步驟手冊.md`。目前 Tag 部署與管理頁切版目標已驗收完成；Production 不在目標內。若繼續改善，先由使用者提出下一項 Staging／控制台需求。

Production 不在目標內。以下 M9 備份紀錄保留為歷史資訊，不是目前工作。

### 歷史停止點：M9-2 D1 空白基線備份／還原演練完成

已匯出兩個空 Production D1 的 Migration 前 SQL 備份，並各匯入本輪新建的隔離 APAC 暫存 D1，確認 0 張表／12 KB 後刪除暫存庫；Production D1 仍未套 Migration，沒有部署或正式資料變更。備份、SHA-256 與容量證據見 `_workspace/_reports/2026-10-21_tag_release_version_console/M9_2_D1_BACKUP_RESTORE_DRILL.md`。本次只證明空白基線匯入可行，不等於有 Migration／應用資料之還原已驗證。

最新唯讀盤點：Wrangler 登入目前只列出一個可用 Cloudflare Account，Production 與 Staging 資源均在其中；兩個 Production D1 為空。D1 可匯出 SQL 再匯入新帳戶 D1，無需搬移應用資料。Cloudflare API Token 只能以 User／Account／Zone 限定資源；D1 Edit 是 Account 層級，新 Worker 建立需要產品層級 Admin。詳見 `_workspace/_reports/2026-10-21_tag_release_version_console/M9_2_CLOUDFLARE_TOKEN_SCOPE_FINDING.md`。

2026-10-22 使用者已確認專案僅供興趣使用、不打算營運，因此 Production 正式版不需要。M9 停止、不建立 Token／Secret／Workflow／Worker、不部署、不套 Migration；已建立的空 Production D1 與 GitHub Environment 保留、不刪除。權限盤點不再是目前待辦。

目前 Staging Tag 發布流程支援 `game-demo`、`dineCore`、`project-b`；依 `_VibeCore/engineering/TAG_DEPLOYMENT_MANUAL.md` 使用 `dep_<project>_v<版本>`，普通 Push 不會部署。M7-4 管理頁替換、全新 Tag 自動部署及 Tag 更新／重用閘門均已遠端驗收。新手操作步驟另見 `_workspace/範本/自動部署指令使用步驟手冊.md`。

2026-10-21 里程碑文件已建立：`_workspace/_reports/2026-10-21_tag_release_version_console/EXECUTION_PLAN.md`。文件將工作拆為 M0 變更隔離、M1 Workflow 啟用、M2 首次 game Tag、M3 第二版與回退、M4 歷史 ZIP 原件回退、M5 D1 多專案、M6 唯讀控制台、M7 受控切版、M8 最佳化與保存、M9 Production，並補齊 Tag 不可變、Release 權限、Zip Slip、current／previous 真相來源、併發鎖與 D1 相容邊界。唯一下一步是 M0-1／M0-2 精確提交白名單；未完成前不得 Commit、Push 或建立部署 Tag。

2026-10-21 Tag 發布流程完成：一般 Push 已不觸發部署；新增 `dep_game-demo_vX.Y.Z`、`dep_dinecore_vX.Y.Z`、`dep_project-b_vX.Y.Z` 單目標 Tag 規則、手動救援選單、ZIP／manifest／SHA-256、短期 Artifact、成功後 GitHub Release 與各 Project 差異化 Migration／Smoke。新增 Tag 測試，Worker 45／45 通過；本機實際產生 ZIP、50 檔 manifest、checksum 與 unzip 完整性通過；Workflow YAML 可解析。操作手冊位於 `_VibeCore/engineering/TAG_DEPLOYMENT_MANUAL.md`。尚未 Commit／Push，故遠端 Actions 尚未套用；本輪未建立新 Tag、未再次部署。

2026-10-21 部署更新：`game-demo` 已以獨立 Static Assets Worker 發布至 `game-demo-staging.takoson68.workers.dev`，版本 `3a9f38ae-5e7c-4d43-8de6-0c677c0e4a20`。首頁、任意深層路徑 SPA fallback 與入口 JavaScript 資產皆回傳 200；未建立 D1、未修改 dineCore／project-b Worker。新增 `platform/worker/wrangler.game-demo-staging.json`，尚未 Commit／Push，也尚未加入既有 GitHub Actions 自動部署矩陣。

2026-10-21 最新停止點：已將同層 `moduCore_Game` 的遊戲能力以增量方式融入 `moducore_platform`，保留既有 Projects、預設 Project 與部署流程。新增 Game 私有容器／生命週期、p5 與 FPS 適配、game-demo Project、`test:game`；Container 僅增加可匯出及 services 注入，平台單例維持相容。遊戲測試 5／5、game-demo、project-a、project-b build 與 diff check 通過，未 Commit／Push／部署。

唯一下一步：由使用者在 `platform/frontend` 以 `VITE_PROJECT=game-demo npm run dev` 實際試玩並確認互動方向；若要納入遠端發布，再獨立決定部署目標，不沿用現有 dineCore／project-b Staging。`npm audit --omit=dev` 回報的 5 項 high severity 已記錄 ISSUE-20261021-001，需另批升級驗證。

2026-10-16 最新停止點：前端 ZIP 版本管理里程碑分析完成，FRONTEND_RELEASE_MILESTONE_PROPOSAL.md 已產出，EXECUTION_SPEC 加入明確標示為提案的 M4.1-A／B、M8-A／M9 對應及成本補充。來源為桌面 h5-dist-preview 實際 ZIP／release／current／previous 機制與目前 Workflow。僅更新文件，未改程式／Workflow、未 Commit／Push／部署。

唯一下一步：使用者確認是否優先做 M4.1-A（同次建置 ZIP＋manifest＋校驗＋短期 Artifact），及保留期（建議 7 天、須先量用量），再開始工程。M4.1-B 為下載包本機還原；M8-A 只讀版本列表；M9 控制／外部 ZIP 上傳另行確認。不新增 R2／付費服務，不把成品封存當線上發布或資料庫備份。既有 .env／AI 變更保留。以下為歷史停止點。

2026-10-16 最新停止點：使用者授權自行設定簡單測試帳密。已透過既有受控 CLI 在 project-b-staging 建立首位持久管理員；沿用最低 15 字元與 scrypt，不修改安全檢查。線上瀏覽器登入成功、員工管理載入成功（0 人），分頁保留供使用者操作。帳密只於本次交付提供，不記錄於文件或 Git。未建立對應員工資料，未在 dineCore 建帳戶。

使用者詢問 Git／專案切換：已實際比對本機與遠端 world-oop 同為 86810ff；程式在 /Users/zhangyu/Desktop/mytemp/moducore_platform 修改後推送。AI／治理文件、報告及既有 .env 仍未提交；不要聲稱所有檔案已同步。線上兩專案固定獨立入口，本機及建置由 VITE_PROJECT 選擇；尚無後台切換／新增專案入口管理功能。本輪不改程式、不再 Commit／Push／部署。下一步由使用者操作員工後台回饋，再確認後續範圍。

2026-10-16 最新停止點：使用者已允許 Commit／Push／兩站部署。M4 工程 86810ff 已推送 world-oop，CI 38863036522 全部成功，含兩站 Migration／部署／Auth 隔離及 project-b Employee Smoke（deleted）。新版本 project-b 7c13f778-0a2b-4c03-aed3-15f2bb4b8349、dineCore 048d3a62-540f-4cb9-a7ce-e7f0eccaebc9；舊站 2a42b8d1-62ae-4a53-b457-12d0f465c400 未變。兩新庫 Migration=4、users／tokens／employees=0、FK 無錯。報告 M4_E_DEPLOYMENT_RESULT.md。

唯一下一步：與使用者確認 project-b 首位真實管理員帳號／顯示名稱，密碼由使用者安全輸入、不貼對話；遠端建立需符合明確帳戶授權，不能用這次部署授權自行決定身份。M4 線上合成 Gate 已通過，但沒有可供本人使用的帳戶；不自動移植下一專案。工程已提交，.env、AI／治理文件與報告保留本機。保守歷史刪除及通知延後限制仍在；本輪未重演 rollback、帳單／日用量未確認。以下為歷史停止點。

2026-10-16 最新停止點：M4-E 發布準備完成，見 M4_E_RELEASE_PREPARATION.md。新增 Employee Smoke 契約／固定 project-b 遠端 runner，CI 接在 Auth 之後；共用契約在一次性 D1 通過，後端 43／43、最近前端 18 項合計 61。dineCore real build、兩站 Wrangler dry-run、diff check 通過。遠端 runner 未執行；無遠端寫入、Migration、Commit／Push 或部署。

唯一下一步：取得明確授權後，依工程白名單 Commit／Push world-oop，兩站 Staging 自動發布／0004／Auth 隔離與 project-b Employee 合成驗收。共用更動會發布 dineCore 與 project-b，兩庫皆新增空 Employee 表；舊站不在矩陣。發布前核對當下版本／資料／用量；保留 .env、AI／治理文件與報告，不全量 add。清理或 Smoke 失敗維持失敗，不宣告 G3。以下為歷史停止點。

2026-10-16 最新停止點：M4-D2 本機角色驗收完成。主管一般員工修改、角色選項限制、保護資料後端拒絕；本人電話更新、無關聯提示、API 故障／恢復重試、真正不同 user_id 換帳號隔離均經瀏覽器驗證。本人成功 alert 改頁面提示，Layout 清理鍵含 tenant／id／role，還原忙碌文案改處理中。60 項測試、real build、diff check 通過。報告 M4_D2_ROLE_RESULT.md；合成 fixture／帳戶僅本機，程序／分頁已關閉、DB 丟棄。未 Commit／Push／部署。

唯一下一步 M4-E 發布準備：核對所有 M4 未提交工程、隔離既有 .env／AI 文件、確認共用 0004 的兩目標影響，補 Employee 遠端 Smoke 與清理／回復計畫；取得明確發布授權後才 Commit／Push／Migration／部署。CI 現有 Auth Smoke 不等同 Employee 線上 Gate。保守歷史刪除限制與通知延後保留，G3 尚未通過。以下為歷史停止點。

2026-10-16 最新停止點：M4-D 核心畫面串接完成，管理員本機瀏覽器新增／修改／重整讀回／二次確認刪除／登出通過。移除密碼欄位與持久化、本人精確 user_id 關聯、HTTP 錯誤／重試、登出與換身份清理、延遲回應隔離、移除 notification 私有 import。60 項自動測試通過（42 後端＋11 登入＋3 傳輸＋4 員工服務／Store），real build 與 diff check 通過。詳見 M4_D_FRONTEND_RESULT.md。測試分頁、程序與一次性 DB 已關閉，沒有遠端改動、Commit／Push／部署。

唯一下一步：M4-D2 主管與一般員工完整瀏覽器矩陣、本人電話／無關聯／錯誤／換身份驗收。不可把管理員流程當成全部 UI Gate；仍未進入 M4-E。本人成功 alert 未驗收、歷史刪除精確限制仍在。既有 .env 與無關 AI 修改保留。以下為歷史停止點。

2026-10-16 最新停止點：使用者已同意 M4-C 角色與停用／刪除／通知規則，Worker Employee CRUD 本機完成。新增 src/employees.js、test/employees.test.js；註冊四條舊路徑，更新 Runtime 測試與本機工具模組清單。42／42 後端測試通過（含真實 Workers Runtime CRUD），git diff --check 通過；報告 M4_C_CRUD_RESULT.md。沒有遠端寫入、Commit／Push 或部署。

唯一下一步 M4-D：員工畫面串接、移除密碼持久化、本人精確關聯、錯誤呈現、跨模組私有 import 清理與登出資料清理，再做本機瀏覽器驗收。刪除在其他 project_b_* 業務表存在時保守全拒絕，非精確引用判定；ISSUE-20261016-005 追蹤。未動既有 .env／無關 AI 文件，以下為歷史停止點。

2026-10-16 最新停止點：使用者選 A（員工與登入帳戶分開）。M4-B1／B2 已本機完成：0004_project_b_employees.sql、test/employee-schema.test.js，Worker 35／35 測試通過；空庫／重跑、身份與 Token 保留、交易回復、FK／唯一約束及並行編號均已驗證。報告 M4_B_SCHEMA_RESULT.md。未建立遠端帳戶、未套遠端 Migration、未 Commit／Push／部署，前端既有修改保留。

唯一下一步：M4-C Employee CRUD。先確認主管管理範圍、刪除限制、員工狀態與登入狀態連動、通知延後等業務政策，不能把選 A 解讀為全部授權。Schema 的 role／status 僅員工資料，不直接授權或修改 users。共用 Migration 目錄發布前須核對各目標，避免忽略 dineCore 亦套用空表的影響。以下為歷史停止點。

2026-10-16 最新停止點：M4-B0 員工來源核對與執行草案完成，見 M4_B_EMPLOYEE_SPEC.md。已校正批次：正式規格 M4-B 是 Schema／Migration／fixture，M4-C 才是 CRUD。確認舊員工建立不建 users、密碼欄位無效、member_id 與 users.id 不同；本人查找回退可能更新錯誤 id，通知有跨模組私有 import。未改工程、未建 Migration 或遠端資料。

唯一下一步：請使用者確認「員工資料與登入帳戶分開、可無帳戶、不自動開通登入」或「新增員工同時建帳戶」。這會改變資料及對外行為，不能默默代決；確認後做 M4-B1／B2 本機 Schema 驗證。M4-C 的主管範圍、刪除與通知政策仍需確認。M4-A 未提交／部署，既有 .env／AI 修改保留。以下為歷史停止點。

2026-10-16 最新停止點：M4-A3 本機前端＋實際 Worker＋一次性 D1 整合驗收通過，涵蓋登入、深層網址重整、過期／停用返回公開頁及登出持久撤銷。修正 project-b/layout/LayoutRoot.vue 在 authStore 失去登入後仍保留受保護頁的問題，未改共享 Router／World。11 項前端、3 項 API、31 項後端測試及 real build 通過。報告 M4_A3_AUTH_E2E_RESULT.md；本機程序／分頁已關閉，一次性 DB 已丟棄。

唯一下一步以此為準：M4-B Employee 資料模型、角色／帳戶關聯契約與 CRUD 垂直切片。Employee API 尚未移植，空表不代表完成。M4-A1～A3 尚未 Commit／Push／部署；不得沿用 M3.1 授權。真實管理員資訊及遠端建立另待確認；本機驗收不等同 Staging Gate。既有 .env／AI 文件未覆蓋。以下皆保留為歷史停止點。

2026-10-16 最新停止點：M4-A2 受控 CLI 已本機完成，worker/scripts/provision-project-b-admin.mjs、project-b-provisioning.mjs、test/provisioning.test.js 與 package.json admin:project-b 指令新增；後端 31／31 通過，含原子首位管理員建立、並行僅一筆、重跑不覆寫、同名普通帳戶不升權、固定遠端目標 fetch 模擬、CLI stdin 安全及遠端確認防護。另 PTY 兩次合成密碼輸入無回顯，remote=false、一次性 DB 退出即丟棄。沒有真實／遠端帳戶、網路佈建、Migration、Commit／Push 或部署。報告 M4_A2_PROVISIONING_RESULT.md。

唯一下一步以此為準：M4-A3 本機合成帳戶的前端＋Worker＋D1 整合驗收，實際登入、重整還原、深層路由、過期／停用與登出撤銷。不得把目前函式／API Smoke 視為前端 Gate 已通過；真實帳號、名稱、專案管理角色與遠端建立仍待確認，密碼不可貼對話。M4-A1 變更與本輪 CLI 仍未提交，既有 .env／AI 文件未覆蓋。

2026-10-16 最新停止點：M4-A1 project-b 登入面板已本機修正：空帳密、無示範提示、登入／還原／登出例外收尾、安全錯誤訊息與 loading／密碼清理；10 項面板邏輯、3 項 API 測試與 project-b real build 通過，本機瀏覽器確認初始畫面。新增 frontend/scripts/test-project-b-auth.mjs、package.json 測試指令與 Workflow project-b 測試步驟，尚未 Commit／Push／部署。未建立帳號，既有 .env 未修改；詳見 M4_A1_LOGIN_PANEL_RESULT.md。

唯一下一步以此為準：M4-A2 受控 project-b 帳戶佈建 CLI，先做本機合成資料與安全輸入／原子性／重跑拒絕測試；不直接建立真實帳號或部署。真實帳號與角色仍待確認、密碼不得貼對話。M4-A 整體 Gate 未完成；以下來源核對與 M3.1 為歷史證據。

2026-10-16 最新停止點：已開始 M4-A，來源核對與建議佈建契約見 M4_A_AUTH_PROVISIONING_CONTRACT.md。確認實際入口為 project-b ProjectTopbar → project-b/components/PlatformLoginPanel.vue → world.authApi；不是共享 LoginModal。面板預填示範帳密／提示不一致且 rejection 收尾不完整，已記錄 ISSUE-20261016-002。員工表單收密碼但無 username、舊 API 不建 users，帳戶佈建不可假設已完成。

本輪只更新文件，不建帳戶、不修改程式、不 Commit／Push／部署。建議下一步 M4-A1：修 project-b 登入面板、清除示範預填與提示、補錯誤／loading 收尾並完成本機測試；之後才做受控 CLI 佈建與合成前端驗收。真實帳號／角色仍待指定，密碼不得貼入對話。以下 M3.1 完成證據保留；先前「M4 尚未開始」現應解讀為 M4-A 來源核對已開始，其餘實作未開始。

2026-10-16 最新：M3.1 固定入口與隔離自動部署已驗收。使用者允許 Commit／Push，工程 3aa2f58 已推送 world-oop；CI 38856141952 的 dinecore-staging／project-b-staging 皆成功。刻意失敗 CI 38856271678 依預期在 Migration／部署前停止，三站版本與 DB 檢查前後一致，不是線上故障。以下 M3 與手動版本皆為歷史恢復點；最新停止點以本段為準。

線上 dineCore：https://dinecore-staging.takoson68.workers.dev/，版本 cf5ee141-9ed6-422d-8b08-7ba7128be32d；project-b：https://project-b-staging.takoson68.workers.dev/，版本 cd48490c-e0db-4f3c-a4b9-ccb70cd91eef。舊站版本 2a42b8d1-62ae-4a53-b457-12d0f465c400 未變。三庫最終 users／Token 皆 0、Migration 三筆、FK 無錯。詳見 M3_1_B_D_RESULT.md。

**唯一下一步：與使用者確認開始 M4 project-b 帳戶佈建／Employee 垂直切片，先固定來源契約再實作；本輪停止，不自動延伸業務功能。** M0 Recovery Codes 與當日用量／帳單再驗證仍待確認。工程已提交；既有 AI 文件、frontend/.env、工作紀錄與報告未混入提交。

moduCore 的 M1、M3／G2 已驗收。M3 遠端 PBKDF2 上限已定位，改用 scrypt 安全參數並新增 0003，20 項後端測試、3 項前端傳輸驗證、5 專案 Build、遠端 Auth 與 Worker 回復／恢復均通過。最新 CI 38710616816 全數成功；M4 尚未開始，其餘業務 API 未移植。Recovery Codes 保存仍待確認。

## 已確認方向

- 保留 moduCore 前端 World、Container、Module、Store、Router 與 UI Slot 架構。
- 前端目標為 Cloudflare Static Assets。
- 後端完整替換為 Cloudflare Workers JavaScript。
- 資料庫改為 Cloudflare D1／SQLite。
- 每個 Project 原則上獨立 Worker，資料型專案使用獨立 D1。
- 2026-10-15 已確認：各專案應有固定網址／子網域並同時存在，不再輪流替換同一測試站。規格新增 M3.1 固定入口與隔離 CI、M8-A 唯讀管理後台、M9 控制操作候選；尚未實作或授權新建資源。
- 不預先導入 Express、Hono、ORM、Repository 或微服務。

## M0 環境檢查

- Cloudflare 帳號：已在正確的 Chrome `yu` 設定檔中進入 Dashboard；帳號 Email 已驗證，為 `takoson68@gmail.com`。
- GitHub Repository：`origin` 已確認指向 `https://github.com/takoson68/moducore_platform.git`。
- Branch 連線：目前 `world-oop` 正常追蹤 `origin/world-oop`。
- GitHub 帳號：已在同一個 Chrome `yu` 設定檔中登入；頁面確認目前帳號擁有 `takoson68/moducore_platform`。
- Cloudflare／GitHub 身分：Cloudflare 使用 `takoson68@gmail.com`，GitHub 使用者為 `takoson68`，帳號身分一致；未以登出重登入方式破壞性重測 OAuth Callback。
- Cloudflare 2FA：電子郵件雙因素認證已啟用；Recovery Codes 尚待使用者保存確認。
- Cloudflare 方案：使用者確認目前維持 Free Plan。
- Cloudflare API Token：`moducore-github-actions-staging` 已建立且 Dashboard 顯示啟用；權限限於單一帳戶的 Workers 指令碼編輯與 D1 編輯。Token 曾由使用者貼入對話，使用者已知悉並決定保留供測試使用。
- GitHub Secrets：兩項 Secret 已由成功 CI 驗證可用；Token 曾有 Authorization 格式錯誤，使用者更新後已排除。
- Repository 憑證檢查：未找到 Cloudflare Token；只找到既有文件內的一般 `Authorization: Bearer` 範例。
- GitHub Actions、Worker 與 D1：已建立，部署網址為 https://moducore-staging.takoson68.workers.dev 。
- `workers.dev`：依 Cloudflare 現行機制，每個 Worker 建立時自動取得路由，實際 URL 改由 M1 驗證，不再要求 M0 先建立不存在的 Worker。

## 已完成

- 完成專案架構與 Cloudflare 相容性分析。
- 驗證 project-a、project-b、dineCore、flowCenter、modudesk 均可完成 Production Build。
- 產出簡短報告與執行規格書。
- 參考 `h5-basic-style`，建立 `_ai-context/` AI 操作層，補強通用入口、最小導讀、工程摘要、工作流程、Git、語言、資料分流與恢復點。

## 相關文件

- `_workspace/_reports/2026-10-15_moducore_cloudflare_node_d1/README.md`
- `_workspace/_reports/2026-10-15_moducore_cloudflare_node_d1/EXECUTION_SPEC.md`
- `_workspace/_reports/2026-10-15_moducore_cloudflare_node_d1/M3_RESULT.md`
- `_workspace/_reports/2026-10-15_moducore_cloudflare_node_d1/M3_AUTH_CONTRACT.md`
- `_workspace/_reports/2026-10-15_AI工作機制比對與升級報告.md`

## 工作樹注意事項

- `platform/frontend/.env` 在本輪開始前已有使用者修改，不得覆蓋或納入其他變更。
- 使用者已解除分析限制並授權 M1；新增 Worker、Workflow 與 Cloudflare 建置模式。

## 下一步

2026-10-16 最新停止點：使用者已授權「保留舊站舊庫＋建立兩個新入口與獨立 D1，部署及隔離驗證」。已建立並部署 dinecore-staging（D1 10230112-5e9d-4ed7-ad17-d836896e64b1、版本 a72871b0-22b2-4f84-b419-fb13760c6f31）與 project-b-staging（D1 d446407c-6c4b-4746-b0fb-7368d850986c、版本 fe975fd2-3720-4f82-ac4c-b58e56869af2）。舊站與舊庫保留，舊版本 2a42b8d1-62ae-4a53-b457-12d0f465c400 未變。22 項後端、3 項前端測試通過；兩站 real build、dry-run、遠端 Auth、真正跨網址 Token／D1 隔離、dineCore 更新／回復不影響 project-b 或舊站、刻意失敗 dry-run 不改遠端版本均已驗證。三庫最終 users／tokens 皆 0、外鍵無錯。詳細見 M3_1_B_D_RESULT.md。

本輪工程尚未 Commit／Push：新增兩個 Wrangler JSON、scripts/deployment-targets.mjs、scripts/smoke-isolation-rollback.mjs、部署設定測試；修改 Worker health 服務標記、smoke 目標化、.gitignore 及多目標 Workflow。後者目前只在本機，GitHub 仍發布舊站。使用者既有 frontend/.env 與 AI 文件不得混入工程提交。

本段手動部署後的停止點已被上方最新狀態取代：使用者已允許 Commit／Push，多目標 CI 及安全失敗演練均已通過。M4／M6 業務 API 尚未移植；dineCore 首頁可能顯示無法建立點餐身份。合計 3 Worker／3 D1，未變更付費方案；實際用量／帳單仍未再驗證。

追加任務已完成：Staging 已從 project-a 切換為 dineCore，使用者明確允許 Commit／Push／自動部署。提交 e954ab9、73b72bc 已推送 world-oop；CI 38712004231 全數成功，線上版本 2a42b8d1-62ae-4a53-b457-12d0f465c400。瀏覽器確認「桌邊點餐」首頁，dineCore Session 200、project-a 403，完整遠端 Auth 通過且合成帳戶已清除。Cloudflare build／CI／Worker／Auth smoke 專案識別同步。保留本機 .env，線上仍為 real API；dineCore 業務 API 尚未移植，不能宣稱點餐或營運已完成。GitHub 預設分支為 world-oop。詳見 STAGING_DINECORE_RESULT.md；下列 M3 線上版本為歷史證據，最新以本段為準。

2026-10-16 本輪已執行 M3.1-A 唯讀盤點，文件 M3_1_A_DEPLOYMENT_INVENTORY.md 已產出、待驗收。Cloudflare Worker 清單為 1 個 moducore-staging；直接 D1 API 清單為 1 個 moducore-staging-db、69632 bytes。SQL 管理查詢失敗 7500 SQLITE_AUTH；wrangler d1 list 失敗 10000，但直接清單成功，不可推論無 DB。公開首頁／health／dineCore Session 正常、project-b 403。帳單 API 403、當日用量未知；standard usage model 不代表 Free 方案證明。沒有建立資源、Migration、寫入測試、Commit、Push 或部署。

後續診斷已完成：SQLITE_AUTH 可由 PRAGMA page_count 單獨重現；一般 SQL、page_size 與 Wrangler d1 list 重測成功，不需要擴權或重新登入。已確認三筆 Migration，users=0、user_tokens=0，所有查詢 rows_written=0；原先 list 10000 暫時失敗原因未定。報告已更正，ISSUE-20261016-001 移至 RESOLVED_ISSUES。

唯一下一步：請使用者驗收 M3.1-A，確認「保留舊站舊庫＋新增 dinecore-staging／project-b-staging 與兩新庫」方案；方案／當日額度仍待確認，再取得 M3.1-B～D 建立、發布授權。此方案合計 3 Worker／3 D1，未實際建立。本輪沒有擴權、重登入、建立或部署。M4 的 Staging 不再覆蓋 dineCore，業務移植順序仍為 M4～M7。最新線上版本以上段追加任務為準。

使用者確認舊 MySQL 只有測試資料可重建，不授權刪除舊庫。舊 PHP 執行環境不可用只記為比對限制，不再作為 M3 阻擋條件。其餘路由依 M4～M7 逐批固定契約、實作並測試。

Migration 現況：遠端 0001、0002_auth.sql、0003_scrypt_credentials.sql 均已套用；外鍵無錯、驗收帳戶已清除。Worker 回復不撤銷 D1 Schema，不修改已套用的 Migration。舊 PHP／MySQL 未刪除。

已完成首次 Staging 部署：https://moducore-staging.takoson68.workers.dev 。首次手動版本為 `1434863c-9f5e-44cf-80cb-ebf1da86db29`，之後另有成功 CI 發布，最新遠端版本須由部署紀錄確認。M1 遠端首頁與 `/about` 回傳 HTML 200，`/api/health` 回傳 database=ok，未知 API 回傳 JSON 404。

GitHub CLI 已登入 takoson68 並經使用者允許新增 workflow 權限。`7cc9e65` 與 `f042cf5` 已 Push 至 origin/world-oop，既有 AI 文件與 `.env` 未納入。

CI https://github.com/takoson68/moducore_platform/actions/runs/38692452088 在 Secret 更新後重跑成功，包含 migration、部署與公開 HTTP smoke。安全演練 https://github.com/takoson68/moducore_platform/actions/runs/38692842610 按預期在 Simulate safe staging failure 退出，migration 與部署均跳過；該次紅色狀態是刻意測試。

## 2026-10-27｜M1 獨立 platform-chat Staging 部署

- 本次目標：將平台級 Chat PoC 以獨立 `moducore-chat-poc-staging` Staging 目標發布，不併入 `magic-siege`。
- 已完成：部署白名單加入 `platform-chat`、獨立 Wrangler 設定、WebSocket remote smoke gate；`v0.1.0`／`v0.1.1` 因 smoke 時序失敗，`v0.1.2` 因 target 命名未符合控制台格式，均未建立成功 Deployment。
- 本機驗證：Worker 70/70、Chat contract 4/4、Chat PoC 4/4、Wrangler dry-run 通過。
- 驗收完成：`dep_platform-chat_v0.1.3`／Commit `0b2d391` 已部署至 `https://moducore-chat-poc-staging.takoson68.workers.dev`；兩個遠端 WebSocket 客戶端廣播 smoke 通過，Release 與 verified deployment state 已建立。
- 下一步：進入 M2，設計 Platform Chat Capability API；不修改遊戲內部 Store。
## 2026-10-27｜M2 Platform Chat 前端 Runtime 完成

- 新增平台級 `platform/frontend/src/chat/`：`Chat`、`MessageStore`、`ConnectionService`、`MessageService`、mock WebSocket adapter。
- `Chat` 每個實例建立原始 `Container`；不使用平台 Singleton，不依賴 Game Store，也不持有 Game 生命週期。
- 驗證：`npm run test:chat` 3/3 通過；`VITE_PROJECT=magic-siege npm run build:cloudflare` 通過。
- 尚未接入任何 Project UI；下一步為 M3，讓 `magic-siege` 以 opt-in 方式掛載 Chat。
## 2026-10-27｜M3 magic-siege Chat 宿主整合完成

- `magic-siege` 透過 `project.config.js` 的 `chat` opt-in 設定掛載平台 Chat；Chat 核心仍位於 `platform/frontend/src/chat/`。
- 新增可收合 `ChatPanel.vue`，預設不遮擋地圖；遊戲 reset／pause／visibility 流程不會控制 Chat。
- 驗證：`npm run test:chat` 3/3、`npm run test:game` 8/8、magic-siege Cloudflare Build 通過。
- 已部署：`dep_magic-siege_v0.1.44`／Commit `e8bd5f2`，Workflow 與 Static SPA smoke 通過；公開網址為 `https://magic-siege-staging.takoson68.workers.dev/`。
- 下一步：手機人工驗收聊天室收合、展開、發送與遊戲控制不遮擋。
## 2026-10-27｜Platform Chat 玩家編號完成

- Chat Worker 會在公共房間為每個連線分配 `player_001`、`player_002`……，並在 `chat.ready` 與訊息 sender 提供伺服器產生的編號／顯示名稱。
- 前端 Chat Store 保存自己的 identity，聊天室面板顯示「你的編號」與每則訊息的玩家編號。
- 驗證：Chat Worker 4/4、Worker 全套 70/70、Chat Runtime 3/3、magic-siege Build 通過。
- 尚未部署本輪變更；需發布平台 Chat 新版本後，magic-siege 才會在既有網址看到編號。

## 2026-10-27｜Platform Chat 自己訊息辨識樣式

- 聊天面板依伺服器分配的 `playerId` 比對自己的訊息，套用淡色外框與淡背景；不信任客戶端自報身份。
- `npm run test:chat` 3/3、magic-siege Cloudflare Build 通過。
- 已發布：Platform Chat `dep_platform-chat_v0.1.4` 與 magic-siege `dep_magic-siege_v0.1.45`；兩個 Workflow、WebSocket smoke、Static SPA smoke 與 verified deployment state 均通過。
## 2026-10-27｜Platform Chat namespace rollover

- 發現既有 Durable Object `magic-siege:public` 熱執行個體仍執行舊版程式，故線上仍回傳 `anonymous_*`；不是前端身份比對錯誤。
- Chat Worker 改用 `CHAT_NAMESPACE_VERSION=2` 建立新 namespace，避免舊房間執行個體遮蔽玩家編號更新。
- 已發布 Platform Chat `dep_platform-chat_v0.1.5`；遠端 `chat.ready` 已確認回傳 `player_001`／玩家001。

## 2026-10-27｜M4-A 純 Container 基準測試

- 新增 `platform/frontend/scripts/container-benchmark.mjs` 與 `npm run benchmark:container`，直接使用原始 `Container`，測量單一／三實例生命週期、三實例各自 Store 更新，以及 1,000 次建立／銷毀循環。
- 基準通過：三 Container 建立／銷毀中位數 0.0194 ms；三 Container 各更新 1,000 次中位數 4.9485 ms；循環 1,000 次中位數 0.4815 ms。
- 報告：`_workspace/_reports/2026-10-27_platform_chat_m4a_container_benchmark/RESULT.md`；M4-A 前四項已勾選，Game + Chat 完整負載仍待 M4-B。
- 唯一下一步：進行本地模擬訊息與真實 WebSocket 的 Game + Chat 負載測試，觀察 FPS、訊息延遲、DOM 更新與斷線資源釋放。

## 2026-10-27｜M4-B 首輪 Chat 負載測試

- 新增 `platform/frontend/scripts/chat-load-benchmark.mjs` 與 `npm run benchmark:chat-load`，完成 0／5／50／200 則／秒的本地 Chat Store 負載矩陣；200 則輸入在 ring buffer 上限 100 下保留 60 則，沒有無限增長。
- 新增 `platform/worker/scripts/benchmark-chat-remote.mjs`，Staging 兩連線、20 則真實 WebSocket 廣播／ack 通過，p95 延遲 150.55 ms；結果見 `_workspace/_reports/2026-10-27_platform_chat_m4b_load_benchmark/`。
- `npm run test:chat` 3/3、`npm run test:game` 8/8 通過。
- 尚未完成瀏覽器 DOM／p5.js FPS、手機背景切回與長時間記憶體測試；下一步需用實際瀏覽器做 M4-C（裝置驗證）再決定是否進 M5。

## 2026-10-27｜M4-C 首輪瀏覽器驗證

- Staging 瀏覽器驗證通過：聊天室收合／展開、玩家編號、已連線狀態、重新載入後重新連線均正常；收合時不遮擋遊戲畫布。
- 驗證報告：`_workspace/_reports/2026-10-27_platform_chat_m4c_browser_verification/RESULT.md`。
- 尚未完成：真實 iOS Safari／加入主畫面背景切回、低階手機 FPS、長時間記憶體與斷線重連裝置測試。
- 唯一下一步：在使用者手機上完成 M4-C 裝置驗收；若通過，再進入 M5 第二個 Project 移植驗證。

## 2026-10-27｜M4-C 裝置驗收完成／M5 首輪移植

- 使用者確認手機手測可以；M4-C 首輪裝置驗收完成，剩餘僅低階手機長時間與背景切回的補充測試。
- `game-demo` 已掛載同一平台 Chat Runtime：Page 只建立 `Chat`／`ChatPanel`，卸載時 dispose，沒有複製平台核心。
- `game-demo` 使用獨立 `game-demo` room namespace；`npm run test:game` 9/9、`VITE_PROJECT=game-demo npm run build:cloudflare`、deployment plan 測試通過；結果見 `_workspace/_reports/2026-10-27_platform_chat_m5_game_demo_portability/RESULT.md`。
- 唯一下一步：建立或確認第二個 Project 的 Staging 發布入口，使用獨立 room namespace 做跨 Project 隔離測試；目前未部署。

## 2026-10-27｜M5 Staging 部署前隔離驗收

- `https://game-demo-staging.takoson68.workers.dev/` HTTP 200，既有入口可存取。
- Worker Chat 隔離測試 4/4 通過：不同 room 與不同 projectId 不互相廣播。
- 本輪未建立 Deployment、未向公開聊天室送出測試訊息；報告見 `_workspace/_reports/2026-10-27_platform_chat_m5_staging_preflight/RESULT.md`。
- 已發布 `dep_game-demo_v0.1.5`，Workflow `40443472096` 成功，網址 `https://game-demo-staging.takoson68.workers.dev/` 回應 HTTP 200。

## 2026-10-27｜M5 roomId 連線修正與雙站重新發布

- 發現根因：Chat 建立 WebSocket 時未把 `roomId` 放入 URL，兩個 Project 都落到 Worker 預設 `public` room。
- 修正 `buildChatConnectionUrl()` 並新增 runtime 測試；Chat 4/4、Game 9/9、magic-siege／game-demo build 均通過。
- 已發布 `dep_game-demo_v0.1.6`（Workflow `40443860075`）與 `dep_magic-siege_v0.1.47`（Workflow `40443860035`），報告見 `_workspace/_reports/2026-10-27_platform_chat_m5_room_isolation_fix/RESULT.md`。
- 唯一下一步：使用者重新整理兩個網址後，各送一則測試訊息，確認 `game-demo` 與 `public` room 不互相收到。

## 2026-10-27｜Chat 標題顯示目前玩家編號

- Chat 標題改為 `公共聊天室・玩家XXX`；尚未取得伺服器身分時回退為 `公共聊天室`。
- `dep_game-demo_v0.1.7`（Workflow `40444022863`）與 `dep_magic-siege_v0.1.48`（Workflow `40444022843`）均成功。
- 瀏覽器重新載入 magic-siege 後已確認標題顯示 `公共聊天室・玩家011`。

## 2026-10-27｜Chat 標題改為聊天室識別

- 使用者確認標題應顯示聊天室，而非玩家；標題已改為 `聊天室・public`／`聊天室・game-demo`，玩家編號仍保留在展開內容。
- `dep_game-demo_v0.1.8`（Workflow `40444244504`）與 `dep_magic-siege_v0.1.49`（Workflow `40444244576`）均成功。
- 以 `?v=0.1.49` 重新載入 magic-siege 已確認畫面顯示 `聊天室・public`；若瀏覽器仍顯示舊標題，請加版本 query 或強制重新整理以清除舊 bundle cache。

## 2026-10-27｜平台聊天室管理入口（未部署）

- Chat Worker 新增 Durable Object 房間目錄：WebSocket 首次連線會自動註冊房間，管理 API 支援公開列出、`super_admin` 建立／改名／停用。
- 管理 API 由 Chat Worker 轉向既有 `dineCore` `/api/session`，以 `X-Project: dineCore` 與 Bearer token 驗證資料庫中的 `super_admin`；前端不自行信任角色。
- 新增平台共用 `platform/frontend/src/chat/ChatRoomAdminPanel.vue`，dineCore 僅以 `chat-admin` 模組掛載 `/staff/platform/chat-rooms` 管理入口。
- 驗證：Chat Worker 5/5、Chat Worker dry-run、`VITE_PROJECT=dineCore npm run build:cloudflare` 通過。
- 尚未部署；下一步是依使用者授權發布 Chat Worker 與 dineCore，並以既有 dineCore super_admin 登入測試建立、改名、停用及跨 Project 自動出現。

## 2026-10-27｜平台聊天室管理入口已發布

- Commit `dd14bf3` 已推送至 `world-oop`，並建立 `dep_platform-chat_v0.1.6`、`dep_dinecore_v0.1.1`。
- Chat Worker Workflow `40449039297` 成功；公開 `/api/chat/rooms` 回應 HTTP 200，目前已列出 `public` 房間。
- dineCore Workflow `40449039658` 成功；`https://dinecore-staging.takoson68.workers.dev/staff/platform/chat-rooms` 回應 HTTP 200。
- 兩個 Workflow 的 Worker 測試、Build、部署、公開端點、驗證流程與 verified deployment state 均通過。
- 待使用者以既有 `dineCore super_admin` 登入 dineCore，進入「平台聊天室」完成建立、改名、停用的端對端人工驗收。

## 2026-10-27｜聊天室 10 分鐘閒置斷線（未部署）

- Chat Worker 對每條 WebSocket 連線設定 10 分鐘閒置計時器；收到有效客戶端事件會重設計時，逾時以專用 close code `4000`／`idle_timeout` 關閉。
- 前端 `ConnectionService` 收到閒置關閉後停止自動重連，避免閒置連線被無限重建；使用者重新展開聊天室或聚焦輸入框時才重新連線。
- 驗證：Chat Runtime 5/5、Chat Worker 5/5、Worker dry-run、dineCore Cloudflare build 通過。
- 尚未部署；需另建立 `dep_platform-chat` 與受影響 Project 的新版本後，才可在線上以 10 分鐘規則驗收。

## 2026-10-27｜dineCore 平台聊天室測試帳號

- 已在遠端 `dineCore` D1 建立原有快速登入使用的 `manager` 測試帳號，角色為 `manager`、狀態啟用；密碼只以 scrypt 雜湊保存，未寫入程式或報告。
- 原先為了測試平台聊天室暫設的 `super_admin` 角色已修正回 `manager`，以符合 dineCore 快速登入與既有 mock 行為。
- dineCore `/api/login` 與 `/api/session` 驗證成功。
- 針對 Chat Worker 寫入權限驗證發現跨 Worker `/api/session` GET 可能命中快取，已補上 `cache: 'no-store'` 與 `Cache-Control: no-cache`；修正尚未部署。
- 待下一次 Chat Worker 發布後，再用此帳號完成聊天室建立／改名／停用端對端驗收。

## 2026-10-27｜閒置斷線與驗證快取修正已發布

- `dep_platform-chat_v0.1.7`、`dep_magic-siege_v0.1.50`、`dep_game-demo_v0.1.9` 已成功部署。
- Workflow：`40450044037`、`40450044498`、`40450044676`；三個 staging Smoke Gate 均通過。
- Chat Worker `/api/chat/rooms` HTTP 200；magic-siege 與 game-demo 公開入口 HTTP 200。
- 10 分鐘閒置斷線與身份驗證 `no-store` 修正已上線；dineCore `manager` 測試帳號仍維持原本 `manager` 角色。

## 2026-10-27｜建立平台聊天室 super_admin 並修正跨 Worker 驗證

- 已在遠端 `dineCore` D1 建立獨立的 `super_admin` 測試帳號（帳號密碼已直接交付使用者，未寫入文件）；原有 `manager / manager123` 仍維持 `manager` 快速登入用途。
- `dep_platform-chat_v0.1.10` 已發布，Workflow `40456608416` 成功；Chat Worker 改用 `dinecore-staging` Service Binding 驗證平台管理員，避免跨 Worker HTTP 子請求回 404。
- 已以新 `super_admin` 登入並完成聊天室管理 API Smoke：建立房間 HTTP 201、停用房間 HTTP 200；測試房間已停用，不會留在公開房間清單。
- 管理入口：`https://dinecore-staging.takoson68.workers.dev/staff/platform/chat-rooms`。使用 `manager` 登入會回到 manager dashboard，必須改用 `super_admin` 登入。
- `dep_dinecore_v0.1.2` 已發布聊天室管理頁的「進入聊天室」與即時對話框；線上已驗證可展開 `聊天室・public` 並顯示訊息輸入框。
- `dep_dinecore_v0.1.3` 已發布登入頁的兩組測試帳號快速填入：`manager / manager123` 與 `super_admin / superadmin123`。
- `dep_dinecore_v0.1.4` 已發布：點選「進入聊天室」後直接展開訊息對話框，不需再按第二次展開；Workflow `40461158823` 成功。

## 2026-10-27｜聊天室新訊息自動捲到底部

- `ChatPanel` 的訊息區現在會在新訊息加入及展開對話框時自動捲到最底，避免新訊息被留在捲軸下方看不到。
- `npm run test:chat` 5/5、dineCore build 通過。
- 已發布 `dep_magic-siege_v0.1.51`、`dep_game-demo_v0.1.10`、`dep_dinecore_v0.1.5`；magic-siege Workflow `40461769564`、game-demo Workflow `40461770035` 已成功。

## 2026-10-27｜聊天室收合未讀提示

- `ChatPanel` 收合時收到新訊息會顯示未讀數，展開後清除並捲到最新訊息。
- 已發布 `dep_magic-siege_v0.1.52`、`dep_game-demo_v0.1.11`、`dep_dinecore_v0.1.6`，三個 Workflow 均成功。

## 2026-10-27｜訊息時間與聊天室寬度調整

- 每則訊息右側顯示半透明、較小兩級的 `HH:MM` 時間。
- 聊天視窗展開後右側新增可拖曳寬度把手，寬度限制 240～520px。
- `npm run test:chat` 8/8、dineCore build 通過；已發布 `dep_magic-siege_v0.1.54`、`dep_game-demo_v0.1.13`、`dep_dinecore_v0.1.8`，三個 Workflow 均成功。

## 2026-10-27｜聊天室面板結構與時間欄位修正

- 修正 `ChatPanel.vue` Pug 縮排，讓標題、訊息與輸入框正確留在聊天面板內；右側拖曳寬度把手仍保留。
- 修正訊息時間欄位對應：Worker 廣播使用 `serverTime`，前端現在以 `serverTime`（並相容 `timestamp`）顯示右側半透明小字 `HH:MM`。
- 驗證：`npm run test:chat` 8/8、`VITE_PROJECT=magic-siege npm run build:cloudflare` 通過。
- 已發布 `dep_magic-siege_v0.1.55`、`dep_game-demo_v0.1.14`、`dep_dinecore_v0.1.9`（面板結構修正），以及 `dep_magic-siege_v0.1.56`、`dep_game-demo_v0.1.15`、`dep_dinecore_v0.1.10`（時間欄位修正）；六個 Workflow 均成功。

## 2026-10-27｜聊天室連線狀態燈

- 聊天室標題前新增狀態燈：綠色代表線上、黃色代表連線中／重試中、灰色代表離線或尚未連線；同時提供狀態的無障礙標籤。
- 驗證：`npm run test:chat` 8/8、`VITE_PROJECT=magic-siege npm run build:cloudflare` 通過；線上 `v0.1.57` 已確認連線中黃色、連線後綠色。
- 已發布 `dep_magic-siege_v0.1.57`、`dep_game-demo_v0.1.16`、`dep_dinecore_v0.1.11`，三個 Workflow 均成功。

## 2026-10-27｜切換聊天室後歷史訊息未載入修正

- 原因：管理端切換聊天室時會建立新的 `Chat`，但 Vue 重用已展開的 `ChatPanel`，沒有重新呼叫新聊天室的 `start()`；因此畫面顯示空白，但伺服器訊息沒有被刪除。
- 修正：監聽 `props.chat` 變更，面板已展開時自動啟動新連線並載入該聊天室歷史訊息。
- 驗證：`npm run test:chat` 8/8、`VITE_PROJECT=dineCore npm run build:cloudflare` 通過。
- 已發布 `dep_magic-siege_v0.1.58`、`dep_game-demo_v0.1.17`、`dep_dinecore_v0.1.12`，三個 Workflow 均成功。
# 2026-12-07｜eatGoMap 旅遊日誌 M2 進度

- 依執行書持續完成日期分頁、已選打卡與足跡同步、詳情照片佔位／心得、「查看地圖」聚焦、展示資料重置；修正樣本日誌時間欄位與無效時區處理。
- 瀏覽器確認台北樣本日誌 5 筆打卡、日期篩選 3 筆、詳情返回地圖聚焦。`test:eatgomap-journal`、eatGoMap Cloudflare Build、`git diff --check` 通過（新增時間測試後須重跑）。
- M1 未結案：真實收藏與打卡回歸、模組拔除驗證尚未完成。M2 未結案：新建／編輯／排除、零筆與手機流程尚待完整驗收。後端 API 契約仍未定。
- 早前一般 Build 產生的 `platform/backend/public` 資產變動仍留在工作樹，來源與保留方式待確認；本輪未清理或覆蓋。

## 2026-12-07｜eatGoMap 收藏雙頁籤與後端休眠等待

- `map-home` 新增「附近收藏／所有收藏」頁籤；完整清單以無位置參數讀取後端所有分頁，頁面每 10 筆分頁。附近清單仍使用位置與半徑查詢。
- 進站立即讀取本機 IndexedDB，但等候後端逾 2 秒才顯示快取；後端成功回應後改用後端清單。快取顯示期間停用編輯與移除；無位置時提示切到所有收藏。
- 完整清單成功後才以其校正 `places` IndexedDB：保留本機 Google Details，更新現有紀錄並清除後端已不存在的收藏。附近或失敗回應不做整庫清除。
- 合規複查：修改侷限於 eatGoMap `map-home` Store／Page；後端 API 仍為收藏事實來源，IndexedDB 僅為暫時投影；未變更 World、共用平台、Container 註冊或後端。符合本輪 World 00–09、Engineering 與模組邊界檢查點。
- 驗證：`VITE_PROJECT=eatGoMap npm run build:cloudflare`、`git diff --check` 通過。尚未以真實後端休眠與瀏覽器定位狀態做端到端驗證。既有 `platform/backend/public` 變動來源未明，本輪未處理。

### 收藏頁驗收補記

- 本機模擬 API：快速回應直接顯示後端 12 筆；延遲 4.5 秒時先看到載入狀態，約 2 秒後顯示 IndexedDB 12 筆且編輯／移除停用，完整兩頁回應後切換成後端排序並啟用操作；HTTP 503 時保留快取並顯示錯誤狀態。
- 真實 API 的瀏覽器驗收：無定位時附近頁顯示位置提示；所有收藏取得 20 筆並分成兩頁，下一頁有 10 筆。驗收時修正頁首／導覽原先顯示附近數量 0 的問題，改以完整清單 20 筆計數，複查通過。
- 修正後 eatGoMap Cloudflare Build 與 `git diff --check` 通過；修改仍只在 `map-home`，快取不取代後端真實資料。真實伺服器休眠與定位授權的端到端情境尚未測試；模擬測試已覆蓋時間切換及故障行為。

### 附近收藏快取修正

- 使用者實測發現附近頁仍會卡頓。查明本機距離篩選只讀 `google_details.coordinates`，但許多收藏僅有後端 `latitude`／`longitude`；且定位要等待 `/me` 與地圖初始化。
- `map-home/favoriteDistance.js` 改為優先 Google Details 座標，缺少時用後端收藏座標；加入有效範圍檢查。收藏頁進入時便開始定位，可在 `/me` 等待中計算本機附近收藏。保存兩小時內的上次位置至本 Project IndexedDB 作為定位尚未完成時的暫時範圍，介面明示使用上次位置；取得新位置後更新並再向後端查詢。未登入時不發出收藏 API 請求。
- 驗證：`node --test scripts/test-eatgomap-favorite-distance.mjs` 2/2；eatGoMap Cloudflare Build 通過。真實裝置定位授權與慢速網路仍待使用者實測。合規複查：變更只在 eatGoMap `map-home` 頁面、純函式與測試；IndexedDB 僅作暫時顯示與位置提示，後端收藏資料仍是準確來源，未改 World／平台／API 契約。

### 2026-12-07｜附近快取慢速驗收與 Staging 發布

- 用獨立本機測試站模擬固定定位及 `/me`、收藏 API 各延遲 4.5 秒：先見到 IndexedDB 的 3 筆舊附近收藏且編輯停用，後端回應後變成 2 筆新收藏，已刪除項目從畫面消失。測試中修正有卡片時仍顯示「還沒有收藏地點」的空狀態問題；臨時 Vite 測試設定已移除，模擬伺服器已停止。
- 部署白名單：`map-home/pages/index.vue`、`map-home/store.js`、`map-home/favoriteDistance.js`、`scripts/test-eatgomap-favorite-distance.mjs`。其他既有工作樹變更未納入。`node --test scripts/test-eatgomap-favorite-distance.mjs scripts/test-eatgomap-journal.mjs` 22/22、eatGoMap Cloudflare Build、`git diff --cached --check` 通過。依 World／Engineering 檢查，責任仍在 Project Module，IndexedDB 僅供短暫投影，收藏 API 仍為事實來源；未更動平台或 World。
- Commit `8c026ada52380e6cbd2ee2fe6c3521136f82ce86` 已推送 `world-oop`；新 Tag `dep_eatgomap_v0.1.31` 已推送。GitHub Actions Run `47800703552` 成功，Release ZIP／manifest／checksum 已建立；GitHub Deployment `8345043548` 記錄 `staging/eatgomap-staging`、`smoke: passed`、Cloudflare Version `9028c01d-eb73-4428-8ac0-bee406d72ccd`。Staging `/` 與 `/favorites` 回應 HTTP 200。
