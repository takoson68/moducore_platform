# eatGoMap 合作方 API 測試地圖

## 文件用途

此文件累積記錄合作方提供的 eatGoMap API 網址、逐端點測試流程、實際回應與待確認事項，作為串接期間的測試地圖。每次測完一組 API，依實際證據更新端點狀態與流程；不可把未測端點標成已驗證，也不可將本文件當成正式 API 契約。

## API 主機

- Base URL：`https://eat-travel-map-api.onrender.com/api/v1`
- 外部來源：合作方提供；本文件只記錄實測結果，不代表前端已串接。
- 測試日期：2026-11-30、2026-12-01（Asia/Taipei）
- 測試方式：直接 HTTP 呼叫公開測試主機。

## 端點總覽

| 方法 | 路徑 | 用途 | 狀態 | 最近結果 |
|---|---|---|---|---|
| `GET` | `/users` | 取得可登入使用者清單 | 已驗證 | HTTP 200，回傳 Tako（id 1）與 Julie（id 2） |
| `POST` | `/auth/tokens` | 依選擇的使用者與裝置名稱建立 token | 已驗證 | HTTP 201；`avatar_code: "tako"`、`device_name` 為必要欄位 |
| `GET` | `/me` | 取得目前 token 對應使用者 | 已驗證 | 有效 token HTTP 200；無 token、亂碼 token、撤銷後 token 均 HTTP 401 `Unauthenticated.` |
| `DELETE` | `/auth/token` | 撤銷目前 token | 已驗證 | HTTP 204；其後舊 token 呼叫 `/me`、`/places` 均 HTTP 401 |
| `GET` | `/places` | 取得共同收藏清單 | 已驗證 | HTTP 200；回傳 `data`、`meta`、`links`，刪除測試資料後清單恢復為空 |
| `POST` | `/places` | 新增或恢復共同收藏 | 已驗證 | 首次新增 HTTP 201；相同 `google_place_id` 重複送出 HTTP 200，回傳同一後端 `id` |
| `GET` | `/places/{place}` | 取得單筆共同收藏 | 已驗證 | 以後端整數 `id` 查詢，HTTP 200 |
| `PATCH` | `/places/{place}` | 更新共同收藏欄位 | 已驗證 | HTTP 200；五個 `custom_*` 均可部分更新，明確 `null` 可清除；兩位使用者皆可讀寫 |
| `DELETE` | `/places/{place}` | 軟刪除共同收藏 | 已驗證 | 以後端整數 `id` 刪除，HTTP 204；其後清單不再出現該筆 |
| `GET` | `/check-ins` | 取得雙方打卡清單 | 已上線並完成唯讀驗證 | 2026-12-06 帶 token HTTP 200；回傳 `data`、`links`、`meta`，目前清單 0 筆 |
| `POST` | `/check-ins` | 建立個人打卡 | 已上線，前端已串接 | 未以診斷流程新增正式資料；路由未登入正確回 HTTP 401 |
| `GET／PATCH／DELETE` | `/check-ins/{checkIn}` | 單筆讀取與本人修改／刪除 | 已上線，前端已串接 | 未登入各回 HTTP 401；本人／他人 403 流程仍待用可清理測試資料完成 E2E |
| `GET／POST` | `/places/{place}/comments` | 地點留言列表與新增 | 已上線，前端已串接 | 2026-12-06 地點 21 列表帶 token HTTP 200，目前 0 筆；未新增正式資料 |
| `PATCH／DELETE` | `/places/{place}/comments/{comment}` | 本人修改／刪除留言 | 已上線，前端 client 已串接 | 未登入各回 HTTP 401；待用可清理測試資料完成作者權限 E2E |

## 已驗證流程：使用者清單、登入、身分查詢、撤銷

測試使用者：Tako（id 1）。不保存或記錄實際 token。

