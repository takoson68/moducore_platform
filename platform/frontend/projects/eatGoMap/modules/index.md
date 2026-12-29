# eatGoMap Modules 規劃入口

本目錄是 `eatGoMap` 的模組收集入口；`modules/index.js` 依平台 Module Runtime 掃描並安裝 Project 宣告的模組。

## 目前模組

- `map-canvas`：元件模組（Component Module），不輸出頁面與路由，只經 Container 註冊 `eatGoMapMapCanvasStore`，提供 Google 地圖載入與足跡繪製能力；使用端須先以 `world.hasStore` 確認，缺席時自行退回。入口見 [`map-canvas/index.md`](./map-canvas/index.md)，決策見 [`D010`](../decisions/D010_map_canvas_component_module.md)。
- `map-home`：地圖首頁、Tako／Julie 登入、共同收藏、個人 Check-in 與 Place 留言。Google 地圖經 `map-canvas` 能力載入。合作方 API 是共同資料事實來源；IndexedDB 只保存 Place 主紀錄與 Google Details 快取。Check-in 與留言直接讀寫 Production API，不另建本機假持久化。現行決策見 [`D009_partner_place_api.md`](../decisions/D009_partner_place_api.md)；D006–D008 為暫用 Worker／D1 階段紀錄。首頁 `/` 接受路由參數 `q`（預填搜尋關鍵字並查詢）、`return`（站內且存在的路由才顯示「回到日誌」橫幅）與 `place`（後端 Place id，地圖與收藏就緒後開啟該收藏卡片並移除參數），供其他模組帶入意圖，例如日誌補打卡找不到收藏時、排行頁點選店家時。地圖左下角（原皇冠位置）為待吃名單入口；收藏卡片提供「加入新店探索」與「推薦」，標記存於我們的 Worker＋D1；地圖左下角（指南針）開啟新店探索面板。
- [`meetups`](./meetups/index.md)：聚會清單、詳情、意願回覆、編輯與取消。經 UI 插槽 `eat-go-map-overlay` 掛在地圖上，無獨立路由，缺席時地圖照常。
- [`notifications`](./notifications/index.md)：元件模組，提供站內通知、未讀、桌面徽章與推播。缺席時其他功能照常。
- `ranking`：底部導覽「排行」頁，目前提供評分榜（由 `map-home` 原區域評分榜移入），票選榜預留；收藏與登入資料經 Container 取得，入口見 [`ranking/index.md`](./ranking/index.md)。
- `travel-journal`：獨立的共享旅遊日誌展示模組，第一版以固定假資料建立、調整與檢視足跡；入口及責任見 [`travel-journal/index.md`](./travel-journal/index.md)。M0–M2 已驗收（2026-12-07），待 M3 兩位成員試用；資料只經 `journalRepository.js`，尚未串接後端。

規劃中的後續能力包含照片與旅遊日誌；正式模組拆分須在對應里程碑開始前另行確認。
