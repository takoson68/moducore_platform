# eatGoMap 合作方 API 契約與目前前端資料比對

日期：2026-12-01（Asia/Taipei）

依據：合作方提供的《Eat Travel Map API v1 契約草案》（2026-11-30）、目前 `eatGoMap` Project 設定與 `map-home` 實作、2026-11-30 API 實測地圖。

## 摘要

合作方 API 草案涵蓋第一階段的使用者登入、共同收藏地點、共同地點自訂欄位與文字版個人打卡，共列 14 個端點；以功能範圍而言，第一階段主要資料流程已有對應端點，目前不是「整個收藏或打卡 API 缺漏」。但是前端尚未串接合作方 API，暫用 Worker 收藏 API 也不能直接替換：兩者的路徑、ID 型別、資料結構、身分模型和自訂欄位責任均不同。

草案明確包含 `custom_note`，且 PATCH `/places/{place}` 可由兩位使用者共同編輯，符合兩人共用地點備註的產品需求。草案也包含 check-in 的 `comment` 與 `personal_rating`；它們是個人打卡內容，不等同目前 UI 上獨立的地點「留言」分頁。獨立留言討論未列在 MVP 端點中，維持下一版功能的判斷。

## 合作方契約涵蓋範圍

草案列出 14 個端點：

| 功能 | 契約端點 | 契約狀態 | 2026-11-30 實測 |
|---|---|---|---|
| 使用者選擇與 token | `GET /users`、`POST /auth/tokens`、`GET /me`、`DELETE /auth/token` | 契約明列 | 四個端點皆曾測試；正常登入、身份查詢及撤銷通過。撤銷後或缺少 token 的 `/me` 實際回 HTTP 500，和草案約定的 HTTP 401 不符 |
| 共同收藏列表 | `GET /places` | 契約明列，支援分類、建立者、打卡狀態、分頁 | 未測 |
| 新增／取得／編輯／移除共同地點 | `POST /places`、`GET /places/{place}`、`PATCH /places/{place}`、`DELETE /places/{place}` | 契約明列 | 未測 |
| 共同自訂地點資料 | `PATCH /places/{place}` 的 `custom_name`、`custom_address`、`custom_phone`、`custom_note`、`custom_rating` | 契約明列；兩位使用者均可編輯；明確送 `null` 可清除 | 未測；`custom_note` 符合兩人共用備註需求 |
| 建立與讀取個人打卡 | `POST /check-ins`、`GET /check-ins`、`GET /check-ins/{checkIn}` | 契約明列；列表可按使用者或地點篩選 | 未測 |
| 編輯／刪除自己的打卡 | `PATCH /check-ins/{checkIn}`、`DELETE /check-ins/{checkIn}` | 契約明列；他人修改／刪除應回 HTTP 403 | 未測 |
| 打卡評分與心得 | check-in 的 `personal_rating`、`comment` | 契約明列；評分可半分遞增，心得上限 2,000 字 | 未測 |
| 獨立地點留言串 | 無對應端點 | 不在此 MVP 契約範圍 | UI 已以「下一版開放功能」覆罩；和契約範圍一致 |
| 照片、旅程、日誌 | 草案明確排除照片、R2、Trip、垃圾桶與資料恢復 UI；無相應端點 | 不屬本次 MVP | UI 有照片示意，日誌頁為未開放；不能當成已由本 API 支援 |

注意：契約列出不等於後端已實作或已驗證。除上述四個登入端點以外，其餘端點尚無本次實測證據；完整契約內容來自使用者提供的 2026-11-30 草案附件，HackMD 網頁目前仍回 403。

## 目前前端與暫用 API 現況

