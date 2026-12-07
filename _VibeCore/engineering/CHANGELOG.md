## 2026-12-07

- 已發布 eatGoMap Staging `dep_eatgomap_v0.1.30`（Commit `1747faf`）；修正補打卡面板「時間」「打卡者」欄位在手機上的破版，部署與 Smoke Gate 全部通過。
- 已發布 eatGoMap Staging `dep_eatgomap_v0.1.29`（Commit `9397ad1`）；新增 `travel-journal` 旅遊日誌模組（展示資料，供 M3 試用）與 `map-canvas` 地圖能力元件模組，底部導覽改由路由產生，地圖首頁接受 `q`／`return` 路由參數；部署與 Smoke Gate 全部通過。

## 2026-12-06

- 已發布 eatGoMap Staging `dep_eatgomap_v0.1.28`（Commit `28920d2`）；登入使用者選擇器與頁首頭像統一改用透明男女角色 SVG，部署與 Smoke Gate 全部通過。
- 已發布 eatGoMap Staging `dep_eatgomap_v0.1.27`（Commit `5efdaa1`）；Place 位置篩選的 `radius` 從公里值修正為公尺值，UI 的 1／3／5 公里會送出 1000／3000／5000，部署與 Smoke Gate 全部通過。
- 已發布 eatGoMap Staging `dep_eatgomap_v0.1.26`（Commit `046a2da`）；新增或編輯打卡時會隱藏右上打卡入口，部署與 Smoke Gate 全部通過。
- 已發布 eatGoMap Staging `dep_eatgomap_v0.1.24`（Commit `ecff241`）；位置／半徑 Place 查詢、收藏分類點選、搜尋卡打卡跳轉、取消共同評分與透明男女角色評分已上線，部署與 Smoke Gate 全部通過。
- 已發布 eatGoMap Staging `dep_eatgomap_v0.1.23`（Commit `b69825d`）；地圖收藏詳情預設開啟打卡、留言清單內部捲動、精簡打卡按鈕與右上統計已上線，部署與 Smoke Gate 全部通過。
- 已發布 eatGoMap Staging `dep_eatgomap_v0.1.22`（Commit `5c0d432`）；GitHub Actions 建置、Worker／D1 Gate、部署、公開端點與 eatGoMap API persistence smoke 全部通過，Release ZIP／manifest／SHA-256 已發布。
- eatGoMap 串接合作方 Production Check-in CRUD 與 Place 留言 API，移除地點詳情的頁面記憶體假資料與留言遮罩；新增 realtime／backfill 打卡、0.5 評分、作者編輯／刪除，以及清楚的「新增打卡／記錄這次造訪」按鈕。

## 2026-12-02

- `world.iDB.Box` 新增實例級 `url` prop，可用完整跨網域端點執行整包上傳、清單、下載與還原；未傳入時維持 Project `indexedDB.apiBase` 或同源 `/api/idb-backups`。Bearer Token 與 Project 標頭仍由既有平台 HTTP 能力附加。
- `IdbBox` 的外部 `class` 明確轉交最外層 `.idb-box__trigger` 按鈕，Project 可自訂入口外觀；Teleport 後的備份對話框維持平台共用樣式。
- IndexedDB 整包備份允許 localhost、loopback 與 RFC 1918 私有網段端點匿名測試；遠端網域仍要求既有 Session，避免本機便利擴張成公開匿名備份。
- IndexedDB 整包備份升級為可讀 v2 單一 JSON，一般紀錄維持 `project → databases → stores → records` 原始結構，特殊 structured-clone 型別及循環引用才使用局部標記；還原端向後相容既有 `codec: 1`。
- `IdbBox` 新增 `mode="data"` 精簡業務資料上傳，依 Project `indexedDB.dataExports` 宣告抽取 module/category，移除資料庫結構、key／revision 與不合規舊紀錄；預設 `mode="backup"` 完整還原流程不變。
- `IdbBox` 可傳入 Project 外部 Bearer Token；eatGoMap 公開備份會以合作方 `/me` 驗證使用者，Token 不寫入共用平台 Session Store，且公開 Worker 不套用本機匿名例外。

## 2026-11-30

- 新增 `world.iDB.Box` 與整包備份方法，透過 Container Service 取得 Project 範圍資料庫快照、編碼與還原能力。備份狀態由平台 Store 管理。
- 整包還原保留本機恢復日誌，World 啟動在模組讀取前恢復未完成操作。通用 IndexedDB 與 chatCore Repository 加入 Web Locks 協調，結構升級後可重新開啟資料庫。
- 新增 Project 共用的 `/api/idb-backups` 與 SQLite Durable Object，固定 16 MiB 上限，保留既有分類及 chatCore 快照 API。

## 2026-11-23

- 新增企劃書、執行書及里程碑的文末合規驗收，分別記錄 World 憲法與工程規範的條款、證據及判定。

- 修正共用模組可見名單與 World Reset 重新註冊，並清理重置時的 UI 插槽。

- 將 World 與 Engineering 合規複查、偏離修正與重驗、工作紀錄列為正式工程結案門檻，並在 AI 入口與操作導引加上對應連結。

## 2026-11-09

- 新增 `world.iDB.save/get/list/remove/upload` 與對應 Container Service，統一新模組的 IndexedDB 讀寫、刪除及分類備份，平台自動產生寫入版本。
- 新增 `world.services.indexedDbBackup()` 共用能力，以呼叫端明確宣告的分類讀取快照、確認上傳並選擇清除。各 Project 自行提供資料歸屬與上傳 API。

## 2026-11-05

