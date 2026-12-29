# Cloudflare Worker Backend Index

## 範圍

`platform/worker/` 是 Cloudflare Workers JavaScript + D1/SQLite 的目標後端實作區，包含 API、Migration、測試、Smoke、封裝與部署設定。此處有程式不代表整個舊 PHP API 已完成移植。

## 任務閱讀路由

1. API／Auth／Session：從 `src/index.js`、`src/auth.js`、`src/credentials.js` 與 `test/` 對應契約進入；語意邊界另讀 `_VibeCore/api/index.md`。
2. Project 資料／Migration：先讀 `migrations/` 中目標 Project 相關 SQL、`wrangler.<project>-<environment>.json` 及 Migration 測試；不得直接對遠端套用。
3. Smoke／佈建：按需讀 `scripts/` 及 `_VibeCore/engineering/` 對應 Identity/Access、部署 Contract。
4. Release／Tag／版本狀態：先讀 `_VibeCore/engineering/index.md`，再讀 `TAG_DEPLOYMENT_MANUAL.md`、Release Contract 與其測試。
5. 可執行命令以 [`package.json`](./package.json) 為準；修改後執行對應測試與 `npm run check`（若其受影響）。

## 安全邊界

- D1 Schema 不隨 Worker 回退；Migration 與資料回復是不同操作。
- 不把 Secrets 寫入文件、命令輸出、Snapshot 或 Git。
- Production 資源不在目前興趣專案 Staging 發布授權內；任何 Production／資料操作必須重新確認範圍與權限。
- 任何部署需由根 `AGENTS.md` 的部署路由與正式 Engineering 流程進入，不直接以 `wrangler deploy` 繞過 Gate。

## eatGoMap 合作方身分與地點查詢

`src/eatgomap-partner.js` 以使用者自己的合作方 Bearer token 呼叫合作方 `GET /me`（`authenticateEatGoMapPartner`，回傳 `{ username, id }`）與 `GET /places/{id}`（`fetchPartnerPlace`）。身分結果以 token 的 SHA-256 雜湊為 key，在同一 Worker 實例快取 5 分鐘，不保存 token 原文；寫入共用資料前以 `requireEatGoMapUser` 確認取得合作方 user id。Miniflare 測試（`test/auth.test.js`、`test/eatgomap-favorites.test.js`）以明確清單載入 `src/` 模組，新增檔案時須同步加入。

## eatGoMap 聚會與通行碼

`src/eatgomap-meetups.js` 處理聚會讀寫與同批站內通知，`eatgomap-meetup-time.js` 處理時區與歸檔時間，`eatgomap-member-access.js` 以 `requireVerifiedMember` 確認成員及共用通行碼。通行碼存於 Secret `EATGOMAP_PASSCODE`，本機放 `platform/frontend/projects/eatGoMap/.env`（不進 Git，範例見同資料夾 `.env.example`），`npm run dev:eatgomap` 會讀取，`npm run secret:eatgomap:staging` 會上傳到 Staging。`eatgomap-notifications.js` 與 `eatgomap-web-push.js` 處理站內通知、推播、重試與行前提醒，由聚會異動及 Staging 每分鐘排程觸發。`eatgomap-calendar.js` 產生 .ics 與個人訂閱。推播金鑰以 `scripts/generate-eatgomap-vapid.mjs` 產生後直接寫入 Secret。契約見[聚會需求文件](../frontend/projects/eatGoMap/docs/MEETUP_REQUIREMENTS.md)，測試為 `test/eatgomap-meetups.test.js` 與 `test/eatgomap-meetup-time.test.js`。

## 平台 IndexedDB 整包備份

`src/indexeddb-backups.js` 提供 `ProjectIndexedDbBackups` SQLite Durable Object 與共用 handler。`/api/idb-backups` 由一般 Worker 或 chatCore Worker 驗證登入後呼叫，以 Project 隔離、專案內共用。每份上限 16 MiB，分塊持久化完成後才公開清單 metadata。舊 chatCore `/api/backups` 維持既有契約。
