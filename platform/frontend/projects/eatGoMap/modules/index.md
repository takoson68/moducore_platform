# eatGoMap Modules 規劃入口

本目錄是 `eatGoMap` 的模組收集入口；`modules/index.js` 依平台 Module Runtime 掃描並安裝 Project 宣告的模組。

## 目前模組

- `map-home`：地圖首頁、Tako／Julie 登入與共同收藏頁面。合作方 Place API 是收藏事實來源；IndexedDB 以後端 `id` 保存 Place 主紀錄，Google Details 另存於 `google_details`，`custom_*` 由兩人共享。缺漏或超過 30 天時以 `google_place_id` 更新 Google 詳情，同一 ID 連續失敗兩次後停止自動呼叫。現行決策見 [`D009_partner_place_api.md`](../decisions/D009_partner_place_api.md)；D006–D008 為暫用 Worker／D1 階段紀錄。

規劃中的後續能力包含地點 Check-in、照片與旅遊日誌；正式模組拆分須在對應里程碑開始前另行確認。