- 將 eatGoMap Staging 部署目標設定為同源 Worker + Static Assets + 專用 D1；以獨立 Migration 路徑和最低 Schema Gate 管理收藏 API。
- D1 永久保存 Places Place ID 及使用者自訂名稱／地址；Places 回傳座標在 30 天期限前由每小時 Cron 與讀取路徑清除，Places 回傳名稱與地址不落地。

## 2026-11-04

- 新增 `eatGoMap` Staging 靜態 Worker 目標 `eatgomap-staging`，可由 `dep_eatgomap_vX.Y.Z` Tag 發布目前的前端原型；不綁定 D1 或合作方 API。

## 2026-10-22

- 新增 chatCore Staging 發布目標，使用獨立 Static Assets Worker 與 Private Chat Lab Signaling Durable Object；不綁定 D1，並維持與既有公開聊天室路由／Durable Object 隔離。

- 整合 Repository AI 導讀：根 `AGENTS.md` 增加任務路由，`platform/` 子系統與 Workspace 主題資料補上索引；縮減 AI 初始化必讀為最小集合，並校正既有 Project 文件例外及 Worker 移植現況描述。
- 將 `GEMINI.md` 收斂為通用入口轉址，並使 `STARTUP_DECLARATION.md` 的啟動確認成為內部 Gate，消除與 `AGENTS.md` 直接執行規則的衝突。
- 將 `dinecore-*` Skills 標示為歷史 PHP/MySQL 範例並補上 Worker/D1 防誤用邊界；各 Skill 與 Workspace 研究／草稿資料夾增設局部索引，根層架構報告移入 `_workspace/_reports/`。
- 將 `_ai-context/_index.md` 與 `_workspace/_index.md` 正名為各自目錄的 `index.md`，並更新入口引用以符合 Index-based Reading Protocol。
- 新增部署請求關鍵字路由：明確區分 Staging 新版本 Tag 發布、既有版本控制台切換與一般 Git 推送；將「我要部署」的必要 Commit／Push／新 Tag 授權範圍及安全停止條件同步到 AI 導引、工程工作流程與 Git 規則。
- 版本控制台預設模式接上受控 GitHub Staging Workflow Dispatch；可從已驗證 Release 部署指定版本或回退 previous，輪詢執行狀態並刷新 current／previous。操作保留 loopback、same-origin、GitHub 身分／角色、完整確認字串與 Audit Gate；瀏覽器不接觸寫入憑證，Production 與 Release 刪除不在本次啟用範圍。
- 更新 Tag／Release 控制台執行里程碑與操作手冊，明確區分本機程式驗證和遠端 Staging 驗收；未 Push／Dispatch 的項目仍列為未完成。

## 2026-10-21

- Staging 發布改為 `dep_<project>_v<version>` Tag 明確觸發；一般 Branch Push 不再部署。Workflow 一次只接受 game-demo、dineCore 或 project-b 單一目標，另保留白名單式手動救援入口。
- 發布流程新增不可變 ZIP、逐檔 manifest、完整 ZIP SHA-256、七天診斷 Artifact 與 GitHub Release 長期保存；同名 Release 已有資產時拒絕覆寫。
- 新增 Tag 解析回歸測試與 `TAG_DEPLOYMENT_MANUAL.md`，記錄非 AI 操作、Project 差異、安全回退及未來版本控制台銜接方式。
- 新增獨立 `game-demo-staging` Static Assets Worker 設定；遊戲專案不綁 D1、不覆蓋既有 dineCore／project-b Staging。Cloudflare 公開部署、首頁、SPA fallback 與入口資產 Smoke Test 通過。
- 將 `moduCore_Game` 的可選遊戲能力整合回主平台：新增 `Game` 類別、遊戲私有 Container、生命週期、p5／FPS 適配器、`game-demo` Project 與遊戲回歸測試。
- `Container` 類別改為可匯出並允許注入 services；既有平台單例仍使用原本 services，未更動預設 Project、既有 Projects 或部署流程。

## 2026-10-15

- 參考 `h5-basic-style` 的 AI 導讀與工作恢復方式，新增根目錄 `AGENTS.md` 作為跨 AI 工具入口
- 建立 `_ai-context/` 操作層，包含 AI 實作引導、架構摘要、工程摘要、導讀、紀錄、Git 與語言規則
- `_ai-context/` 僅負責導讀與工作方式，正式裁決仍由 `_VibeCore/` 負責，避免複製規則後形成雙重真相
- 新增 `AI_WORKFLOW.md`，定義任務開始、證據分類、驗證矩陣、完成條件及資料分流
- 新增 `_workspace/CURRENT_WORK.md` 與 `_workspace/_index.md`，建立最小可恢復的工作狀態
- 更新 `AI_PROJECT_ENTRY.md` 的現況專案清單、最小導讀與 Cloudflare Workers + D1 後端方向
- 未修改 `_VibeCore/world/`，既有 World 裁決層級維持不變

## 2026-03-10

- 將「每完成一個 Phase 或一組 Task，必須執行一次設計哲學偏離檢查」正式納入 `engineering/index.md`
- 偏離檢查明確要求覆蓋：世界邊界、模組責任、命名規則、資料流方向、架構原則
- 若發現偏離，必須先修正偏離，再進入下一階段
- 新增正式規則：`new_engineering/` 中已成熟且常用的工程規範，必須倒入 `engineering/`
- 將下列成熟 convention 倒入 `engineering/CONVENTIONS.md`：Project API Boundary Non-Pollution、Module Data Ownership、Module Registry Boot Pipeline、Layout And Route Resilience、Project Services Hard Boundary、Store And API Boundary
