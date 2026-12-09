# eatGoMap 共用資料功能執行書（Worker＋D1）

狀態：**規劃中，尚未實作**。2026-12-09 建立；同日依使用者對 M0 七項待決事項的回覆修訂（見修訂紀錄）。本文件屬 Project 層執行規劃，不是已確認的 API 契約或 D1 Schema；文中的資料表與 API 都是草案。第 8 節剩餘問題確認前，不開始 M3 之後的資料庫工作。

## 1. 目標與範圍

把「兩位使用者共用、需要長期保存」的新功能資料放到我們自己的 Cloudflare Worker＋D1；既有的收藏、打卡與留言仍由合作方 API 負責。

| 功能 | 里程碑 | 說明 |
|---|---|---|
| 排行頁（底部導覽「排行」）＋評分榜 | M1 | 純前端；評分榜沿用合作方打卡資料，不需資料庫 |
| ~~eatGoMap 正式環境~~ | ~~M2~~ | **2026-12-09 取消**：全部使用 Staging，不開正式環境、不申請新金鑰 |
| Worker 共用基礎 | M3 | 身分 id、驗證快取、跨服務檢查 |
| 待吃／推薦名單 | M4 | 地圖左下角皇冠改為入口 |
| 排行加入與記名投票 | M5 | 只能加入打過卡的店；長期存在、即時、記名 |
| 二訪冷卻 | M6（可選） | 已有 [`REVISIT_COOLDOWN_PROPOSAL.md`](./REVISIT_COOLDOWN_PROPOSAL.md)，使用者表示近期不做 |
| 地圖偏好（半徑、分類） | 不納入 | 個人資料，已存瀏覽器 localStorage |

### 已確認的決定（2026-12-09）

1. ~~開正式環境~~ → **2026-12-09 改為全部使用 Staging**：不開正式環境、不申請新的 Cloudflare 金鑰；Staging（`eatgomap-staging`／`eatgomap-staging-db`）即實際使用的資料環境。
2. **以店為單位**：每間店一筆資料，「想吃」「推薦」「加入排行」「投票」都是這間店的屬性；兩人同時推薦同一間店仍是同一筆店的資料。
3. **資料保留、只控制顯示**：資料不因打卡而刪除，只依狀態決定是否顯示在待吃名單。
4. **排行頁先上**：底部導覽加入「排行」；地圖左下角皇冠改為待吃名單入口，區域評分榜移到排行頁。
5. **提名條件**：任一使用者打過卡的店即可加入排行。
6. **記名、即時、長期投票**：不做開票、沒有截止時間與活動期間；排行即時反映雙方目前的投票。
7. **備份方式由 AI 決定**：見第 4.4 節。

8. **主題由使用者自行新增**：主題（火鍋、小吃…）不寫死，以可新增的主題表補齊，一間店可屬於多個主題。
9. **規則可隨時調整**：本專案是實驗產品，投票上限、移出排行等規則先求可用、之後再改；規則參數放在設定表，調整時不需改資料表結構。
10. **不通知合作方**：我們的資料與合作方各自獨立；我們只讀取合作方既有 API，不要求合作方配合變更。

其他先前已確認：共用資料用 D1，不用整份 JSON 檔；個人偏好存瀏覽器；「加入待吃名單」按鈕只在已收藏時顯示；排行只能從已打卡店家匯入，限制由後端執行。

## 2. 責任分工

| 資料 | 事實來源 | 說明 |
|---|---|---|
| 收藏地點、打卡、留言、使用者 | 合作方 API | 不變 |
| 店的附加屬性：想吃、推薦、排行、投票 | 我們的 Worker＋D1 | 以合作方 Place id、User id 關聯 |
| 地圖偏好 | 瀏覽器 localStorage | 個人資料，非事實來源 |
| 前端 Store／IndexedDB | 無（只是投影） | 後端回應一律優先 |

規則：

- 同一種資料只有一個事實來源，不在兩個後端各存一份。
- 我們的資料表只保存合作方的 id，不複製店名、地址；顯示時以合作方資料為準。
- 合作方刪除收藏後，我們的資料保留；讀取時以合作方收藏清單過濾，不顯示已不存在的店。

## 3. 現有基礎與需補強處

已有：

- Staging Worker `eatgomap-staging` 與 D1 `eatgomap-staging-db`，Migration 目錄 `platform/worker/migrations/eatgomap/`（目前到 `0005`）。
- `authenticateEatGoMapPartner()`（`platform/worker/src/index.js`）：以前端送來的合作方 Bearer token 呼叫合作方 `GET /me` 確認身分。
- `/api/eatgomap/*` 在非 eatGoMap Worker 一律回 404（Project 隔離）。
- eatGoMap Release manifest 已帶 `minimumSchemaVersion`（v0.1.48 為 `0005_place_id_only.sql`）。

需補強：

