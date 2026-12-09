# 二訪冷卻區間與 eatGoMap 擴充 API：設計提案

狀態：2026-12-08 提案，**暫緩**。使用者表示近期不實作；本文件不是執行書、已確認 API 契約或 D1 Schema，任何內容都不得視為現況證明。重啟時須重新讀完整 World 主鏈與 API World，確認本文假設仍成立，並由使用者逐項確認「待決事項」後才可開工。

## 1. 需求

打卡時多選一個「二訪冷卻區間」，表示多久以後才想再訪：

| 選項值 | 顯示文字 | 冷卻到期 |
|---|---|---|
| `1w` | 1 週後 | 造訪日 + 7 天 |
| `2w` | 2 週後 | 造訪日 + 14 天 |
| `1m` | 1 個月後（預設） | 造訪日 + 1 個日曆月 |
| `6m` | 半年後 | 造訪日 + 6 個日曆月 |
| `never` | 不二訪 | 無到期日，永久不再訪 |

使用者原意：合作方後端未必願意加這個欄位；先由我們自己的後端承接這類「合作方沒有、但 eatGoMap 想要」的資料，前端在背景同步。

## 2. 為何不只存前端 IndexedDB

- `03_WORLD_API_RULES` 與 INV-08／INV-09：後端是事實權威，Store 只是投影；「在前端推測、硬編碼或模擬後端事實並當作真實資料使用」屬於結構性錯誤。只存 IndexedDB 的冷卻設定會成為沒有後端的共享事實。
- 實務上也不成立：Tako 與 Julie 互相看不到，換裝置或清除瀏覽器資料就消失。
- 因此 IndexedDB 只能當**快取與待送出佇列**，事實存放在我們自己的後端。

## 3. 架構：eatGoMap 擴充 API

沿用既有 eatGoMap Staging Worker（`eatgomap-staging`）與 D1（`eatgomap-staging-db`），新增 `/api/eatgomap/revisits`。

已存在、可直接沿用的基礎（2026-12-08 讀碼確認）：

- `platform/worker/src/index.js` 的 `authenticateEatGoMapPartner()`：以前端送來的合作方 Bearer token 呼叫合作方 `/me` 驗證身分；`/api/idb-backups` 已採用。
- `/api/eatgomap/*` 在非 eatGoMap 的 Worker 一律回 404（INV-02 Project 隔離）。
- D1 Migration 目錄 `platform/worker/migrations/eatgomap/`（目前到 `0005`）。

需要調整的地方：

- `authenticateEatGoMapPartner()` 目前只回傳 `username`，需同時回傳合作方使用者 `id`，作為資料歸屬。
- CORS `Access-Control-Allow-Methods` 目前只有 `GET, POST, OPTIONS`；若採 `DELETE` 需補上，或刪除也用 `POST`。

### 3.1 責任分工

| 資料 | 事實來源 | 說明 |
|---|---|---|
| 打卡本身（日期、評分、心得、作者） | 合作方 API | 不變 |
| 二訪冷卻選項與到期日 | 我們的 Worker＋D1 | 以合作方打卡 id 關聯 |
| 前端 IndexedDB | 無（只是投影） | 快取上次結果、離線待送佇列；後端回應一律覆蓋 |

## 4. D1 資料表草案

`migrations/eatgomap/0006_checkin_revisits.sql`（草案）：

```sql
CREATE TABLE eatgomap_checkin_revisits (
  check_in_id   INTEGER PRIMARY KEY NOT NULL,          -- 合作方打卡 id
  place_id      INTEGER NOT NULL,                      -- 合作方 Place id（由伺服器向合作方查得）
  user_id       INTEGER NOT NULL,                      -- 合作方使用者 id（打卡作者）
  choice        TEXT NOT NULL CHECK (choice IN ('1w', '2w', '1m', '6m', 'never')),
  visited_date  TEXT NOT NULL,                         -- 合作方打卡的造訪日（YYYY-MM-DD）
  revisit_after TEXT,                                  -- 冷卻到期日；never 為 NULL
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX eatgomap_checkin_revisits_place ON eatgomap_checkin_revisits (place_id);
```

- 一筆打卡最多一個冷卻設定。
- `place_id`、`user_id`、`visited_date` 由伺服器向合作方讀取，不信任前端傳入，避免前端偽造歸屬或日期。
- 到期日以「造訪日」起算，不用建立時間，補打卡才會正確。