| 資料／畫面 | 現行來源與行為 | 與合作方契約的差異／串接事項 |
|---|---|---|
| 身分 | 前端選擇 `male`／`female`，由平台 Store 保存在本機；沒有合作方 token 傳輸 | 合作方以 `avatar_code: tako`／`julie` 登入。需將 UI 身分 ID 映射到合作方使用者，並新增 token 建立、持有、`/me` 與撤銷流程；不能直接沿用目前會員 ID |
| 收藏事實 | 暫用 `/api/eatgomap/favorites`；D1 僅保存 Google Place ID，請求使用字串 `placeId`，Worker 端未採用合作方 token | 合作方採 `/places`，回傳整數 `id` 和 `google_place_id`。目前 `favoriteId()` 把回傳 ID 當字串 Place ID 使用，整合時必須分清資料庫 place ID 與 Google Place ID，並更新 Store／快取鍵與 API client |
| 收藏自訂欄位 | `customName`、`customAddress`、`personalNote` 由 `world.iDB` 存在目前瀏覽器；未跨瀏覽器共享 | 合作方把共同欄位存在 Place，透過 PATCH 同步；需把目前個人欄位映射到 `custom_name`、`custom_address`、`custom_note`，並確認電話、評分欄位的 UI／保存責任 |
| 固定地圖資料 | `map-home/pages/index.vue` 有五筆大阪示意標記（店家與景點），例如難波拉麵店、大阪城 | 這些是畫面原型資料，不是合作方地點 API 回傳。串接後共同收藏應來自 `/places`；Google Place 詳情仍由前端以 `google_place_id` 查詢 |
| 打卡列表 | 開啟收藏詳情時在頁面記憶體產生兩筆示例紀錄；新增紀錄只在目前頁面暫存，刷新即失 | 合作方有持久化的文字 check-in API，兩人都能讀取、只有本人能編輯／刪除。UI 可映射使用者、造訪日期時間、時區、個人評分與 comment；目前沒有 API 呼叫 |
| 打卡表單 | 原型目前評分以整數星星選取，心得欄 maxlength 300；時間由前端顯示目前時間，未提供補登流程 | 契約允許 0.5 間隔、心得 2,000 字，支援 realtime/backfill、IANA timezone、空時間補登。需調整表單與驗證以符合契約，並新增補登能力或明確暫緩 |
| 打卡照片 | 只有示意照片數量與「新增照片」佔位，沒有二進位或 metadata 儲存 | 本 MVP 明確排除照片，因此可保留視覺佔位但應避免呈現成已可上傳；照片 API/R2 尚待下一階段契約 |
| 留言分頁 | 目前頁面記憶體中有兩則示例留言及示意輸入框；整個內容被 inert 遮罩與「下一版開放功能」覆蓋 | API 契約沒有獨立留言端點。保持目前下一版提示合適；不應把 check-in `comment` 誤認為地點留言串 |
| 旅遊日誌 | 頁面呈現尚未開放提示，沒有持久資料或 API | Trip／旅程 API 不在 MVP 草案，現況相符 |

## 可否以目前合作方 API 取代暫用 API

**功能覆蓋：** 第一階段文字資料大致足夠。端點能支援登入、共同收藏與篩選、地點自訂名稱／地址／電話／備註／共同評分、建立與查看兩人的 check-in，以及修改或刪除自己的 check-in。獨立留言串、照片與旅程屬後續範圍，不能以本草案實作。

**直接替換：** 目前不能只更換 base URL。前端至少需要身分/token、API client、Place ID 對應、收藏資料正規化、`world.iDB` 共同欄位遷移、check-in API 與列表 UI 調整。合作方資料庫中的 Place 整數 ID 與 Google Place ID 是兩種不同識別碼。

**實際可替換的條件：** 在合作方端點完成部署並逐項實測、`/me` 未授權錯誤修正或確認後，完成上述前端 mapping，並以兩個瀏覽器登入 Tako／Julie 驗證共享收藏、共享 `custom_note`、各自 check-in 與權限後，才能確認替換完成。當前只實測了身份與 token 主流程，尚不能宣稱可替換。

## 尚待確認／逐步實測

1. 逐項測試九個未實測的 `/places`、`/check-ins` CRUD 端點，確認實際 response 與草案 schema 一致。
2. 將有效 token、缺少 token、撤銷 token 分別測試；後兩者目前 `/me` 回 HTTP 500，契約預期 HTTP 401。
3. 以 Tako 與 Julie 各自登入不同瀏覽器，驗證共同收藏、任一人編輯共同 `custom_note` 後另一人讀到更新，以及 check-in 作者／擁有權。
4. 測試 0.5 評分、`comment: null`、2,000 字上限、補登無時間、timezone、刪除本人與操作對方紀錄的 403。
5. 契約草案待確認：重複收藏行為正文寫 `409`，但討論欄建議直接回既有 Place 並以 `200` 成功；需要統一後再按固定預期測試。分頁 `per_page`、Google Places 批次／快取、`is_archived`、篩選組合、地點下的 check-in 巢狀路徑也仍是待討論項目。

## 來源邊界

- 合作方契約：使用者於 2026-11-30 提供的《Eat Travel Map API v1 契約草案》附件；狀態是前後端討論用第一版草案，不視為已部署實作。
- 實測：[`PARTNER_API_TEST_MAP.md`](../../platform/frontend/projects/eatGoMap/docs/PARTNER_API_TEST_MAP.md)。
- 現行前端：`platform/frontend/projects/eatGoMap/project.config.js`、`modules/map-home/api/favoritesApi.js`、`modules/map-home/store.js`、`modules/map-home/pages/index.vue`。