1. **正式環境尚未啟用**（已決定不使用，僅保留背景說明）：[`PRODUCTION_DEPLOYMENT_CONTRACT.md`](../../../../../_VibeCore/engineering/PRODUCTION_DEPLOYMENT_CONTRACT.md) 仍是草案，狀態為「M9-2 完成前禁止」；沒有 `deploy-production.yml`、正式 Secrets，正式發布白名單只有 game-demo、dineCore、project-b。
2. **使用者 id**：目前驗證只回傳顯示名稱；寫入資料需要合作方 user id。
3. **驗證快取**：每次呼叫都問合作方 `/me`，會被 Render 冷啟動（20～50 秒）拖慢；改為以 token 雜湊作 key 快取約 5 分鐘，token 原文不寫入任何儲存。
4. **跨服務檢查**：加入待吃時確認已收藏、加入排行時確認已打卡；Worker 帶同一個 token 呼叫合作方 `GET /places/{id}`，不信任前端傳入的狀態。
5. **版本控制台未接上 eatGoMap**：`release-console-contract.mjs` 白名單沒有 eatGoMap，無法從控制台查看或回退 eatGoMap 版本。

## 4. 資料設計

### 4.1 以店為單位的資料表（草案）

```sql
-- 每間店一筆：店是主體，各功能是它的屬性
CREATE TABLE eatgomap_place_extras (
  place_id   INTEGER PRIMARY KEY NOT NULL,   -- 合作方 Place id
  ranked_by  INTEGER,                        -- 把店加入排行的人；NULL 表示不在排行
  ranked_at  TEXT,
  extra      TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(extra)),  -- 彈性附加資訊
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 誰對這間店標了什麼（想吃／推薦）；每人每種最多一筆
CREATE TABLE eatgomap_place_marks (
  place_id   INTEGER NOT NULL REFERENCES eatgomap_place_extras (place_id),
  user_id    INTEGER NOT NULL,               -- 合作方 user id
  kind       TEXT NOT NULL CHECK (kind IN ('want', 'recommend')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (place_id, user_id, kind)
);

-- 記名投票：每人對每間店的票數
CREATE TABLE eatgomap_place_votes (
  place_id   INTEGER NOT NULL REFERENCES eatgomap_place_extras (place_id),
  user_id    INTEGER NOT NULL,
  votes      INTEGER NOT NULL CHECK (votes >= 1),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (place_id, user_id)
);
```

### 4.1.1 主題與規則設定（草案）

```sql
-- 使用者自行新增的主題；名稱不分大小寫唯一
CREATE TABLE eatgomap_themes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(trim(name)) BETWEEN 1 AND 20),
  created_by INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 店與主題的對應；一間店可有多個主題
CREATE TABLE eatgomap_place_themes (
  place_id   INTEGER NOT NULL REFERENCES eatgomap_place_extras (place_id),
  theme_id   INTEGER NOT NULL REFERENCES eatgomap_themes (id),
  added_by   INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (place_id, theme_id)
);

-- 可調整的規則參數；例如 ('voting', '{"votes_per_user":20,"max_votes_per_place":5}')
CREATE TABLE eatgomap_settings (
  key        TEXT PRIMARY KEY NOT NULL,
  value      TEXT NOT NULL CHECK (json_valid(value)),
  updated_by INTEGER,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
```

- 用主題表而不是在店上留一個文字欄位：可避免「火鍋／火鍋店」這類重複或錯字，也能列出所有主題、依主題篩選排行。
- 投票上限放在設定表，由 Worker 讀取後檢查；要把總票數從 20 改成 40，只要更新設定，不需 Migration。資料表只保留「票數至少 1」的基本限制。

**為什麼「誰標了什麼」放子表，不直接做成店那一筆的欄位**：店仍然只有一筆（`eatgomap_place_extras`），API 也以「一間店一個物件」回傳。但「誰想吃、誰推薦、誰投幾票」有兩個人、會分別修改：若全塞在同一筆的欄位或 JSON 陣列裡，兩人同時操作時要「讀出整筆 → 改 → 寫回」，後寫的人會蓋掉先寫的人；放在以「店＋人」為鍵的子表，每人只動自己那一列，不會互相覆蓋，也能記錄各自的時間。

### 4.2 API 回傳形狀（以店為單位）

```json
{
  "place_id": 12,
  "marks": {
    "want": [{ "user_id": 1, "created_at": "2026-12-09T08:00:00Z" }],
    "recommend": [{ "user_id": 2, "created_at": "2026-12-09T08:05:00Z" }]
  },
  "ranking": {
    "ranked": true,
    "ranked_by": 1,
    "votes": [{ "user_id": 1, "votes": 5 }, { "user_id": 2, "votes": 3 }],
    "total_votes": 8
  }
}
```

### 4.3 顯示規則（資料保留，只控制顯示）