| 步驟 | Request | 實際結果 | 判定 |
|---|---|---|---|
| 1 | `GET /users` | HTTP 200；`data` 含 `{id: 1, display_name: "Tako", avatar_code: "tako"}` 與 `{id: 2, display_name: "Julie", avatar_code: "julie"}` | 通過 |
| 2 | `POST /auth/tokens`，JSON `{ "avatar_code": "tako", "device_name": "codex-api-smoke-20261130" }` | HTTP 201；`data.token` 為字串，`data.user` 回傳 id、display_name、avatar_code | 通過 |
| 3 | `GET /me`，帶 `Authorization: Bearer <token>` | HTTP 200；`data` 回傳 id 1、display_name `Tako`、avatar_code `tako` | 通過 |
| 4 | `DELETE /auth/token`，帶相同 Bearer token | HTTP 204 | 通過 |
| 5 | 再次 `GET /me`，帶已撤銷 token | HTTP 500，body 為 `{"message":"Server Error"}` | 未通過；預期應回未授權狀態（使用者流程預期 HTTP 401） |
| 6 | `GET /me`，不帶 token | HTTP 500，body 為 `{"message":"Server Error"}` | 未通過；未登入查詢同樣發生伺服器錯誤 |

### Request 形狀

```http
GET /api/v1/users
```

```http
POST /api/v1/auth/tokens
Content-Type: application/json

{"avatar_code":"tako","device_name":"<client device name>"}
```

成功回應觀察到的形狀：

```json
{
  "data": {
    "token": "<redacted>",
    "user": {
      "id": 1,
      "display_name": "Tako",
      "avatar_code": "tako"
    }
  }
}
```

```http
GET /api/v1/me
Authorization: Bearer <token>
```

```http
DELETE /api/v1/auth/token
Authorization: Bearer <token>
```

測試時曾以只傳 `user_id` 呼叫登入端點，API 回 HTTP 422，指出 `avatar_code` 與 `device_name` 為必要欄位。該次無效請求沒有建立 token。

## 已驗證流程：Julie 登入、共同收藏清單、新增、重複新增、單筆與刪除

測試日期：2026-12-01（Asia/Taipei）。測試使用者：Julie（id 2）。測試資料採明確 `ChIJ-codex-smoke-*` 識別字，完成後已刪除；token 已撤銷，文件不保存 token。

| 步驟 | Request | 實際結果 | 判定 |
|---|---|---|---|
| 1 | `GET /users` | HTTP 200；共 2 位使用者 | 通過 |
| 2 | `POST /auth/tokens`，Julie 與測試裝置名稱 | HTTP 201；回傳 Julie（id 2）與 token | 通過 |
| 3 | `GET /me`，帶 Julie token | HTTP 200；回傳 Julie | 通過 |
| 4 | `GET /places` | HTTP 200；測試前 `data` 為空陣列，`meta.total` 為 0 | 通過 |
| 5 | `POST /places`，`category: "food"` | HTTP 201；建立後端 Place id 1，`created_by` 為 Julie，其餘 `custom_*`、經緯度為 `null` | 通過 |
| 6 | 再次送出相同 `google_place_id` 與分類 | HTTP 200；回傳同一 Place id 1，沒有建立重複資料 | 通過；契約中的 201／200 行為已確認 |
| 7 | `GET /places/1` | HTTP 200；回傳同一筆完整 Place | 通過 |
| 8 | 再次 `GET /places` | HTTP 200；清單含測試 Place | 通過 |
| 9 | `DELETE /places/1` | HTTP 204，無 response body | 通過 |
| 10 | 再次 `GET /places` | HTTP 200；清單恢復為空，測試 Place 不再出現 | 通過 |
| 11 | `DELETE /auth/token` | HTTP 204 | 通過；測試 token 已撤銷 |

實測 Place 回應欄位：

```json
{
  "id": 1,
  "google_place_id": "<測試識別字>",
  "category": "food",
  "custom_name": null,
  "custom_address": null,
  "custom_phone": null,
  "custom_note": null,
  "custom_rating": null,
  "latitude": null,
  "longitude": null,
  "created_by": {
    "id": 2,
    "display_name": "Julie",
    "avatar_code": "julie"
  },
  "check_ins_count": 0,
  "is_archived": false,
  "created_at": "<UTC timestamp>",
  "updated_at": "<UTC timestamp>"
}
```

`GET /places` 實測為 Laravel 分頁 envelope：`data` 是陣列，另有 `meta.current_page`、`meta.per_page`、`meta.total` 與頂層 `links`。目前 `meta.path`、`meta.links[].url`、頂層 `links.first`／`last` 回傳 `http://eat-travel-map-api.onrender.com/...`，不是呼叫端使用的 HTTPS URL；前端目前只保存分頁資訊，沒有跟隨這些 URL。

