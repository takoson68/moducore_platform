# eatGoMap 網路收集清單執行書

狀態：**M0–M3 已完成；四態、小卡美化與社群分享預覽隨 Staging v0.1.60 發布**。建立日期：2026-12-14；同日依使用者兩張 UI 圖與文字規格修訂。本文件是 eatGoMap Project 的執行規劃，不是已生效的 API 契約或 D1 Schema。使用者文字規格為本次產品需求；圖像負責視覺與互動參考，圖中的示例內容不是實際資料。

## 1. 目標與現況

在收藏頁現有「附近收藏／所有收藏」旁新增「網路收集」，讓使用者先保存部落格、影片或社群貼文的網址，之後再決定是否轉成真正的地點。網路線索可以沒有確定店名、地址或 Google Place ID。

目前 `map-home/pages/index.vue` 的兩個分頁都顯示合作方 Place API 的共同收藏，Store／IndexedDB 只是畫面投影與快取。`favoriteListTab`、清單狀態、分頁與空狀態目前以 `nearby`／`all` 二值寫成；新增第三頁時需把網路線索的載入、數量、空狀態及分頁與 Place 清單隔開。既有 `eatgomap_place_marks` 是**已收藏店家**的想吃／推薦標記，不能直接拿來保存尚未辨識的網址。

## 2. 第一版建議範圍

| 能力 | 第一版建議 | 邊界 |
|---|---|---|
| 新增網址 | 貼上 HTTP／HTTPS 網址，手動儲存 | 拒絕無效、過長及危險協定；同一清單內正規化後重複網址提示既有項目 |
| 網頁預覽與卡片 | 儲存後嘗試取得頁面標題與預覽縮圖；顯示來源、標題、網址、標籤與想吃程度 | `og:image` 有效且能載入才顯示；沒有或載入失敗時不保留圖片框，文字撐滿卡片。手動標題可覆寫預覽標題 |
| 自訂 Tag | 新增或編輯時可輸入多個標籤；輸入後自動進入標籤庫，已有標籤可單鍵套用／移除 | 正規化空白與重複、限制數量與長度；標籤是網路線索分類，不沿用地點主題表 |
| 常用 Tag | 頂部橫向篩選，按目前清單中標籤出現的項目數遞減排列並顯示計數 | 同數時以名稱穩定排序；移除標籤或項目後即重算，不另外維護易漂移的計數欄位 |
| 想吃程度 | 每筆單選「想吃／超想吃／一定要吃」，右上角只顯示一個獨立徽章；可調整及篩選 | 黃／珊瑚橘／番茄紅依序表示優先度；與 Tag、已收藏 Place 的推薦指數分離 |
| 開啟與移除 | 點擊原始網址開新分頁；移除前明確確認 | 移除不影響合作方收藏或已轉成的地點 |
| 轉換入口 | 卡片保留「轉成待吃」「＋ 轉為地點」兩個操作 | 需先定義如何對應合作方 Place、是否建立收藏、轉換後線索保留與重複處理；M0 未裁決前不可做假成功轉換 |

介面沿用收藏頁第三分頁；上方提示「貼上網路文章、影片或社群連結」，輸入列放網址與新增按鈕，下方是依次數排序的橫向 Tag 篩選與清單。卡片右上為單一想吃程度徽章，Tag 獨立顯示在卡片下方。點「＋ 標籤」開底部「編輯項目與標籤」抽屜，正在編輯的卡片高亮；抽屜可刪除／輸入 Tag、點選常用 Tag 與智慧推薦 Tag，完成儲存後關閉。手機窄版需確認抽屜鍵盤、底部導覽、三個分頁與清單捲動不互相遮擋。來源網址不是地點事實，未完成轉換前不能出現在地圖 Marker、附近收藏、所有收藏或排行榜。

「智慧推薦標籤」第一版建議只用已取得的標題、來源與既有標籤做可解釋的本機字詞比對，顯示候選供人選取；不把建議自動寫入，也不宣稱已使用 AI 或能理解影片內容。若使用者要遠端 AI 推薦，須另定資料傳送、成本、隱私與失敗流程。

