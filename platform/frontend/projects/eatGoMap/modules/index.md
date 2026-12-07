# eatGoMap Modules 規劃入口

本目錄是 `eatGoMap` 的模組收集入口；`modules/index.js` 依平台 Module Runtime 掃描並安裝 Project 宣告的模組。

## 目前模組

- `map-canvas`：元件模組（Component Module），不輸出頁面與路由，只經 Container 註冊 `eatGoMapMapCanvasStore`，提供 Google 地圖載入與足跡繪製能力；使用端須先以 `world.hasStore` 確認，缺席時自行退回。入口見 [`map-canvas/index.md`](./map-canvas/index.md)，決策見 [`D010`](../decisions/D010_map_canvas_component_module.md)。
- `map-home`：地圖首頁、Tako／Julie 登入、共同收藏、個人 Check-in 與 Place 留言。Google 地圖經 `map-canvas` 能力載入。合作方 API 是共同資料事實來源；IndexedDB 只保存 Place 主紀錄與 Google Details 快取。Check-in 與留言直接讀寫 Production API，不另建本機假持久化。現行決策見 [`D009_partner_place_api.md`](../decisions/D009_partner_place_api.md)；D006–D008 為暫用 Worker／D1 階段紀錄。首頁 `/` 接受路由參數 `q`（預填搜尋關鍵字並查詢）與 `return`（站內且存在的路由才顯示「回到日誌」橫幅），供其他模組帶入搜尋意圖，例如日誌補打卡找不到收藏時。
- `travel-journal`：獨立的共享旅遊日誌展示模組，第一版以固定假資料建立、調整與檢視足跡；入口及責任見 [`travel-journal/index.md`](./travel-journal/index.md)。M0–M2 已驗收（2026-12-07），待 M3 兩位成員試用；資料只經 `journalRepository.js`，尚未串接後端。

規劃中的後續能力包含照片與旅遊日誌；正式模組拆分須在對應里程碑開始前另行確認。
