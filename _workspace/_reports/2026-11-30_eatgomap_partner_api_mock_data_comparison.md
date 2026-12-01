# eatGoMap 合作方 API 與目前示意資料比對

日期：2026-11-30（Asia/Taipei）

範圍：只比對今天已實際測試的合作方四支端點，以及目前 eatGoMap 前端與暫用 Worker API 的程式現況；不代表合作方完整 API 契約。

## 結論

今天測到的 `GET /users`、`POST /auth/tokens`、`GET /me`、`DELETE /auth/token` 主要涵蓋會員清單與 Token 身分流程。它們可以對應目前前端的假會員選擇，但目前登入錯誤情境尚未釐清；不能取代收藏、打卡、評分、留言、照片或日誌資料功能。

收藏目前已有獨立的 eatGoMap Worker/D1 API，使用者自訂名稱、地址與備註則存在本機 IndexedDB。若要把兩人的自訂備註真正共用，今天測過的合作方 API 尚未提供這項已驗證能力。

「尚未出現在今天測試的端點」不等於合作方完整 API 一定沒有；需要用完整契約或後續實測確認。

## 今天測試的合作方端點

Base URL：`https://eat-travel-map-api.onrender.com/api/v1`。實測過程與狀態碼詳見 [`PARTNER_API_TEST_MAP.md`](../../platform/frontend/projects/eatGoMap/docs/PARTNER_API_TEST_MAP.md)。

| 已測端點 | 已驗證能力 | 與目前前端的對應 | 判斷 |
|---|---|---|---|
| `GET /users` | 回傳 Tako、Julie 的 `id`、`display_name`、`avatar_code` | 前端目前用固定 `male`／`female` 清單，不是實際會員資料 | 能取代假會員清單；需把頁面選擇值改成 API 的 `avatar_code`／`id` |
| `POST /auth/tokens` | 以 `avatar_code`、`device_name` 建立 Token | 前端目前選擇會員後只保存本機 `memberId`，沒有呼叫合作方登入 API | Happy path 可提供登入 Token；目前尚未串接 |
| `GET /me` | 帶有效 Token 可取得目前使用者 | 前端沒有以合作方 `/me` 還原登入狀態 | 可做會員身分確認；有效 Token 已測成功，但未帶 Token 及撤銷後 Token 均實測 HTTP 500，契約預期未確認 |
| `DELETE /auth/token` | 撤銷目前 Token，回 HTTP 204 | 前端目前沒有呼叫合作方登出端點 | 可對應登出，但尚未串接；撤銷後 `/me` 的錯誤行為待後端說明 |

## 目前資料現況對照

| 功能／資料 | 目前實作 | 今天的合作方端點是否涵蓋 | 尚缺／要確認 |
|---|---|---|---|
| 會員清單與選擇 | `store.js` 固定 `male`／`female`；頁面使用本機 Member Store | **部分涵蓋**：`GET /users` 有實際兩位使用者 | 尚未串接；以 `avatar_code` 或 `id` 作為前端會員識別需依完整契約確認 |
| 登入、身分還原、登出 | 現有頁面只有會員選擇，沒有合作方 Token 流程 | **涵蓋 happy path 基礎**：建立 Token、有效 Token 查 `/me`、撤銷 | 需確認 Token 儲存／效期、啟動時還原；無 Token 與撤銷後 `/me` 的 HTTP 500 預期未知 |
| 地圖示意 Marker | `pages/index.vue` 內有 5 筆固定大阪地點，包含假 ID、名稱、收藏者、打卡狀態與描述；Google Maps 底圖 POI／Places 搜尋則另走 Google API | **沒有被今天四支端點涵蓋** | 固定示意 Marker 若要換真資料，可確認用 Google Places 動態資料或合作方地點清單；今天的使用者／Token API 不能提供地點清單 |
| 收藏存在與否 | 現由 Worker `/api/eatgomap/favorites` 的 GET／POST／DELETE 和 D1 以 Place ID 保存；目前這三個 handler 沒有驗證合作方 Token | **未涵蓋** | 今天測過的合作方端點沒有收藏操作；需再測完整契約的收藏清單、新增、刪除及共用性，才能評估取代 Worker 收藏 API。若接上合作方身份，還要決定暫用 Worker 收藏 API 是否繼續使用及如何限制存取 |
| 地點詳情 | Google Places 查詢；符合條件的詳情由前端快取於 IndexedDB | **未涵蓋** | 不是今天這組 Auth API 的責任；確認是否繼續由 Google 提供，或合作方有自有地點詳情端點 |
| 自訂名稱／地址／個人備註 | `map-home` 以 `world.iDB` 逐 Place ID 存在目前瀏覽器；Worker 收藏 API 僅接受 `placeId` | **未涵蓋** | 使用者已確認 `custom_note` 要由兩人共用；需要確認合作方是否有共享欄位的讀寫 API。現在的本機 IndexedDB 不會自動同步給另一人 |
| 打卡與評分 | 頁面選取收藏時在記憶體建立兩筆合成紀錄；新增打卡、評分及文字只存在目前頁面狀態 | **未涵蓋** | 需要確認打卡列表、新增／修改／刪除、評分欄位、建立者及時間等 API；不能將目前示意值視為真資料 |
| 照片 | 打卡示意資料內有假 `photoCount`；新增照片只是 placeholder | **未涵蓋** | 需要確認照片上傳、讀取、刪除及儲存服務契約；目前沒有真正圖片上傳 |
| 留言 | 頁面展示合成留言；留言面板目前覆有「下一版開放功能」遮罩且內容不可操作 | **未涵蓋** | 依目前階段先保留鎖定的 UI；此輪不要求留言 API，但完整契約仍需標註為後續功能 |
| 旅遊日誌／旅程 | 頁面顯示尚未開放提示，無持久資料 | **未涵蓋** | 需後續確認旅程與日誌資料模型及 API；不屬今天四支端點 |