## 3. 必須先裁決的資料歸屬

使用者已裁決兩人共用，以 eatGoMap Worker＋D1 為事實來源；兩人均可編輯及移除，移除前須確認。

| 選擇 | 資料來源與效果 | 代價 |
|---|---|---|
| A：兩人共用（建議） | eatGoMap Worker＋D1 為網址線索的事實來源；Tako／Julie 都可看同一清單，建立者可辨識 | 新 Migration、API、測試與 Staging 資料備份；需訂編輯／移除權限 |
| B：各裝置個人清單 | Project Store＋瀏覽器持久化；只在此瀏覽器可見 | 換手機、清瀏覽器資料會失去清單；不能宣稱雙人共用或即時同步 |

已採用 A。合作方 Place API 仍是已收藏地點的事實來源；Worker 的網路線索不代表合作方 Place。合作方 Place API 仍是已收藏地點的事實來源；Worker 的網路線索不可偽裝成合作方 Place。

## 4. 共用方案的資料與 API

新增 eatGoMap 專用、只往前加的 D1 Migration，建立 `eatgomap_web_links`：`id`、`url`、`normalized_url`、`title`、`manual_title`、`note`、`preview_image_url`、`preview_status`、`intent_level`（1／2／3）、`created_by`（合作方 user id）、`created_at`、`updated_at`，以及轉換狀態與 `linked_place_id`（具體欄位待 M0 裁決）。另以 `eatgomap_web_link_tags` 保存一筆線索的多個 Tag，Tag 正規化與唯一性由 D1 約束；常用次數由目前項目關聯計算。對 `normalized_url` 設唯一約束；原始網址保留供開啟與追溯。標題／備註、Tag、URL 上限與空值規則在 M0 定案。縮圖只保存來源網址，不把第三方圖片檔或 HTML 存進 D1；不允許任意圖片 URL 成為內網請求跳板。

Worker 現況：`GET /api/eatgomap/web-links`、`POST /api/eatgomap/web-links`、`PUT /api/eatgomap/web-links?id=`、`DELETE /api/eatgomap/web-links?id=`，以及 `POST /api/eatgomap/web-links/preview?id=` 重新擷取。所有端點驗證合作方 Bearer token，從後端取得 user id，不信任前端提交的建立者。列表可由兩人讀；建立、調整意願／Tag 及移除的權限由 M0 裁決。回應維持既有 Worker 錯誤語意與 trace id；重複網址回 409，欄位錯誤回 422，認證失敗回 401，合作方身分服務暫不可用時回 503。實際 endpoint 命名需與 Worker 既有路由風格核對後定稿。

網址安全界線：只接受 HTTP／HTTPS。預覽抓取要先制定來源白名單或可信代理、DNS／IP 與每次重新導向的私有位址阻擋、逾時、回應大小、內容類型、速率限制及快取；未通過安全 Gate 時仍可只存網址，但不得讓 Worker 無限制抓取任意使用者網址。前端外開連結使用 `noopener noreferrer`，標題與備註當純文字呈現，不插入網站 HTML；遠端圖片載入失敗即隱藏。YouTube／Instagram 等站可能擋爬蟲，失敗是正常 fallback，不阻止網址收錄。

## 5. 里程碑與 Gate