- **待吃名單**：店有任一 `want` 或 `recommend` 標記時列入；顯示「想吃」「推薦」與標記者（例如「Tako 推薦」）。
- **吃過後**：若合作方打卡資料中，有晚於標記時間的打卡，該店從待吃名單隱藏，可在「已吃過」切換查看；D1 資料不刪除。是否已吃由前端讀取時以合作方打卡判斷，不寫回 D1，避免兩個後端狀態不同步。
- 使用者也可以主動取消自己的標記（刪除自己那一列）。
- **排行**：`ranked_by` 不為 NULL 的店列入；依總票數排序，同票時比較投票人數，仍相同則並列。

### 4.4 備份方式（AI 決定；2026-12-09 依「全部用 Staging」調整）

Staging 就是實際資料，沒有另一個環境可先測，因此：

1. **本機先測**：Migration 與 API 先在本機 D1（`wrangler.eatgomap-local.jsonc`）完整測試，通過後才推部署 Tag。
2. **Migration 前完整匯出**：推送會套用 Migration 的部署 Tag 前，以 `wrangler d1 export eatgomap-staging-db --remote` 匯出備份，並匯入本機臨時資料庫確認可還原；失敗即不推 Tag。
3. **D1 時間點還原（Time Travel）**：誤操作時的快速回復；保留天數依 Cloudflare 方案，首次 Migration 前確認並記錄。
4. **只往前加**：Migration 只新增資料表或欄位，不刪除、不改名既有結構。
5. 每週自動匯出：資料量成長後再評估，第一版不做。

## 5. API 草案

全部需要合作方 Bearer token；只存在於 eatGoMap Worker。

| 方法與路徑 | 用途 | 主要檢查 |
|---|---|---|
| `GET /api/eatgomap/place-extras` | 一次取得所有店的屬性（以店為單位） | — |
| `PUT /api/eatgomap/place-extras/{placeId}/marks/{kind}` | 標記自己「想吃」或「推薦」 | 店須為合作方現存收藏；重複標記視為成功 |
| `DELETE /api/eatgomap/place-extras/{placeId}/marks/{kind}` | 取消自己的標記 | 只能取消自己的 |
| `PUT /api/eatgomap/place-extras/{placeId}/ranking` | 把店加入排行 | 任一使用者打過卡（合作方 `check_ins_count > 0`） |
| `DELETE /api/eatgomap/place-extras/{placeId}/ranking` | 移出排行 | 權限與票數處理見第 8 節 |
| `PUT /api/eatgomap/place-extras/{placeId}/my-votes` | 設定自己對這間店的票數（0 表示收回） | 店須在排行；依設定表的總票數與單店上限 |
| `GET /api/eatgomap/themes`、`POST /api/eatgomap/themes` | 列出、新增主題 | 名稱 1～20 字、不可重複 |
| `PUT`／`DELETE /api/eatgomap/place-extras/{placeId}/themes/{themeId}` | 替店加上或移除主題 | 主題須存在 |
| `GET /api/eatgomap/settings`、`PUT /api/eatgomap/settings/{key}` | 讀取、調整規則參數 | 只接受已知的 key 與合法範圍 |

錯誤語意：未登入或 token 失效 401、非本人操作 403、店不存在 404、違反規則 422、合作方暫時無法驗證 503。錯誤格式沿用 Worker `HttpError` 與 `x-trace-id`。

## 6. 前端結構

- **排行模組**（暫名 `ranking`）：底部導覽「排行」；先放評分榜（由 `map-home` 移入），M5 再加票選榜。地點資訊只透過 API 取得，不直接引用 `map-home` 的 Store 或原始碼。
- **待吃名單**：放在 `map-home`。地點卡片在已收藏時顯示「加入待吃名單」與「推薦」；地圖左下角皇冠改為待吃名單入口。
- 失敗處理：我們的 API 或合作方暫時無法使用時，只讓待吃與投票區塊顯示錯誤，地圖與收藏照常運作。

## 7. 里程碑