## 最重要的差距

1. **會員身份尚未接線**：今天的 Auth API 可取代 `male`／`female` 假選項，但前端目前沒有使用 `GET /users`、Token、`GET /me` 或撤銷端點。
2. **收藏 API 尚未對接**：現況仍是本專案暫用 Worker/D1，且其收藏 handler 目前不驗證合作方 Token；今天沒有測合作方收藏端點，所以不能判定可替換或確認資料存取邊界。
3. **兩人共用自訂備註尚未實現**：目前寫入瀏覽器 IndexedDB，非共享後端資料；這與已確認的 `custom_note` 共用需求有落差。
4. **打卡／評分／照片／留言／日誌仍沒有已驗證的合作方資料端點**：打卡與留言有合成資料，照片是示意 UI，日誌尚未開放。
5. **地圖固定示意地點不是後端地點資料**：現有 5 筆程式內建 Marker 屬於視覺示意；搜尋與 Google 地圖 POI 是另外一條 Google Maps/Places 資料來源。

## 建議的後續核對順序

1. 先確認合作方完整 API 契約中有無 favorites／places 的 list、create、delete；核對資料是否在兩位使用者間共用。
2. 確認 `custom_note`（以及自訂名稱／地址）由哪個端點讀寫、是否為共享欄位；這是目前資料共享落差最大的項目。
3. 再確認 check-ins、ratings、photos、comments、trips/journals 的端點與欄位。留言按目前決策列後續，不影響第一階段 Auth／收藏評估。
4. 後端釐清無 Token／撤銷 Token 呼叫 `/me` 的 HTTP 500 行為與預期契約後，再把 Auth 整合進前端。

## 證據來源

- 合作方 API 實測：[`eatGoMap 合作方 API 測試地圖`](../../platform/frontend/projects/eatGoMap/docs/PARTNER_API_TEST_MAP.md)
- 前端會員與收藏 Store：[`store.js`](../../platform/frontend/projects/eatGoMap/modules/map-home/store.js)
- 前端頁面與示意資料：[`map-home/pages/index.vue`](../../platform/frontend/projects/eatGoMap/modules/map-home/pages/index.vue)
- 前端 Worker API client：[`favoritesApi.js`](../../platform/frontend/projects/eatGoMap/modules/map-home/api/favoritesApi.js)
- Worker 路由及收藏 API：[`src/index.js`](../../platform/worker/src/index.js)、[`eatgomap-favorites.js`](../../platform/worker/src/eatgomap-favorites.js)
- Place ID／IndexedDB 現行決策：[`D008_place_id_indexeddb_cache.md`](../../platform/frontend/projects/eatGoMap/decisions/D008_place_id_indexeddb_cache.md)

## 證據標記

- **實測**：今天的合作方 API 呼叫結果，見測試地圖。
- **實作**：目前程式碼的路由、Store 與 UI 行為。
- **待確認**：完整合作方契約尚未測到或未提供，不能據此宣稱整支 API 不存在。