| 階段 | 交付 | 驗收／停止點 |
|---|---|---|
| M0 規則定案 | 回答第 6 節問題，確定資料歸屬、權限、轉換語意及預覽安全來源 | 文件更新成單一路徑；未確認前不寫 Migration／API |
| M1 後端與本機資料 | 共用方案才新增 Migration、CRUD／Tag API、預覽安全邊界與輸入權限檢查；本機 D1 套用 | 空庫 Migration、重複與非法 URL、Tag 次數排序／刪除重算、跨使用者權限、預覽惡意網址／超時／失敗 fallback、既有資料不受影響；Worker test／check |
| M2 收藏頁 UI | 第三分頁、網址表單、Tag 篩選與編輯抽屜、智慧候選、單一意願徽章、縮圖自適應卡片、轉換入口及空／錯誤狀態；經 Project Store 與 API client 取得資料 | eatGoMap Build、相關測試、手機寬度與鍵盤互動、兩人不同身分、圖片載入成功／失敗；附近／所有收藏流程回歸。轉換端點未定案時按鈕不得造成假轉換 |
| M3 Staging 發布 | 先備份並演練還原 Staging D1，再用正式 Tag Workflow 發布 | 使用者明確指示部署後才執行；Migration／D1 相容、Release、Smoke、兩人可見性與既有收藏完整性均通過 |
| M4 轉換流程（依 M0 裁決排程） | 從線索選定既有或新地點，人工確認對應與去重，再接合作方收藏及我們的待吃標記 | 「轉成待吃」與「轉為地點」都需實際驗證資料效果、重試與重複點擊；不能只把線索改名當已轉換 |

Staging 是目前實際使用的資料環境；Migration 不會隨前端版本回退。M3 之前必須保存可還原備份、核對遠端 Schema 與資料量，且不得把 Migration 首次驗證放在遠端。部署失敗時停在正式 Workflow Gate，不用手動改遠端資料補洞。

## 6. M0 裁決紀錄

使用者已確認：兩人共用 Worker＋D1；兩人皆可編輯、移除前確認；第一版完成清單，轉換下一階段；智慧推薦先用標題字詞與現有標籤在本機建議。下列問題保留為規劃時的決策脈絡，已裁決項目以上述結論為準。

1. 網路收集是兩人共用（建議 A），還是只存各自瀏覽器（B）？
2. 共用時，任何一人都能修改意願、標題、備註及移除，還是只有建立者能編輯／移除？建議共同編輯、移除前確認。
3. 第一版是否接受手動標題與備註？建議接受，因為網址預覽未必可取得。
4. 同一網址是否只保留一筆、兩人共用意願？建議是；若各自意願不同，需另設個人標記表，不宜硬塞到單筆欄位。
5. 兩個轉換按鈕都要第一版可用，還是第一版呈現入口、轉換在 M4 啟用？若要可用，請確認「轉成待吃」須先建立／選取合作方收藏並加本人想吃標記；「轉為地點」須先建立／選取合作方收藏，線索原件是否保留？建議兩種轉換都保留原網址與來源記錄。
6. 自動預覽要支援哪些來源（例如一般部落格、YouTube、Instagram）？部分站不允許抓取；建議抓不到時只顯示文字，仍可儲存。
7. 「智慧推薦標籤」先採本機可解釋的標題字詞比對，還是要串遠端 AI？建議先採本機建議、人工點選。

## 7. 風險與回退

- 社群網站可能不提供可用預覽；第一版以原始網址與手動文字確保可用，無縮圖時卡片文字自適應。
- 不同網址可能指向同一篇內容，正規化只能處理明確、安全的差異，不任意移除追蹤參數或跟隨重新導向。
- 共用清單的刪除會影響另一人；權限與確認流程需在 M0 定案。
- D1 Migration 僅向前；若程式需回退，須先核對舊版與新 Schema 相容，資料本身靠備份保護。
- 使用者截圖僅供排版與互動討論，不作實際資料、API、來源圖片或自動擷取能力的證據。

## 合規驗收（企劃階段，2026-12-14）

| 驗收項 | 適用規則、證據與判定 |
|---|---|
| World 規範 | `world/02_WORLD_BOUNDARIES.md` 的 Project 隔離、Container 能力入口與後端事實權威：方案限定 eatGoMap，線索共用時以 Worker API／D1 為事實來源，已收藏 Place 保留合作方 API 權威；**設計審查通過，實作待驗證**。 |
| 工程規範 | `engineering/AI_WORKFLOW.md` 的最小合法變更、Migration 本機測試、Staging 備份與完成前複查：已拆分 Gate 並標出 M0 裁決及 M3 部署停點；**企劃通過，實作待驗證**。 |
| 現況證據 | `map-home/pages/index.vue` 目前只有 `nearby`／`all` 兩個收藏分頁；`SHARED_DATA_EXECUTION_PLAN.md` 記載共用附加資料由 Worker＋D1、Place 由合作方 API 管理；**通過**。 |

