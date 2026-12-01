# ModuCore World 規則稽核

日期 2026-11-23（台北）。基準 HEAD `640d7be`，證據來自當前工作樹。此為平台級工程稽核，涵蓋共用執行層與 11 個前端 Project／範本入口，並抽查 Worker、歷史 PHP、Release Console 與 Chat Contract 的責任邊界。

## 已確認的違規與落差

| 編號 | 世界預期 | 實作證據與影響 |
|---|---|---|
| W1 | World Boundaries 6、World Rules 5：可見性裁決必須在註冊前生效 | [boot.js](../../platform/frontend/src/app/boot/boot.js#L26) 把可見模組轉成白名單，再交給 [moduleRuntime.js](../../platform/frontend/projects/moduleRuntime.js#L16)。空陣列被轉成無過濾，模組仍可載入及註冊。以合成模組重現，傳入空陣列仍收到 Store 註冊。所有 11 個 Registry 都接入這套 Runtime。 |
| W2 | World Lifecycle Phase 8、World Rules 10：Reset 卸載業務能力，回到可用的訪客世界 | [world.js](../../platform/frontend/src/world.js#L126) 清除容器模組能力與路由後重新 Boot，但 [moduleRuntime.js](../../platform/frontend/projects/moduleRuntime.js#L13) 的 `installedModules` 留在原 Registry 閉包。再次安裝會跳過已標記模組。隔離測試確認清空註冊表後，以同一 Runtime 重裝得不到 Store 註冊。 |
| W3 | World Boundaries 3、4、7，World Rules 4、6：模組能力經 Container 取得，模組缺席時其他模組可安全運作 | 確認 13 處直接引用其他模組內部檔案，涉及 dineCore 4 處與 project-b 9 處。完整路徑見下方。直接引用繞過被引用模組的可見性與能力註冊。 |
| W4 | Layout World §4–5：Layout 提供視覺外殼，權限由 Module Metadata 與 Router 裁決，Layout 不主動解析 Container | [project-b Layout](../../platform/frontend/projects/project-b/layout/LayoutRoot.vue#L28) 解析員工 Store 並重設其 Session，也自行檢查路由權限。[flowCenter Layout](../../platform/frontend/projects/flowCenter/layout/LayoutRoot.vue#L30) 及 [dineCore Layout](../../platform/frontend/projects/dineCore/layout/LayoutRoot.vue#L268) 都在 Layout 判斷路由存取並決定回退。另見 project-a 與 _proTemp 的 Layout 直接解析 auth Store。 |
| W5 | World Model 的 Platform 責任及 Layout World 的依賴方向：平台載入 Project 的宣告，平台共用能力不承擔特定 Project 的業務語意 | [共用 ChatRoomAdminPanel](../../platform/frontend/src/chat/ChatRoomAdminPanel.vue#L3) 直接匯入 dineCore 專屬員工登入服務，並在第 40 行取得其 Token。[dineCore 頁面](../../platform/frontend/projects/dineCore/modules/chat-admin/pages/ChatRoomAdminPage.vue#L2) 使用此元件，形成平台共用目錄對單一 Project 私有服務的反向依賴。 |
| W6 | World Lifecycle Phase 6：註冊完成後由生命週期執行模組 init | [boot.js](../../platform/frontend/src/app/boot/boot.js#L67) 的 `initModules()` 為空；[moduleRuntime.js](../../platform/frontend/projects/moduleRuntime.js#L71) 只處理 setup 宣告，未調用模組 hook。屬共用生命週期實作缺口，本次未找到現有模組因此故障的實例。 |

W1 另有一個同段流程的缺口。[moduleDiscovery.js](../../platform/frontend/projects/moduleDiscovery.js#L24) 只輸出模組名稱與狀態，但 [visibility.js](../../platform/frontend/src/core/visibility.js#L15) 讀取 `meta.access`，缺少此欄位時直接視為可見。現行 Discovery 資料形狀無法在這一步依模組層權限區分訪客與登入者。路由 Guard 的檢查仍是獨立的一道防線。

### W3 直接跨模組引用明細

路徑相對於 `platform/frontend/projects/`。

| 呼叫端 | 被引用模組 |
|---|---|
| dineCore/modules/checkout/store.js:2 | cart |
| dineCore/modules/counter-map/pages/CounterMapPage.vue:6 | counter |
| dineCore/modules/entry/pages/EntryLandingPage.vue:5 | visitor-stats |
| dineCore/modules/order-tracker/store.js:3 | checkout |
| project-b/modules/dashboard/pages/index.vue:4–6 | task、employee、vote |
| project-b/modules/notification/pages/NotificationPage.vue:4–6 | task、employee、vote |
| project-b/modules/task/api/taskApi.js:4 | employee 的 Mock 資料 |
| project-b/modules/task/services/taskService.js:3 | notification |
| project-b/modules/vote/services/voteService.js:3 | notification |

## 已知歷史問題與待釐清項目

- **歷史 PHP 租戶隔離。** `ISSUE-20261015-001` 已追蹤舊 PHP Session 未按 X-Project 限縮。新 Worker 的 Auth 查詢使用 tenant 條件，兩者須分開評估；此稽核未確認舊端點目前的線上可達性。
- **Mock 模式預設。** [apiMode.js](../../platform/frontend/src/app/api/apiMode.js) 在未設定模式且 host 並非 `moducore.test` 時回退 Mock。dineCore 的 Session API 會使用前端 Mock。現有 Staging workflow 明設 `real`，因此列為其他建置管道的風險，尚無線上錯用 Mock 的證據。
- **chatCore 身分來源。** Worker 呼叫 dineCore 登入、撤銷上游 Session，並建立 chatCore 專屬 Session，內部仍使用 dineCore 身分欄位。是否符合跨 Project 資料隔離，需依正式身份契約與服務邊界確認；暫無前端共用 Store 或共用 Session 的證據。
- **路由權限驗證。** 共用 Guard 在缺少權限旗標時放行，但模組正常註冊入口要求旗標；尚未證實哪條可達的受保護路由透過此分支放行。
- Release Console 入口綁定 loopback；Chat Contract 使用 Project 與房間組成 namespace。遊戲私有 Container 依索引是 Game 實例資源，單獨存在即違反單一 World 的證據不足。歷史 Project 缺少 Markdown 索引依現行 Project Registry 有例外。

## 驗證範圍與修復順序

稽核以 1,320 個 Git 追蹤平台路徑為盤點基礎，其中 844 個程式／設定類路徑為候選集合。全體前端 Project 模組以相對路徑及 @project 別名掃描靜態 import 與字串型動態 import，再核對命中原始碼。W1、W2 另以 Node 隔離載入實際 `moduleRuntime.js`，只替換 World 匯入以提供測試替身。沒有執行 11 個 Build、瀏覽器端到端或遠端部署驗證，也未逐條覆核所有資料庫查詢與動態依賴，因此這份清單不能用來宣告其餘程式全面合規。

建議優先處理 W1、W2，再按 W3 的匯入清單拆除直接依賴，最後整理 Layout、共用聊天室管理與 init 契約。每批修正依 AI_WORKFLOW §5 留下規則、證據與複查結果。本次只登錄問題與證據。

### W3／W4 修復驗收：雙方標示模組能力依賴

- **提供方**在能力註冊處加註解，標示能力名稱、用途及已知使用方。
- **使用方**在取得或掛載能力處加註解，標示能力來源、使用目的、是否為必要依賴，以及能力缺席時的處理方式。
- 兩端使用同一個能力名稱，驗收時確認依賴能雙向查找、能力經 Container 取得，且 Layout 維持視覺殼層責任。能力缺席時須驗證實際行為。
- 更好的依賴宣告與驗證方式留待後續討論。此項先作為 W3／W4 的修復驗收條件。

### W4 修復進度：flowCenter

- `flowCenter/layout/LayoutRoot.vue` 已移除 Auth／Container 查詢及路由存取判斷，保留視覺 Shell 組裝。
- `flowCenterRoutePolicy` 經 Project Router setup hook 註冊守衛，依模組路由 `access`／`identityAccess` metadata 裁決導航；登入、角色或公司狀態變更時重查目前路由，並提供卸載清理。
- 依賴兩端註解已補於 Project Router 設定掛載處、Auth facade 提供處與 Router policy 使用處。FlowTopbar／FlowSidebar 對導覽項目仍做可見性投影；Router guard 才是進入路由的最終防線。
- `VITE_PROJECT=flowCenter npm run build:cloudflare` 通過。瀏覽器角色切換與真實登入流程未驗收。依 Layout World §4–5、World Boundaries 9、World Rules 9 複查，Layout 職責與 Router 權限邊界符合；不涉及 API、Storage 或 Container 能力契約。
- 待續：project-a、`_proTemp` 的 W4 Layout 越界。