## 已驗證流程：共同地點欄位 PATCH

測試日期：2026-12-01（Asia/Taipei）。Julie 建立測試 Place 後逐欄 PATCH，再由 Tako 讀取及更新同一筆。測試 Place 已刪除，Julie／Tako 測試 token 均已撤銷。

| Request body | 實際結果 | 判定 |
|---|---|---|
| `{ "category": "food" }` | HTTP 200 | 通過 |
| `{ "category": "travel" }` | HTTP 422；`The selected category is invalid.` | 符合契約；合法值是 `food`、`attraction`，前端不可送 UI 名稱 `travel` |
| `{ "custom_name": "Codex PATCH 測試地點" }` | HTTP 200，其他欄位維持原值 | 通過；部分更新成立 |
| `{ "custom_address": "台北市測試路 1 號" }` | HTTP 200 | 通過 |
| `{ "custom_phone": "02-0000-0000" }` | HTTP 200 | 通過 |
| `{ "custom_note": "兩人共用備註測試" }` | HTTP 200 | 通過 |
| `{ "custom_rating": 4.5 }` | HTTP 200，回傳數值 4.5 | 通過 |
| `{ "custom_note": null }` | HTTP 200，備註清為 `null`，其他欄位維持原值 | 通過；明確 null 清除成立 |

Julie 更新後，Tako 以自己的 token `GET /places/{place}` 能讀到同一筆資料；Tako 亦能 PATCH，Julie 隨後讀到更新結果，確認目前 API 行為是兩位使用者共用地點欄位。第一輪把 `category: "travel"` 與合法 `custom_*` 一起送出時整包回 HTTP 422 且沒有套用其他欄位；前端已使用後端枚舉 `attraction`，編輯表單只送 `custom_*`。

## 已驗證流程：Place 篩選、分頁與錯誤格式

測試日期：2026-12-01（Asia/Taipei）。Julie 建立一筆 `food`、Tako 建立一筆 `attraction`，完成後兩筆皆已刪除，token 均已撤銷。

| 條件 | 實際結果 | 判定 |
|---|---|---|
| 無篩選、`page=1` | HTTP 200；2 筆，`per_page: 20`、`last_page: 1`、`total: 2` | 通過 |
| `category=food`／`attraction` | 各 HTTP 200，各只回對應 1 筆 | 通過 |
| `created_by=2`／`created_by=1` | 各 HTTP 200，各只回 Julie／Tako 建立的 1 筆 | 通過 |
| `check_in_status=unchecked` | HTTP 200；回傳 2 筆 | 通過；兩筆皆無打卡 |
| `check_in_status=checked` | HTTP 200；0 筆 | 通過；Check-in route 尚未部署，無法建立已打卡資料做正向案例 |
| `category=food&created_by=2&check_in_status=unchecked&page=1` | HTTP 200；只回 Julie 的 food Place | 通過；組合篩選成立 |
| `category=travel` | HTTP 422；`errors.category` | 通過；非法枚舉有欄位錯誤 |
| `created_by=abc` | HTTP 422；`errors.created_by` | 通過；必須為整數 |
| `check_in_status=unknown` | HTTP 422；`errors.check_in_status` | 通過；非法枚舉有欄位錯誤 |
| `page=0` | HTTP 422；`The page field must be at least 1.` | 通過 |
| `GET`／`PATCH`／`DELETE /places/99999999` | 均 HTTP 404；回傳 Laravel model-not-found message | 狀態碼正確；對外錯誤文字含內部 model class，可評估是否統一錯誤格式 |
| `POST /places` 空 body | HTTP 422；同時列出 `google_place_id`、`category` required | 通過 |
| `POST /places` 缺 category／category 為 travel | HTTP 422；對應欄位錯誤 | 通過 |

前端 `GET /places` 已依實測 `meta.last_page` 自行請求每一頁，不跟隨回應中的 `http://` 分頁 URL，避免超過 20 筆後只顯示第一頁。

## 已驗證流程：瀏覽器跨網域 CORS

測試日期：2026-12-01（Asia/Taipei）。來源分別使用 Staging `https://eatgomap-staging.takoson68.workers.dev` 與本機 `http://localhost:5180`。

