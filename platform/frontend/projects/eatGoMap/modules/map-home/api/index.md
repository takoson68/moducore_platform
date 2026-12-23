# map-home API 模組入口

## 範圍

本目錄處理 `map-home` 對合作方 Eat Travel Map API v1 的傳輸呼叫。登入後以 Bearer token 取得共同 Place 清單；Google 地點詳情目前仍由 `store.js` 經 `world.iDB` 保存於瀏覽器。

## 閱讀順序

1. `partnerApi.js`：使用者清單、登入、`/me`、token 保存及撤銷。
2. `favoritesApi.js`：共同 Place 清單、建立、PATCH 更新、刪除、批次匯入請求及分頁回應。
3. `activityApi.js`：Check-in CRUD 與 Place 留言讀取、新增、修改、刪除；列表自動讀完分頁。
4. `placeExtrasApi.js`：我們自己的 eatGoMap Worker 的新店探索／推薦標記與排行投票（`GET /api/eatgomap/place-extras`、`PUT`／`DELETE /api/eatgomap/place-marks`、`PUT`／`DELETE /api/eatgomap/place-ranking`、`PUT /api/eatgomap/place-votes`、`POST /api/eatgomap/themes`、`PUT`／`DELETE /api/eatgomap/place-themes`），以合作方 token 驗證；本機預設透過 Vite 的 /api 連到 eatgomap-staging，網路收集、身分驗證及 IndexedDB 備份亦同，讀寫共用 Staging 資料。需測本機 Worker 時，啟動 8790 並以 `VITE_EATGOMAP_LOCAL_WORKER=true npm run dev` 開啟前端。
5. `../store.js`：API 呼叫時機、Place ID 對應、30 日詳情更新與本機持久化。

6. [photoUploadApi.js](./photoUploadApi.js) 處理地點及既有打卡的照片申請與 R2 雙版本 PUT。P3 透過 PUT／DELETE 管理地點主圖，必要時 GET 單筆地點。短效網址只在收藏 Store 的 covers 暫存，P4 取得打卡 ID 後逐張申請，向 POST /check-ins/{id}/photos 一次提交成功照片，重試時不重送文字。P5 以 GET /check-ins/{id}/photos 讀取短效網址，僅暫存在 CheckInPhotos 元件。本人可用 DELETE /check-ins/{id}/photos/{photo} 移除單張。

## 邊界