| 階段 | 工作與交付 | 驗收與停點 |
|---|---|---|
| **M0 規則定案** | 七項待決事項已回覆（2026-12-09）；第 8 節剩餘問題待確認。 | 剩餘問題確認後才開始 M4。M1、M2、M3 不受影響。 |
| **M1 排行頁＋評分榜（純前端）** | 新增排行模組與底部導覽「排行」；區域評分榜移入；皇冠在 M4 前暫時保留為排行捷徑。 | Build、測試、瀏覽器驗證；不動資料庫，可直接走 Staging 部署。 |
| ~~M2 正式環境（平台層）~~ | **已取消（2026-12-09）**，以下保留原規劃供日後參考。 **先決條件**：使用者裁決 Cloudflare Token 權限路徑（[`M9_2_CLOUDFLARE_TOKEN_SCOPE_FINDING.md`](../../../../../_workspace/_reports/2026-10-21_tag_release_version_console/M9_2_CLOUDFLARE_TOKEN_SCOPE_FINDING.md)，2026-10-22 起待裁決）。之後依 `PRODUCTION_DEPLOYMENT_CONTRACT.md` 把 eatGoMap 加入正式發布：正式 Worker 與 D1（`eatgomap-production`、`eatgomap-production-db`）、`prod_eatgomap_v*` Tag、`deploy-production.yml`、正式 Secrets 與人工核准、備份與還原演練、正式網址與 Smoke；Google Maps Key 加入正式網址限制；版本控制台接上 eatGoMap。 | 屬平台工程規格變更與新雲端資源，**每一步建立前另外取得使用者明確同意**；需使用者在 GitHub／Cloudflare 完成的設定會列出清單。完成前不把正式資料寫入任何環境。 |
| **M3 Worker 共用基礎** | 驗證回傳 user id 與驗證快取；合作方地點查詢工具；新路由骨架；Worker 測試（本機 D1）。 | `npm test`、`npm run check` 通過；既有 IndexedDB 備份與收藏 Smoke 不受影響。 |
| **M4 待吃／推薦名單** | Migration（店屬性表、標記表）；標記 API 與測試；卡片按鈕、皇冠改為待吃入口、名單與「已吃過」切換。 | 本機 D1 先完整測試；**推送會套用 Migration 的部署 Tag 前，先備份並取得使用者同意**。兩人實測：一人標記、另一人看得到標記者；打卡後自動隱藏。 |
| **M5 排行加入與記名投票** | Migration（投票表）；加入排行與投票 API（含同時送出、上限測試）；排行頁票選榜。 | 規則測試全過；備份後取得同意再套用；兩人實際投票並即時看到排行變化。 |
| **M6 二訪冷卻（可選）** | 依既有提案實作；使用者重新啟動時才進行。 | 依該提案的驗收方式。 |

順序說明：M1 已完成；M2 取消；M3 → M4 → M5 依序進行，開發先在本機 D1 測試，再部署到 Staging（即實際使用環境）。

每個里程碑結案時，在本文件記錄日期、實際差異、測試證據與使用者回饋，並執行文末的合規驗收。

## 8. 剩餘待確認事項

| # | 問題 | 狀態／建議 |
|---|---|---|
| A | 投票上限（總票數 20 或 40、單店上限） | **之後再討論**；先以 20／5 作為設定表初始值，隨時可改 |
| B | 主題分類 | **已決定**：使用者自行新增，見 4.1.1 |
| C | 店移出排行時票數怎麼處理、誰可移出 | **之後再討論**；M5 第一版先只允許零票時移出，其餘之後依使用回饋調整 |
| D | M2 完成前是否先在 Staging 試用待吃名單 | **已決定**：全部使用 Staging，M2 取消，此題不再適用 |
| E | 是否通知合作方 | **已決定**：不通知 |
| F | M2 的 Cloudflare Token 權限路徑 | **因 M2 取消而作廢**；以下為當時紀錄：2026-12-09 決定沿用現有 Cloudflare 帳戶（不開新帳戶）。仍須另建正式專用 Token，不可共用 Staging Token／Secret（正式發布隔離契約）。**採 M9-2 選項 3：全自動 Migration**，使用者知悉並接受正式 Token（Workers 部署＋Account 層級 D1 Edit）可操作同帳戶的 Staging Worker／D1；以 GitHub `production` Environment 人工核准限制執行時機，首次建立 Worker 後將 Workers Admin 輪替為各正式 Worker 的 Editor。Google Maps 金鑰沿用現有，加上正式網址限制，並另存一份至正式 Environment Secret。 |

## 9. 風險

- **雙後端相依**：合作方慢或停機時，標記與加入排行的檢查會失敗（回 503），已存在的資料仍可讀。
- **沒有獨立測試環境**：Staging 即實際資料，部署錯誤會直接影響使用中的資料；以本機 D1 先測、Migration 前備份與只往前加降低風險。
- **孤兒資料**：合作方刪除收藏後只在讀取時過濾，不做跨服務同步刪除。
- **資料不可回退**：Migration 不隨 Worker 回退；資料表只往前加。
- **資料可見性**：合作方看不到這些資料；若之後要整合進合作方系統，需另外規劃匯出。

## M1 結案紀錄（2026-12-09，本機完成，未部署）

