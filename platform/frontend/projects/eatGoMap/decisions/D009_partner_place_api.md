# 合作方 Place API 與 IndexedDB 投影

## 決策

- 共同收藏的唯一後端事實來源改為合作方 Eat Travel Map API v1，預設 Base URL 為 `https://eat-travel-map-api.onrender.com/api/v1`。前端不再呼叫暫用 `/api/eatgomap/favorites`；平台 Worker 的舊 route 只供舊部署／回退相容。
- 使用者從 `GET /users` 選擇 Tako／Julie，透過 `POST /auth/tokens` 取得 Bearer token。登入、切換使用者或還原有效 session 後，立即取得完整 `GET /places` 分頁清單；HTTP 401 會清除本機失效 token。
- IndexedDB `map-home/places` 以後端整數 Place `id` 的字串形式作為記錄 ID，保存後端 `google_place_id`、`category`、`custom_*`、`latitude`、`longitude`、`created_by`、`check_ins_count` 與 timestamps。`created_by` 寫入前必須正規化為純 JSON 物件，不得保存 Vue reactive Proxy。
- Google Places 只補入 `google_details`：`name`、`address`、`phone`、`coordinates`、取得時間與更新錯誤狀態。Google 座標不得自行覆蓋後端仍保留的 `latitude`／`longitude`。
- 收藏判斷使用 `google_place_id`；單筆更新、刪除及 IndexedDB 記錄使用後端 `id`。首次 `POST /places` 實測 HTTP 201；soft-delete 後恢復或重複送出實測 HTTP 200 並保留原 id、category 與自訂資料。
- `PATCH /places/{id}` 可將收藏分類修改為 `food` 或 `attraction`；`custom_name`、`custom_address`、`custom_phone`、`custom_note`、`custom_rating` 為兩位使用者共用資料，空白表單明確送 `null` 清除。Google rating、共同 `custom_rating` 與未來 Check-in `personal_rating` 不互相覆蓋。
- `GET /places` 依 `meta.last_page` 逐頁讀取，不跟隨目前回應內錯誤的 `http://` links。合法 category 為 `food`、`attraction`；介面分別顯示「美食」、「景點」，不得把中文標籤直接送到 API。
- 2026-12-06 已確認 Production Check-in CRUD 與 Place 留言路由上線；前端依 `place_id` 讀取打卡，支援 realtime／backfill、0.5 評分及 2,000 字心得，並以作者身分限制修改／刪除操作。Place 留言與 `custom_note`、Check-in `comment` 分開，照片與 Trip 仍屬後續階段。

## 遷移與相容

- 舊版以 Google Place ID 為 key 的 IndexedDB／Storage 記錄只用來補入 `google_details`，不作為收藏存在事實，也不在新清單 hydrate 時自動刪除。
- D006–D008 記錄暫用 Worker/D1 階段，保留作歷史與回退理解，不再代表目前前端資料來源。

## 驗證

- 登入、session 還原、Place 清單／分頁、建立、重複建立、單筆、PATCH、DELETE、篩選、validation、404、401 與 CORS 均已於 2026-12-01 實測並記錄於 [`../docs/PARTNER_API_TEST_MAP.md`](../docs/PARTNER_API_TEST_MAP.md)。
- 瀏覽器 E2E 已驗證登入後載入清單、Google Details 寫入 IndexedDB、搜尋新增收藏、兩人共享 `custom_*` 與清理恢復；正式收藏清單未留下測試資料。

## 狀態

- accepted；取代 D008 作為目前共同收藏資料流決策。尚未部署的 Check-in 與後續功能不在本決策完成範圍。