每個里程碑結案時在本節補記實際檔案、測試、差異及合規結果。

## 8. 本次實作與預期差異（2026-12-14）

- **現況**：`0010_web_links.sql` 建立網路連結與標籤表；`eatgomap-web-links.js` 提供 GET／POST／PUT／DELETE，兩位已登入使用者共用 CRUD；前端第三分頁包含網址新增、標籤、次數排序篩選、想吃程度篩選與編輯抽屜。資料以 Worker／D1 為事實來源。
- **預期與現況差異**：第 4 節原為設計草案，當中的 `manual_title`、`preview_status`、`linked_place_id` 與 PATCH 端點尚未實作，實際更新使用 PUT。第一版向固定 YouTube oEmbed 端點取得影片預覽，也會嘗試擷取 Pixnet、Blogspot、Medium、WordPress、Instagram、Threads 等明列來源的 `og:image` 與標題；其他來源保存網址並顯示文字卡片。預覽抓取禁止重新導向、限 HTTPS、逾時 3.5 秒與 128 KiB HTML 上限，失敗時不影響收錄。這是避免任意網址成為 Worker 內網請求入口的安全界線。
- **下一階段**：「轉成待吃」與「＋ 轉為地點」保留在卡片上並停用，需另訂合作方 Place 對應與資料流轉規則後啟用。
- **驗證**：本機 D1 migration 成功；Worker 測試 115 通過、`npm run check` 通過、eatGoMap Cloudflare build 通過。本機瀏覽器已確認第三分頁、網址與標籤輸入、兩組篩選及空狀態正常顯示；資料卡片與編輯抽屜仍待有測試資料時驗收。未執行遠端 migration、Commit、Push 或部署。

### 預覽擷取修正（2026-12-14）

- 新增請求由 Worker 同步擷取允許來源的頁面預覽，再將標題與圖片 URL 寫入 D1；POST 回應的 `items` 立即包含已存好的預覽欄位，前端僅顯示 API 回應。D1 不主動連外。
- 修正 Worker 不支援 `redirect: error` 導致所有預覽請求在發出前失敗的問題，改用 `redirect: manual` 並拒絕非成功回應；YouTube 即使 oEmbed 標題失敗，仍能依影片 ID 給出固定縮圖。
- 本機三筆實測：YouTube 與 `niniyeh.com` 的縮圖已由 Worker 寫回 D1 並顯示；後者中文標題也已修正。`smiletaiwan.cw.com.tw` 對程式請求回傳網站驗證頁，無法取得 `og:image`，維持無圖卡片。
- 新增 API 的整合測試確認同一次 POST 回應含擷取後的標題與圖片；網站封鎖、未提供 meta 或縮圖載入失敗時仍保存網址。

## M3 部署紀錄（2026-12-14）

- 備份與還原：見 `_workspace/CURRENT_WORK.md`；完整匯出已在本機 SQLite 還原並套用 0010，舊資料數量不變。
- Commit `7c66f75`、Tag `dep_eatgomap_v0.1.59`、GitHub Actions Run `49260627671` 成功；Release ZIP、manifest、SHA-256 齊備，Cloudflare Version `940ff937-e460-4938-8a65-be50e62781d5`。
- 線上驗證：D1 Migration 0010 與兩張新表存在；health ok，網路收集未登入回 401，收藏頁 200；舊收藏 6、標記 11、投票 2 筆均保留。Staging 網路收集為 0 筆，使用者需在 Staging 重新新增測試。
- 合規驗收：World Project 隔離與後端資料權威**通過**（預覽與共用清單由 eatGoMap Worker／D1 處理）；Engineering Migration 備份、還原演練、Tag Workflow 與 Smoke **通過**；有登入使用者的線上新增及外部來源圖片成功率**待使用者驗證**。

## 四態意願與卡片操作修訂（2026-12-14，本機完成，未部署）