- 新增 `ranking` 模組（`/ranking`，底部導覽「排行」排序 3；日誌改為 4），`project.config.js` 已登錄。評分榜由 `map-home` 移入：`regionRanking.js` 以 `git mv` 移到排行模組，距離計算改用模組自有的 `placeGeometry.js`；頭像與標記圖示複製到 `ranking/assets`，維持模組互不依賴。
- 與原地圖面板的差異：改列**全部**共同收藏（原為地圖附近清單），新增美食／景點篩選與名次；後端未回應時先顯示本機快照並標示；未登入時提示前往地圖登入；票選榜分頁預留、停用。
- `map-home`：移除評分榜面板與樣式；皇冠改為前往 `/ranking`（M4 改為待吃入口）；新增路由參數 `place`，地圖與收藏就緒後開啟該收藏卡片並移除參數；選取的收藏不在附近清單時改由完整清單取得。`eatGoMapFavoriteStore` 新增 `listAllCheckIns()` 供排行模組經 Container 讀取打卡。
- 驗證：eatGoMap Cloudflare Build、測試 2/2、20/20、5/5（評分榜測試已改指向新路徑）通過；本機瀏覽器確認底部導覽為「地圖／收藏／排行／日誌」、排行 30 筆並顯示評分頭像、點選 1.5 公里外的「客美多咖啡 - 中山店」回到地圖開啟卡片且參數已移除、皇冠前往 `/ranking`、Console 無 error。手機寬度版面未實測（瀏覽器視窗無法縮小），樣式沿用旅遊日誌同一套規則。
- 合規複查：見文末合規驗收「World：模組低耦合」，M1 部分已驗證。

## M3 結案紀錄（2026-12-09，本機完成，未部署）

- 新增 `platform/worker/src/eatgomap-partner.js`：`authenticateEatGoMapPartner()` 由 `index.js` 移入並改為回傳 `{ username, id }`（IndexedDB 備份仍只用 `username`）；身分以 token 的 SHA-256 雜湊為 key 快取 5 分鐘、上限 200 筆，失敗不快取；`requireEatGoMapUser()` 在缺少 user id 時回 502；`fetchPartnerPlace()` 以使用者 token 查合作方地點，回傳打卡數，已取消收藏或不存在回 404、401 轉 401、合作方失敗 502、無法連線 503；`parsePartnerPlaceId()` 只接受正整數。
- 與規劃的差異：Worker 路由只支援固定路徑，M4 的 API 改以查詢參數（`?placeId=`）傳遞 id，與既有收藏 API 一致，不修改路由器；M3 不新增對外路由。
- 共用 Worker 變更：CORS 允許方法由 `GET, POST, OPTIONS` 擴為 `GET, POST, PUT, DELETE, OPTIONS`（既有收藏 API 的 DELETE 原本就缺；只增加允許的方法，不影響既有呼叫）。
- 驗證：新增 `test/eatgomap-partner.test.mjs`（快取命中與過期、不同 token 隔離、失敗不快取、缺 token／無法連線、缺 user id、placeId 驗證、地點查詢各種回應、自訂 base URL）；既有備份測試改為預期回傳 `id` 並在重測 401 前清除快取；Miniflare 測試的模組清單加入新檔案。`npm test` 94/94、`npm run check`、`wrangler deploy --dry-run -c wrangler.eatgomap-staging.json` 通過。
- 合規複查：token 不寫入儲存、日誌或回應（只存雜湊作快取 key）；錯誤沿用 `HttpError`／`errorResponse` 與 `x-trace-id`；未新增 D1 Migration。

## M4 結案紀錄（2026-12-09）

- Worker：Migration `0006_place_extras_marks.sql`（`eatgomap_place_extras` 每店一筆、`eatgomap_place_marks` 以「店＋人＋種類」為鍵）；`src/eatgomap-place-extras.js` 提供 `GET /api/eatgomap/place-extras`（以店為單位回傳標記）、`PUT /api/eatgomap/place-marks`（body `{ placeId, kind }`，user id 由 token 決定，先向合作方確認為現存收藏）、`DELETE /api/eatgomap/place-marks?placeId=&kind=`（只刪本人標記，店資料保留）。合作方回 502／503／504 改視為暫時無法使用（503）。
- 與第 5 節草案的差異：路徑改為固定路徑加查詢參數（Worker 路由不支援路徑參數）；第一版只回傳有標記的店，排行與投票屬性留待 M5 以新增欄位或資料表加入。
- 前端：`api/placeExtrasApi.js`、`eatGoMapPlaceExtrasStore`；收藏卡片新增「加入待吃名單」「推薦」與標記摘要；地圖左下角改為愛心圖示的待吃名單入口，面板列出有標記的收藏、已吃過預設隱藏可切換；完整同步成功後一併更新標記。排行頁桌機版改為與地圖、日誌相同的雙欄版面。
- 本機驗證：Worker `npm test` 102/102（新增 `test/eatgomap-place-extras.test.js`：未登入、兩人分別標記同一店、重複標記、不可冒充、只刪本人、非收藏與參數錯誤、合作方 503、身分快取、Project 隔離、資料表約束）、`npm run check` 與 eatGoMap 設定 dry-run 通過；本機 D1 套用 Migration 時發現檔案結尾缺分號會與 Wrangler 附加的紀錄語句連成語法錯誤，已修正後套用成功；本機瀏覽器以真實登入完成「加入待吃 → 推薦 → 名單顯示 → 取消推薦」，本機 D1 寫入 user id 1 的兩筆標記，Console 無 error；並修正卡片新增一列後分頁列被撐高的版面問題。
- 部署前備份與部署結果見下方「M4 部署紀錄」。