- Base URL 預設為合作方 Production API；可由 `VITE_EATGOMAP_API_BASE_URL` 覆寫。
- 所有受保護的收藏請求使用 `Authorization: Bearer <token>`。
- 同一組 `latitude`、`longitude`、`radius`（前端內部名稱，公尺；完整清單則三者皆空）的進行中 `GET /places` 會共用同一個 Promise；完成後才移除，避免頁面生命週期、定位與手動更新同時發出重複請求。
- `POST /place-imports`（API 契約第十一節）以 `google_place_id` 對應既有收藏，只補目前為 null 的 `custom_*`、`latitude`、`longitude`，不建立、不恢復、不覆蓋。收藏成功後立即送該筆的 Google 名稱、地址、電話與座標；每次完整同步後，後端缺經緯度且本機已有完整 Google 資料者批次補送（單批最多 500 筆，同一次開頁不重送）。原收藏頁手動上傳按鈕已移除。後端缺座標的收藏不會出現在附近查詢結果，其 id 列於 `meta.missing_coordinates_place_ids`。
- 地圖頁採自動同步：進入頁面、回到前景且距上次成功同步超過 5 分鐘、前景使用每 10 分鐘、切換半徑或收藏異動後同步完整與附近清單；定位移動超過 400 公尺只重抓附近清單，且兩次移動同步至少間隔 2 分鐘；頁面隱藏或裝置鎖定時停止前景計時器與位置監看，首次同步失敗先於 5、15、30 秒後重試，再依 5、10、20 分鐘退避。收藏頁直接開站時先讀本機快照，再補齊尚未同步的完整與附近清單。連線恢復或回前景時依資料時效補同步，保留手動更新，不啟動地圖的定時監看。
- 登入、切換使用者或還原有效 session 後，頁面會先取得 GPS 位置，再以 `latitude`、`longitude` 與公尺制 `radius_meters` 強制 hydrate `GET /places`（帶座標時 `radius_meters` 為必填，缺少會回 HTTP 422）；UI 下拉選單的 1／3／5／10／20／100 公里會分別送出 1000～100000 公尺（2026-12-09 本機實測 100000 後端接受），右下角重新定位及半徑切換沿用相同流程。
- 會員選擇先讀本機會員 Store，自訂圖片由頭像 Store 另行同步，`/me` 與本機讀取並行。暫時失敗保留快照並在前景退避重試。只有成功解析的收藏陣列可更新快照，包含明確的空清單。
- 網路收集使用 `world.iDB` 的 `map-home/web-links/last-list`，只顯示同一憑證摘要對應的快照。開啟頁籤時並行讀取快照與 Worker 清單，伺服器確認前僅供瀏覽。Worker 授權拒絕時清除該快照，暫時失敗則保留重試。
- `/me` 回 HTTP 401 時視為 session 已失效，立即清除本機 token 並回到使用者選擇器；撤銷已失效 token 的 401 視同已登出，不阻止重新登入。
- `GET /places` 第一次請求不帶 `page`，後端直接回傳全部收藏（2026-12-09 使用者確認）；依 `{ data, meta, links }` 讀取，僅在 `meta.last_page` 大於 1 時才以相同 `latitude`、`longitude`、`radius_meters` 與 HTTPS base URL 補抓後續頁面，不跟隨回應內的 `http://` links；IndexedDB 以後端 `id` 為記錄 key，保存 `google_place_id`、`category`、`custom_*`、`created_by` 等 Place 欄位。
- 前端不再呼叫暫用的 `/api/eatgomap/favorites`；該路徑若仍存在於平台 Worker，只是舊部署／回退相容入口，不是目前 eatGoMap 收藏資料來源。
- `PATCH /places/{place}` 更新 `category` 與共同 `custom_name`、`custom_address`、`custom_phone`、`custom_note`、`custom_rating`；分類只送 `food` 或 `attraction`，空白自訂欄位明確送 `null` 清除，成功回應再寫入 IndexedDB，不先做本機假更新。
- Google Places 的名稱、地址、電話與座標存放在 `google_details`，不改名或覆蓋後端 `latitude`／`longitude`。
- 舊版以 Google Place ID 為 key 的 IndexedDB 紀錄只用來補入 `google_details`，不列入本機清單，也不在讀取新清單時刪除。
- 本機收藏清單：`store.js` 開頁讀取 IndexedDB 收藏時，同步在記憶體建立「後端 id → 內容指紋、資料是否齊全」的目錄；IndexedDB 仍保存完整資料，Store 保存今日 API 資料供畫面使用。所有收藏寫入／刪除都經 `writePlace`／`deletePlace`，同時更新清單。
- 收到完整清單時逐筆對照本機清單：本機沒有或指紋不同者寫入 IndexedDB，本機有但後端已無者刪除；附近清單只寫入，不據此刪除。本機缺名稱、地址或座標時，先採用後端回應的 `map_details`（或 `google_details`／`details`）；仍不齊全者，由頁面在每次完整同步後依 `incompletePlaces()` 逐筆查 Google Place Details 補齊，失敗 2 次即停止；Google 資料超過 30 天者一併更新。
- 後端 Place 清單是收藏事實來源；分頁 metadata 由 API client 保留，不把未載入頁面誤判成完整清單。
- `store.js` 的 `hydrate`／`hydrateAll` 只有第一次載入會進入 `loading`；已有資料時為背景更新（`refreshing`／`allRefreshing`），畫面沿用現有清單。後端回應與 Store 內容相同時不更新 Store、不寫 IndexedDB；有差異時只寫回變更的地點。背景更新失敗保留原清單並記錄 `error`／`allError`，兩者回傳布林值表示是否成功，由頁面決定提示與退避重試。
- 新店探索（`kind=want`）／推薦（`kind=recommend`）標記的事實來源是我們的 Worker＋D1（`eatgomap_place_extras`、`eatgomap_place_marks`），`eatGoMapPlaceExtrasStore` 只保存 API 回應；Worker 以 token 決定 user id，並向合作方確認地點為現存收藏才接受標記。「吃過」以本人有評分（`personal_rating` 不為 null）的打卡為準：新店探索只收本人沒評分過的店（Worker 以合作方 `GET /check-ins?place_id=&user_id=` 檢查，回 422 `ALREADY_RATED`）；推薦不限是否吃過。面板分「新店探索」（本人的 want；本人在該店有任何評分打卡就完全不列出，卡片上也不顯示加入按鈕）與「推薦」（兩人共用的候選清單，含自己推薦的，推薦後任何人留下有評分的打卡即收起；空清單顯示「暫無推薦」）兩頁，資料不刪除。
- `eatGoMapFavoriteStore.listAllCheckIns()` 以不帶篩選的 `GET /check-ins` 讀取全部共同打卡（實測回傳兩位使用者的紀錄），供排行模組經 Container 顯示各地點給分最高者頭像；結果不寫入 Store。
- 地點詳情的「打卡」以 `GET /check-ins?place_id={id}` 讀取；建立支援 realtime／backfill，前端評分只送 1–5 整數，心得最多 2,000 字。只有作者本人顯示修改與刪除操作。
- 地點詳情的「留言」使用 `/places/{place}/comments`；`content` 最多 2,000 字，列表依後端排序顯示，只有作者本人顯示修改與刪除操作。
- 主題由使用者自行新增（名稱 1～20 字、不分大小寫唯一，同名沿用既有），一間店可有多個主題，任何人可加上或拿掉；第一版不提供主題改名與刪除。卡片「資訊」分頁可貼主題，排行頁依主題篩選。
- 推薦需帶推薦指數 `level`（1 可以去、2 跟你說要去、3 必須去），可重送修改；新店探索不帶指數（帶了回 422）。卡片按「推薦」開啟彈窗選指數，點選即存檔關閉；「推薦」分頁依最高指數排序，列首顯示推薦人頭像。Migration 0009 將既有推薦預設為「可以去」。

## 會員頭像

`avatarApi.js` 透過同源 Worker 讀寫版本與 JPEG，限制及操作路徑見[頭像執行書](../../../docs/AVATAR_UPLOAD_EXECUTION_PLAN.md)。