- 使用者以兩張截圖確認：移除清單上方整組標籤與想吃程度篩選列，包括「全部 (n)」與「全部程度」；卡片本身保留標籤展示。
- 右上角意願改為四種：`觀望`、`想吃`、`超想吃`、`一定要吃`。新增連結預設 `觀望`；既有 1～3 程度維持原意，不自動改值。點意願徽章開四選單並直接寫入 Worker／D1；右邊 `⋯` 才開標題、圖片、標籤等編輯抽屜。
- 後端新增 `0011_web_link_watch_intent.sql`，重建想吃程度 CHECK 為 1～4、預設 4，重建期間複製舊項目及標籤；`PUT /api/eatgomap/web-links/intent?id=` 只更新意願。
- 本機驗證：Migration 成功，既有三筆連結仍在；獨立 SQLite 測試確認既有程度與標籤保留、新項目預設 4、外鍵與完整性檢查通過。前端已確認篩選列消失、徽章選單有四項、切換後即時更新、右側 `⋯` 開啟編輯；測試後已還原原項目狀態。Worker 全部測試 118/118、eatGoMap Build、Worker dry-run 與 `git diff --check` 通過。遠端 Staging 仍為 v0.1.59 與 Schema 0010。
- 合規驗收：World 的 Project／資料權威邊界**通過**（只改 eatGoMap Project UI 與專用 Worker／D1）；Engineering Migration 本機還原與資料保留**通過**；遠端備份、Migration 與部署**待使用者要求時驗證**。

## 小卡美化與社群分享連結預覽（2026-12-14，Staging v0.1.60）

- 小卡：移除上方說明文字；新增列改膠囊輸入框；意願徽章改淺底色點四態；無預覽圖時以 map-home 美食 Marker 圖示佔位；標籤與停用的轉換按鈕同列。只改 `WebCollection.vue` 呈現。
- 預覽擷取：IG、FB、Threads（`threads.net`／`threads.com`）的分享短網址（如 `/share/`）會 302 轉到實際貼文；Worker 現在只在這三個平台內跟隨 HTTPS 轉址，最多 3 次，每一站重新檢查網域。其他白名單部落格維持不跟隨轉址。新增 `facebook.com`、`threads.com` 至預覽白名單。
- Worker 預設不帶 User-Agent 時 IG／FB 回「更新你的瀏覽器」頁，改送誠實識別 `Mozilla/5.0 (compatible; eatGoMapPreview/1.0)`；不冒充瀏覽器或他方爬蟲。標題換行壓成單一空格；og:image 等於頁面本身時不保存。
- 已知限制：IG／FB 縮圖為有到期時間的 CDN 網址（約數日），過期後顯示美食圖示，可用編輯抽屜「重新擷取預覽」更新；Cloudflare 線上 IP 是否被平台擋下，以 Staging 實測為準。
- 驗證：Worker 119/119（含轉址白名單、非 HTTPS、跳出平台、轉址過多、部落格不跟隨、Threads 新舊網域與自我 og:image 測試）、`npm run check`、eatGoMap 前端四組 31/31、API 4/4、Cloudflare Build；本機 Worker 實際新增 IG／FB 分享連結皆取得標題與縮圖，測試資料已刪除。
- 部署前備份：`_workspace/_reports/eatgomap-d1-backups/2026-12-14/eatgomap-staging-pre-0011.sql`（SHA-256 `394931b0282dd8051b617a7bc489ca8b53c1a869a9a35bf2337d2bdfb2d939f2`，不納入 Git），本機 SQLite 還原並套用 0011：網路收集 4、標籤 0、收藏 6、標記 11、投票 2 筆不變，integrity／外鍵檢查 ok，新項目預設 4。Time Travel 書籤 `000000b9-00000000-00005141-99b48de06bb990f24ec3b5943c563811`。
- 合規驗收：World Project 隔離與後端資料權威**通過**（只改 eatGoMap 前端呈現與 eatGoMap 專用 Worker／D1，不動共享 Runtime、Container、Router）；Engineering Migration 備份、還原演練與測試 Gate **通過**；線上 Workflow／Smoke 見部署結果。