## M4 部署紀錄（2026-12-09，Staging v0.1.49）

- 部署前備份：`wrangler d1 export eatgomap-staging-db --remote` 匯出至 `_workspace/_reports/eatgomap-d1-backups/2026-12-09/eatgomap-staging-pre-0006.sql`（權限僅本人，SHA-256 `9b4bdc766f0ed644887f557289c3acb453e657267a970cf0150cf14554e0f6a8`，不納入 Git）；匯入臨時 SQLite 確認可還原（Migration 0001–0005、`eatgomap_favorites` 6 筆）。Time Travel 部署前書籤 `0000005d-00000000-0000513c-f1601ad7d2d685860cc236e9109e47f7`。
- Commit `f515a5d`、Tag `dep_eatgomap_v0.1.49`、Run `48249766798` success；Workflow 推導最低 Schema 為 `0006_place_extras_marks.sql` 並套用成功；Cloudflare Version `cdcc9a80-a032-425a-b253-f602fb42b583`；Release 含 ZIP／manifest／sha256。
- 線上驗證：`/api/health` ok；`GET /api/eatgomap/place-extras` 無 token 回 401；CORS 允許 `GET, POST, PUT, DELETE, OPTIONS`；線上 bundle 含 `0.1.49` 與標記 API；遠端 D1 最新 Migration 為 0006、標記 0 筆、既有收藏表 6 筆未受影響。
- 待使用者實測：兩人以手機互相加入待吃／推薦並在待吃名單看到對方名字；打卡後該店自動隱藏。

## M5 結案紀錄（2026-12-09，本機完成，未部署）

- 範圍調整：主題分類（使用者自行新增）規則較多，移出 M5，另列後續小里程碑；本次只做加入排行、記名投票與規則設定表。
- Worker：Migration `0007_place_ranking_votes.sql`（`eatgomap_place_extras` 新增 `ranked_by`、`ranked_at`；新增 `eatgomap_place_votes`、`eatgomap_settings`，初始 `voting` 為每人 20 票、單店 5 票）。`GET /api/eatgomap/place-extras` 每店加回 `ranking { ranked, ranked_by, ranked_at, votes, total_votes }` 並附 `settings.voting`；`PUT`／`DELETE /api/eatgomap/place-ranking`（加入限合作方打卡數 ≥ 1，重複加入保留原加入者；移出限零票）；`PUT /api/eatgomap/place-votes`（`{ placeId, votes }`，0 表示收回，單店上限與總票數在同一 SQL 陳述式內檢查並寫入）。
- 前端：排行頁啟用「票選榜」：剩餘票數、從已打卡店家加入、依總票數排名（同票比投票人數，仍同則並列）、各人票數、自己的票數加減、零票可移出；`eatGoMapPlaceExtrasStore` 新增 `setRanked`、`setVotes` 與 `voting`。
- 驗證：Worker `npm test` 107/107（新增：未打卡不可加入、重複加入不改加入者、單店上限與整數、改票取代不累加、0 票收回、5 筆同時投票只成功 4 筆且總數恰為 20、有票不可移出、移出後不可投票、設定表改為 40 立即生效）；Wrangler 對本機 D1 套用 0007 成功；`npm run check` 與 eatGoMap dry-run 通過。前端 Build 與測試 2/2、20/20、5/5、3/3（新增 `scripts/test-eatgomap-vote-ranking.mjs`）通過；本機瀏覽器以真實登入完成加入排行、投 3 票與 5 票、第 6 票按鈕停用、剩餘票數正確、收回至 0 後移出、重新整理後資料保留，Console 無 error。
- 部署（2026-12-09，Staging v0.1.50）：部署前匯出 `_workspace/_reports/eatgomap-d1-backups/2026-12-09/eatgomap-staging-pre-0007.sql`（SHA-256 `07ddf76a64e80d63b992e9aeb564e87ffe9108db31d0ddf3ea888b1e8bfc399f`，已匯入臨時 SQLite 確認可還原，含使用者已建立的 2 筆標記），Time Travel 書籤 `00000060-00000000-0000513c-d3bbf5354dcc4940ff4d3b71c9e02eaa`。Commit `d6f19ee`、Tag `dep_eatgomap_v0.1.50`、Run `48254069445` success，Migration 0007 套用成功，Cloudflare Version `4f2c45ab-810d-4058-9f01-a85db3cf96d2`。線上驗證：health ok、`PUT /api/eatgomap/place-votes` 無 token 回 401、bundle 為 0.1.50、遠端 D1 最新 Migration 0007、既有 2 筆標記與 6 筆舊收藏保留、`voting` 設定為 20／5。

## 新店探索與推薦規則調整（2026-12-09，本機完成，未部署）

使用者回饋「推薦與待吃越來越重疊」，經討論確認：

