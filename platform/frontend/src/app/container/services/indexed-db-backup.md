# IndexedDB 讀寫與備份能力

## 整個 Project 一鍵備份

頁面只需透過 World 取得元件，無須傳入 Store 或 API 方法。

```vue
<script setup>
import world from '@/world.js'

const IdbBox = world.iDB.Box
</script>

<template lang="pug">
IdbBox
</template>
```

點「IndexedDB 備份」後選擇上傳或下載。下載會列出本專案的共用版本，附上上傳者。選取後完整下載、確認並覆蓋本機資料。單份上限 16 MiB，使用者需登入。

- 自動收集 `moducore:<tenant_id>:` 開頭的資料庫。舊名稱由 Project 的 `indexedDB.databases` 陣列明確登錄，例如 chatCore 的 `chatCore_private_chat`。
- 快照包含資料庫版本、Object Store、主鍵、索引與紀錄，編碼保留 Date、Blob/File、ArrayBuffer、TypedArray、Map/Set、BigInt 與循環引用。未支援的型別會拒絕備份。
- 還原前請停止資料操作並關閉同一 Origin 的其他分頁。多資料庫各有交易，平台先保存本機恢復快照。失敗時回復原資料，中斷後於下次 World 啟動或備份操作恢復。若恢復仍受阻，保留恢復快照並顯示錯誤。
- 相同結構在同一交易內清空並寫入。結構不同時以版本升級重建，IndexedDB 版本保持遞增。備份中不存在的本機專案資料庫會清空所有 Object Store，留下空資料庫殼。自動編號的歷史計數器可能保持較高值，現存紀錄主鍵保留。
- Web Locks 可用時，平台讀寫與整包備份共用鎖。區網 HTTP 無 Web Locks 時，只保證目前頁面備份操作串行，需人工停止其他分頁和即時寫入。
- 恢復日誌使用獨立的 `moducore-backup-journal:<tenant_id>` 資料庫，排除於上傳快照。

平台固定使用 `/api/idb-backups`。API 依登入身分驗證、依 Project 分開保存。後端保存原始檔案及上傳者，不解析業務紀錄。一般開發透過 Vite 同源代理連接 Worker，特殊來源可於 Project 設定 `indexedDB.apiBase`。本機與 Staging Worker 設定已加入 `IDB_BACKUPS` SQLite Durable Object binding；需啟動新 Worker 程式才可使用。遠端尚未部署。

原本 chatCore 單一聊天快照仍可透過舊的 `chatCoreBackup` Store 與 `/api/backups` 讀取。整包備份採新的格式與清單。

直接呼叫能力可使用 `world.iDB.captureAll()`、`uploadAll()`、`listBackups()`、`downloadBackup(id)`、`restoreAll(snapshot)` 與 `recoverBackup()`。元件已處理確認、狀態與錯誤提示。即時聊天室可選擇傳入 `restore-disabled` 與說明，阻止連線中還原。

指定模組或分類的部分備份列為後續討論，現有分類上傳入口見下節。

## 新模組的統一入口

使用 `world.iDB` 即可操作目前 Project 的 IndexedDB。租戶取自 Project 設定，呼叫端提供模組、分類、紀錄 ID 與資料。實際讀寫仍由 Container Service 執行。

```js
const entry = { module: 'notes', category: 'history', id: '42' }

await world.iDB.save({ ...entry, data: { text: '會議筆記' } })
const note = await world.iDB.get(entry)
const entries = await world.iDB.list({ module: 'notes', category: 'history' })
await world.iDB.remove(entry)

// 將此函式綁到按鈕或連結。
const backupNotes = () => world.iDB.upload({
  module: 'notes',
  categories: [{ id: 'history', label: '筆記歷史', allowCleanup: true }],
  upload: saveBackupThroughProjectApi
})
```

每個模組使用獨立資料庫 `moducore:<tenantId>:<module>`，紀錄鍵為 `<category>:<id>`。直接呼叫 `remove` 會刪除指定紀錄。備份視窗的清除選項需由分類開啟，且會比對平台自動產生的寫入版本。既有資料可用下面的分類轉接方式接入。

## 既有資料的備份入口

從 `world.services.indexedDbBackup()` 取得能力。頁面可將 `requestUpload` 綁到按鈕或連結。單一分類可用專屬按鈕，多個分類則可在同一確認視窗選擇。每次上傳一個分類。

## 資料所有權與分類

- 每個分類宣告唯一 `id`、模組識別 `owner`、顯示名稱 `label` 與 `capture`。由目前 Project 主動提供可備份的分類。
- 新寫入的可備份資料以模組識別作為最外層邏輯名稱。共用 Object Store 使用 `<module>:<category>:<id>`，例如 `notes:history:42`。模組獨佔的 Object Store 使用 `<module>:<category>`，例如 `notes:history`。資料庫本身仍須隔離 Project／租戶；既有鍵與 Store 名稱沿用，若需納入備份，先由擁有者明確映射。
- 若模組獨佔 Object Store，使用 `readStores({ database, stores })`。傳入的 Store 均須屬於同一分類。
- 若多個模組共用 Object Store，資料擁有者應在寫入時用模組命名空間或資料欄位標記歸屬。由資料擁有者的 `capture` 使用已核對的條件選取資料。缺少歸屬資訊的舊資料需要先核對來源。
- 系統資料應明確挑選可備份欄位。憑證與 Session 不應放入備份分類。

## 上傳與清除

`upload` 是 Project 自己的授權 API 方法，收到版本、分類 ID、模組識別與快照。伺服器須驗證租戶、使用者及備份分類，完成持久化後才回傳 `{ success: true }`。傳輸格式由 Project 定義。若使用 JSON，Project 必須處理 IndexedDB 可能含有的日期、二進位資料與其他 JSON 無法原樣表示的值。

分類提供 `clearUploaded(snapshot)` 時，視窗才顯示清除選項，預設不勾選。擁有者可以用 `clearUnchangedStores(snapshot, revisionField)` 清除快照裡版本相同的紀錄。使用此方法時，每筆資料每次寫入都必須產生新的非空白字串版本，同一主鍵即使刪除後重建也須使用新版本。共用 Store 的清除方法同樣須在一筆讀寫交易內確認歸屬及版本。仍在使用的資料需由擁有者排除，或在清除後同步執行中的 Store。

```js
const backup = world.services.indexedDbBackup()

async function uploadComponentBackup() {
  return backup.requestUpload({
    categories: [{
      id: 'component-history',
      owner: 'example-component',
      label: '元件歷史',
      capture: () => backup.readStores({
        database: 'project-example',
        stores: ['example-component:history']
      }),
      clearUploaded: snapshot => backup.clearUnchangedStores(snapshot, 'revision')
    }],
    upload: saveBackupThroughProjectApi
  })
}
```

取消回傳 `cancelled`。同時已有操作時回傳 `busy`。上傳完成回傳 `uploaded` 或 `uploaded-and-cleaned`。若遠端已儲存但本機清除失敗，回傳 `uploaded-cleanup-failed`，頁面應分開呈現結果。快照或上傳失敗會拋出錯誤。
