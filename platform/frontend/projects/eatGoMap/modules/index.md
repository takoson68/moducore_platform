# eatGoMap Modules 規劃入口

本目錄是 `eatGoMap` 的模組收集入口；`modules/index.js` 依平台 Module Runtime 掃描並安裝 Project 宣告的模組。

## 目前模組

- `map-home`：地圖首頁、Tako／Julie 登入、共同收藏、個人 Check-in 與 Place 留言。合作方 API 是共同資料事實來源；IndexedDB 只保存 Place 主紀錄與 Google Details 快取。Check-in 與留言直接讀寫 Production API，不另建本機假持久化。現行決策見 [`D009_partner_place_api.md`](../decisions/D009_partner_place_api.md)；D006–D008 為暫用 Worker／D1 階段紀錄。

規劃中的後續能力包含照片與旅遊日誌；正式模組拆分須在對應里程碑開始前另行確認。