- 「待吃名單」更名為「**新店探索**」：只收**本人還沒吃過**的店；「吃過」定義為本人在該店有**評分**的打卡，只打卡沒評分（路過、排隊沒吃到）不算吃過。不改合作方 API（打卡本來就有可空的 `personal_rating`）。
- 「推薦」單純是想推薦給對方，**不限是否吃過**，按鈕文字為「推薦」。
- 面板分「新店探索」（本人想去）與「推薦給我」（對方推薦）兩頁；本人在標記之後留下有評分的打卡即收起，可切換「顯示已吃過的店」。
- 地圖左下角入口改為指南針圖示；打卡表單評分欄加註「有評分才算吃過」。
- Worker：`hasPartnerUserRated()` 查合作方本人在該店的打卡（最多 100 筆）判斷是否評分過；新加入新店探索時已吃過回 422 `ALREADY_RATED`，已在名單中的重複加入仍視為成功；推薦不檢查。不需 Migration，內部種類代號仍為 `want`／`recommend`。
- 驗證：Worker `npm test` 109/109（新增：有評分不可加入、只打卡沒評分可加入、對方吃過不影響、推薦不限）；前端 Build 通過；本機瀏覽器確認已評分店家按鈕停用並說明、未評分店家可加入並出現在「新店探索」分頁、兩個分頁計數、評分提示與「推薦」按鈕文字，Console 無 error。

## 推薦改為共用候選清單（2026-12-09，本機完成，未部署）

- 使用者說明：推薦不一定是誰推薦給誰，兩人可能都推薦幾家，只是想從中選一間。
- 面板第二頁由「推薦給我」改名「推薦」，列出**兩人所有推薦**（含自己推薦的），每筆顯示推薦者；空清單只寫「暫無推薦」。
- 收起規則：推薦之後**任何人**留下有評分的打卡即視為已挑去吃過；新店探索仍只看本人。後端不變。
- 驗證：前端 Build 通過；本機瀏覽器確認空清單顯示「暫無推薦」、自己推薦的「猓玀苑」出現在「推薦」頁並註明「Tako 推薦」。

## 新店探索隱藏已吃過的店（2026-12-09，本機完成，未部署）

- 使用者回饋：停用的按鈕與已吃過的店仍會被誤按。
- 卡片：本人評分過的店**不顯示**「加入新店探索」按鈕（原為停用加說明），打卡紀錄讀取完成前也先不顯示；「推薦」照常顯示。
- 新店探索分頁：本人在該店有任何評分打卡就**完全不列出**，不提供「顯示已吃過的店」切換；該切換只保留在「推薦」分頁。後端規則不變。
- 驗證：前端 Build 通過；本機瀏覽器確認評分過的「客美多」卡片只有「推薦」按鈕、未評分的「猓玀苑」兩個按鈕都在、新店探索分頁只列猓玀苑且無切換。

## 主題分類結案紀錄（2026-12-09，本機完成，未部署）

- 預設規則（使用者可再調整）：任何人可新增主題，名稱 1～20 字、不分大小寫唯一，同名沿用既有；主題總數上限 100；一間店可有多個主題，任何人可加上或拿掉；第一版不提供主題改名與刪除，避免誤刪造成大量店家失去主題。
- Worker：Migration `0008_place_themes.sql`（`eatgomap_themes`、`eatgomap_place_themes`）；`POST /api/eatgomap/themes`、`PUT`／`DELETE /api/eatgomap/place-themes`（加上時店須為合作方現存收藏、主題須存在）；`GET /api/eatgomap/place-extras` 每店加回 `themes`（主題 id），並附全部主題清單。
- 前端：卡片「資訊」分頁新增主題列（主題標籤、拿掉、＋主題選單：套用既有主題或新增後直接套用）；排行頁新增主題篩選（只列有店使用的主題），套用到評分榜與票選榜。
- 驗證：Worker `npm test` 112/112（新增：建立與同名沿用、不分大小寫、名稱長度邊界、加上與拿掉、非收藏與不存在主題、未登入）；本機 D1 以 Wrangler 套用 0008；`npm run check` 與 eatGoMap dry-run 通過；前端 Build 與 4 組測試通過；本機瀏覽器完成「客美多新增並套用『咖啡』→ 排行頁出現 # 咖啡 篩選 → 篩選後只剩客美多」，Console 無 error。
- 待使用者決定：部署（會套用 Migration 0008 到 Staging，部署前先備份）。

## 推薦指數與推薦人頭像（2026-12-09，本機完成，未部署）

