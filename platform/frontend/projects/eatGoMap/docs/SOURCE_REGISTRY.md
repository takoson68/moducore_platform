# eatGoMap 資料來源登錄

## 1. 初步需求探索文件

- 名稱：美食 × 旅行打卡地圖＋旅遊日誌：初步需求探索
- 來源：[HackMD](https://hackmd.io/@eat-travel-map/rklYVFvpGe)
- 文件日期：2026 年 11 月 3 日
- 讀取日期：2026 年 11 月 4 日
- Project 原文快照：[`sources/HACKMD_INITIAL_REQUIREMENTS_2026-11-04.md`](./sources/HACKMD_INITIAL_REQUIREMENTS_2026-11-04.md)
- 用途：前後端分工、地圖區、打卡、照片、旅遊日誌、使用者識別與待確認事項的原始討論依據。
- 狀態：外部文件，內容可能持續變更；Project 已保存本次 Markdown 原文快照，`PROJECT_BRIEF.md` 則保存整理後的專案理解。

## 2. 手機介面草稿

- 原始檔名：`大阪食旅共享地圖與日誌.png`
- 原始位置：使用者提供的本機下載檔案。
- Project 備份：[`assets/大阪食旅共享地圖與日誌.png`](./assets/大阪食旅共享地圖與日誌.png)
- SHA-256：`0bbe893735acb502aa6689e1e40e6e33378042431d365e52b01a9f523ada288a`
- 用途：保存地圖首頁、地點／打卡 Bottom Sheet 與旅遊日誌列表的視覺方向。
- 狀態：介面草稿，不代表最終視覺或已完成實作。

## 3. 對話確認

- 初期只供兩位專案成員私人使用，防止身分冒用不是第一階段需求。
- 身分方案可延後擴充，現階段不阻擋地圖與打卡規劃。
- Project 暫定正式目錄識別名稱為 `eatGoMap`。
- 早期對話階段原先只建立 Project 目錄與文件備份；該敘述已不代表目前實作狀態。

## 4. 現行實作狀態

- `project.config.js` 已啟用 `map-home` 模組，並由 `/` 公開路由提供可執行的地圖首頁。
- Project 已具備 `layout/`、`modules/` 與 `styles/` 實作；Google Maps、Places 搜尋、單次瀏覽器定位，以及 Worker API／D1 Place ID 收藏流程均已接入。
- 地點詳情與使用者自訂欄位目前由 `map-home` Store 經 `world.iDB` 保存於瀏覽器；現行資料流以 [`../decisions/D008_place_id_indexeddb_cache.md`](../decisions/D008_place_id_indexeddb_cache.md) 為準。
- 打卡、留言、評分與照片仍是頁面內的示意互動，尚未接入正式後端持久化；旅遊日誌頁目前仍為未開放提示。
- 本登錄只說明來源與來源後續狀態；專案方向以 [`../PROJECT_CONTEXT.md`](../PROJECT_CONTEXT.md) 為準，實作現況須由設定、原始碼與驗證結果確認。