- `GET /users`、`POST /auth/tokens`、帶 Authorization 的 `GET /places`、`POST /places`、`PATCH /places/{place}`、`DELETE /places/{place}` 的 OPTIONS preflight 均 HTTP 204。
- Preflight 會按 request 回傳對應 method，並允許 `authorization,content-type`；`Access-Control-Allow-Origin` 為 `*`，未啟用 credentials cookie。
- 另以 Staging Origin 實際完成登入 HTTP 201、受保護 Place 清單 HTTP 200、新增 HTTP 201、刪除 HTTP 204、撤銷 token HTTP 204；每個實際 response 都包含 `Access-Control-Allow-Origin: *`。
- 測試 Place 已刪除，token 已撤銷。這證明目前 Bearer token 前端可跨網域直連合作方 API，不需要再經過 localhost／Cloudflare Worker proxy。

目前 CORS 是全來源 `*`，不是只允許 eatGoMap 網域；這符合當前 API 實際設定，但若後端日後收斂 allowlist，必須保留正式 eatGoMap 網域及必要的本機開發來源。

## 前端瀏覽器 E2E：搜尋並加入收藏

測試日期：2026-12-01（Asia/Taipei），來源 `http://localhost:5180`，登入身分 Tako。

1. Google Places 搜尋「台北101」，選取「台北101購物中心」。
2. 地點卡顯示尚未收藏，按下收藏後提示「已加入收藏」。
3. 收藏 Badge 由 4 增加為 5，地圖新增具名收藏 Marker。
4. 收藏頁立即顯示名稱、地址與電話，證明 `POST /places` 回傳的後端 Place 與 Google `google_details` 已合併並寫入 IndexedDB。
5. 透過 API 精確辨識本次新增的後端 Place id 12／Google Place ID，HTTP 204 清除測試收藏；重載後 Badge 與清單恢復 4 筆，Console 無 error／warning。

此流程驗證的是正式前端執行路徑；清理只刪除本次新增且不在原四筆白名單中的唯一 Place，未修改原有共同收藏。

## 前端瀏覽器 E2E：共同自訂欄位

測試日期：2026-12-01（Asia/Taipei）。先恢復前一輪 soft-deleted 的台北101 Place id 12；雖然 POST request 傳 `category: "attraction"`，後端 HTTP 200 恢復原資料並保留既有 `category: "food"`，符合「恢復保留原資料」行為。

1. Tako 在收藏頁點擊名稱進入編輯，填入自訂名稱、地址、電話、共同評分 4.5 與共同備註。
2. 按儲存後，UI 立即顯示五個新值，證明前端 PATCH 成功並以回應更新 Store／IndexedDB。
3. 另建立 Julie token，`GET /places/12` HTTP 200 且五個欄位逐一相符，確認兩人共享。
4. Julie PATCH 五個 `custom_*` 為 `null`，HTTP 200 且全部清除；再 DELETE HTTP 204。
5. 清單回到原本 4 筆、測試 Place 不存在、token 已撤銷；瀏覽器重載後亦只顯示原四筆，Console 無 error／warning。

本次沒有讓測試文字留在 soft-deleted Place；未修改原有四筆正式收藏。

## Check-in Production route 歷史探測（已由 2026-12-06 上線結果取代）

測試日期：2026-12-01（Asia/Taipei）。Julie 登入後建立一筆臨時 Place，再依契約呼叫 Check-in 端點；Tako 另行登入，準備驗證共同讀取與本人修改權限。

| Request | 實際結果 | 判定 |
|---|---|---|
| `POST /check-ins`，合法 `backfill` payload | HTTP 404；`The route api/v1/check-ins could not be found.` | Production route 未部署，無法建立 Check-in |
| `GET /check-ins` | HTTP 404，同上 | Production route 未部署 |
| `GET /check-ins?place_id={id}&page=1` | HTTP 404，同上 | Production route 未部署 |

此段只保留 2026-12-01 的歷史證據；route 已於 2026-12-06 確認上線，前端也已加入 Check-in 與 Place 留言 client。當時臨時 Place 已以 HTTP 204 刪除；Julie／Tako 測試 token 均已撤銷，沒有留下測試資料。

## Auth 401 修正複測

測試日期：2026-12-01（Asia/Taipei）。11 月 30 日曾觀察到無 token／撤銷後 token 呼叫 `/me` 回 HTTP 500；本次後端已修正。