- 使用者提議：推薦加上指數，三個等級「可以去」「跟你說要去」「必須去」，與新店探索更有區別；選擇方式用彈窗，點完即關閉；推薦清單前面放推薦人頭像。
- Worker：Migration `0009_recommend_level.sql` 在 `eatgomap_place_marks` 新增 `level`（1～3，僅推薦使用），既有推薦預設 1；`PUT /api/eatgomap/place-marks` 推薦必帶 `level`、可重送修改（upsert），新店探索帶 `level` 回 422；列表的推薦標記附 `level`。
- 前端：卡片「推薦」改為開啟指數彈窗（必須去／跟你說要去／可以去，已推薦時另有「取消推薦」），點選即存檔關閉，按鈕顯示自己的指數；摘要改為「推薦：Tako 必須去・Julie 可以去」；「推薦」分頁依最高指數排序、同指數依時間，列首顯示推薦人頭像（兩人時錯開疊放）。
- 預設：等級名稱用使用者原提的全名；既有推薦預設「可以去」（使用者未指定，之後可調）。
- 驗證：Worker `npm test` 113/113（新增：缺指數、超出範圍、非整數、新店探索不可帶、修改指數不算新增、兩人各自指數）；本機 D1 套用 0009 後 3 筆既有推薦皆為 1；`npm run check`、eatGoMap dry-run、前端 Build 與 4 組測試通過；本機瀏覽器確認彈窗選項與目前指數標示、改為「必須去」後關閉並更新按鈕與摘要、推薦分頁依指數排序並顯示頭像，Console 無 error。
- 待使用者決定：與主題分類一起部署（Migration 0008、0009，部署前先備份）。

## 合規驗收

企劃階段為設計審查；需實作驗證的項目標為「待驗證」，於各里程碑結案時複查。

| 驗收項 | 適用條款與目前證據 | 判定 |
|---|---|---|
| World：API 為唯一事實交換邊界 | `03_WORLD_API_RULES`：新資料經我們的 Worker API 存取，合作方資料經合作方 API；前端不直接存取資料庫 | 通過（設計） |
| World：後端為事實來源，Store 只是投影 | `02_WORLD_BOUNDARIES` Boundary 8：標記以 D1 為準，`setMark` 以後端回應取代、不做本機假更新；「已吃」由合作方打卡即時判斷不寫回 | M4 通過 |
| World：Project 隔離 | Boundary 2：`/api/eatgomap/*` 只在 eatGoMap Worker 有效；資料表以 `eatgomap_` 為前綴並使用專用 D1；正式與 Staging 資源分離 | 通過（設計） |
| World：模組低耦合 | Boundary 3、4：排行模組不引用 `map-home` 內部程式（`regionRanking.js` 移入、距離計算與圖示自有），收藏與打卡經 Container 的 `eatGoMapFavoriteStore` 取得並以 `world.hasStore` 處理缺席；M1 已以 Build 與瀏覽器驗證。M4、M5 待驗證 | M1 通過 |
| World：變更協議 | `08_CHANGE_PROTOCOL`：本規劃不修改 World 文件 | 不適用（未改 World） |
| 工程：正式發布隔離 | `PRODUCTION_DEPLOYMENT_CONTRACT.md`：本專案不建立 Production、不使用 `prod_*` Tag；使用者決定 Staging 即實際使用環境，部署仍只走既有 `dep_eatgomap_*` Staging 流程 | 不適用（不開正式環境） |
| 工程：API 錯誤模型 | `_VibeCore/api/` 錯誤語意：401／400／404／503 沿用 Worker `HttpError` 格式與 `x-trace-id`，Miniflare 測試已驗證 | M4 通過 |
| 工程：Migration 與備份 | `platform/worker/index.md` 安全邊界、正式發布順序第 4、5 點：Migration 只往前加，套用前備份並完成還原演練，經 Tag Workflow 部署 | 待驗證 |
| 工程：機密資料 | 驗證快取以 token 的 SHA-256 雜湊作 key，token 不寫入文件、日誌、儲存或回應；M3 已以程式審查與單元測試驗證 | M3 通過 |
| 工程：驗證矩陣 | `AI_WORKFLOW.md` §4：Router／Auth／API 需 Build＋契約或 Smoke；Migration 需空庫 Migration 與約束檢查；部署設定需先以 Staging 驗證 | 待驗證 |

## 修訂紀錄

- 2026-12-09：建立。
- 2026-12-09：第三次修訂：使用者確認全部使用 Staging，取消 M2 正式環境與新金鑰；備份方式改為本機先測、Migration 前匯出與還原確認、Time Travel、只往前加。
- 2026-12-09：第二次修訂：主題改為可新增的主題表、規則參數改放設定表；投票上限與移出排行之後再討論；不通知合作方；M2 加上 Cloudflare Token 權限路徑的先決條件。
- 2026-12-09：依使用者回覆 M0 七項修訂：改開正式環境（新增 M2，平台層）；資料改以店為單位（店屬性表＋標記表＋投票表）；資料保留、只控制顯示；排行頁先做（M1）、皇冠改待吃入口；任一人打卡即可加入排行；投票改為記名、即時、長期，不做活動、截止與開票；決定備份方式。新增第 8 節剩餘問題。