## 5. API 草案

錯誤沿用 Worker 既有 `HttpError`／`errorResponse` 格式與 `x-trace-id`。

| 方法 | 路徑 | 用途 |
|---|---|---|
| `GET` | `/api/eatgomap/revisits` | 列出全部冷卻設定（兩人共用，資料量 < 500 筆，一次回傳） |
| `PUT` 或 `POST` | `/api/eatgomap/revisits` | 建立或更新：`{ checkInId, choice }` |
| `DELETE` 或 `POST …/delete` | `/api/eatgomap/revisits?checkInId=` | 刪除打卡時一併刪除 |

寫入流程（伺服器端）：

1. `authenticateEatGoMapPartner()` 取得目前使用者。
2. 以同一 token 呼叫合作方 `GET /check-ins/{checkInId}`：不存在回 404；作者不是本人回 403（只有作者能設定自己打卡的冷卻）。
3. 驗證 `choice`，計算 `revisit_after`，upsert。
4. 回傳整筆結果；前端以回應覆蓋本機快取。

失敗語意（對應 API_ERROR_MODEL）：未登入／token 失效 401、非作者 403、打卡不存在 404、選項錯誤 400、合作方暫時無法驗證 503。

## 6. 前端草案（map-home 模組內）

- `modules/map-home/api/revisitApi.js`：只負責傳輸。
- 打卡表單新增「二訪冷卻」單選（5 個選項，預設「1 個月後」）；修改打卡時帶入既有設定。
- 儲存流程：先送合作方打卡；成功後在背景送冷卻設定。冷卻同步失敗不擋打卡成功，改存入 IndexedDB 待送佇列，下次開站或回到前景時重送，並顯示「二訪設定尚未同步」。
- 刪除打卡成功後，背景刪除對應冷卻設定；殘留資料在讀取時與合作方打卡比對，找不到打卡的直接忽略。
- 讀取：與評分榜一樣，開啟需要的畫面時呼叫一次 `GET /api/eatgomap/revisits`，與合作方 `GET /check-ins` 合併。
- `travel-journal` 等其他模組不得假設此功能存在（INV-04）；若日後要顯示，需經 Container 提供的能力取得。

## 7. 地點的冷卻狀態與畫面效果（待決）

建議規則：**地點的冷卻狀態以「造訪日最新的那筆打卡」的設定為準**，不論是誰打的卡；這筆沒有設定時視為「可二訪」。

建議效果（皆待使用者確認）：

- 地圖 Marker：冷卻中變淡；「不二訪」改灰色並加標記。
- 評分榜與收藏列表：顯示「12 天後可二訪」「可二訪」「不再訪」。
- 地點詳情：每筆打卡旁顯示當時選的冷卻區間。
- 之後可加「只看可二訪」篩選。

## 8. 待決事項

1. 兩人設定不同時以誰為準：最新一筆（建議）、取較長者，或各自分開顯示。
2. 第 7 節哪些畫面效果要做。
3. 「1 個月後」用日曆月（建議）還是固定 30 天。
4. 舊打卡（功能上線前）是否一律視為「可二訪」（建議），或補設定入口。
5. 寫入與刪除用 `PUT`／`DELETE`（需改 CORS）或全部用 `POST`。
6. 擴充 API 是否也接手其他合作方沒有的欄位；若是，路徑命名是否統一為 `/api/eatgomap/ext/*`。

## 9. 重啟時的工作順序與 Gate

1. 依 World Gate 讀完整 World 主鏈、API World 及 `IDENTITY_ACCESS_CONTRACT`、部署 Contract；確認本文假設（Worker 驗證方式、D1 綁定、Migration 編號）仍成立。
2. 使用者確認第 8 節。
3. Worker：Migration、handler、`authenticateEatGoMapPartner()` 回傳 id、Worker 測試（本機 D1）。
4. 前端：`revisitApi.js`、打卡表單、待送佇列、畫面效果、Node 測試與瀏覽器驗證。
5. **D1 Migration 套用到 Staging 前另行取得使用者同意**；Migration 不隨 Worker 回退。
6. 使用者說「部署」後依 `TAG_DEPLOYMENT_MANUAL` 發版。