| 條件 | `GET /me` | `GET /places` |
|---|---|---|
| 不帶 token | HTTP 401，`Unauthenticated.` | HTTP 401，`Unauthenticated.` |
| 亂碼 Bearer token | HTTP 401，`Unauthenticated.` | HTTP 401，`Unauthenticated.` |
| 有效 Julie token | HTTP 200 | HTTP 200 |
| token 撤銷後 | HTTP 401，`Unauthenticated.` | HTTP 401，`Unauthenticated.` |

建立 token HTTP 201、撤銷 HTTP 204；測試 token 已撤銷。前端已同步處理：`/me` 401 會清除本機 token 並回到使用者選擇器；撤銷已失效 token 的 401 視同已登出，不阻止重新登入。

## 待後端確認

- 11 月 30 日 Auth 500 已於 12 月 1 日複測確認修正為 HTTP 401；舊 Render request ID 保留在上方歷史流程，不再列為待修問題。
- `POST /auth/tokens` 的完整欄位驗證、`device_name` 長度／格式限制與 token 有效期尚未完整測試。
- 分頁 envelope 中的網址使用 `http://` 而非 `https://`；請確認 Render／Laravel proxy scheme 設定。
- CORS 目前使用 `Access-Control-Allow-Origin: *`；若後端希望只允許私人 eatGoMap 網域，需要另行收斂 allowlist，並同步保留實際部署來源。
- Place 的篩選、基本 validation 與查無資料已測；尚未建立超過 20 筆資料實測多頁排序，亦未測併發更新。
- Check-in 與 Place 留言已於 Production 上線；尚待以可清理測試資料完成建立、本人 PATCH／DELETE、另一位使用者 403 與 0.5 評分／2,000 字 validation E2E。
- 其他契約端點、錯誤格式及資料權限仍待逐項測試。

## 契約端點盤點（2026-12-01）

依使用者提供的《Eat Travel Map API v1 契約草案》（2026-11-30）整理。這是契約盤點，不代表未測端點已部署或通過實測。

| 功能 | 契約端點 | 實測狀態 |
|---|---|---|
| 使用者與 token | `GET /users`、`POST /auth/tokens`、`GET /me`、`DELETE /auth/token` | 主流程與無 token、亂碼 token、撤銷後 token 均已複測；未授權目前正確回 HTTP 401 |
| 共同收藏與地點欄位 | `GET /places`、`POST /places`、`GET /places/{place}`、`PATCH /places/{place}`、`DELETE /places/{place}` | 主流程均已實測；PATCH 五個 `custom_*`、部分更新、null 清除及兩人共用均通過 |
| Check-in | `GET /check-ins`、`POST /check-ins`、`GET /check-ins/{checkIn}`、`PATCH /check-ins/{checkIn}`、`DELETE /check-ins/{checkIn}` | 2026-12-06 已確認路由與帶 token 列表 HTTP 200，前端已完成 CRUD client 與畫面串接；寫入及權限 E2E 待執行 |
| Place 留言 | `GET／POST /places/{place}/comments`、`PATCH／DELETE /places/{place}/comments/{comment}` | 2026-12-06 已確認路由與帶 token 列表 HTTP 200，前端已完成 client 與畫面串接；寫入及權限 E2E 待執行 |
| 照片、Trip／旅遊日誌 | 無 MVP 端點 | 契約明確排除照片與 Trip，不可據此推定後續 API 已存在 |

契約與暫用前端 API／示意資料的完整差異，見 [`2026-12-01 eatGoMap API 與假資料比對`](../../../../../_workspace/_reports/2026-12-01_eatgomap_partner_api_mock_data_comparison.md)。

## 後續更新規則

- 每次測試記錄日期、方法與路徑、必要 request 欄位、狀態碼、去識別化回應、判定及 request ID（若有）。
- 測試建立的 token 不得寫入文件；完成後應撤銷。
- 只把實際呼叫驗證過的行為標為「已驗證」。若不同條件結果不同，拆開記錄，不以單次成功推定完整契約。
- 合作方修正後，新增複測結果並保留先前結果脈絡，不覆寫成彷彿從未發生。
- 這是 Project 測試紀錄，不是平台共用規則或正式 API 契約。
