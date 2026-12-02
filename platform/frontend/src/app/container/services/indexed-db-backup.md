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

備份 API 位於其他網域時，直接把完整端點傳給元件。此 `url` 同時用於上傳、清單、下載與還原：

```vue
<script setup>
import world from '@/world.js'

const IdbBox = world.iDB.Box
</script>

<template lang="pug">
IdbBox(url="https://chatcore-backup.example.com/api/idb-backups")
</template>
```

未提供 `url` 時使用同源 `/api/idb-backups`；若 Project 已設定 `indexedDB.apiBase`，則使用該基址加上 `/api/idb-backups`。跨網域端點必須允許目前頁面的 Origin、`Authorization`、`Content-Type` 與 `X-Project`，並處理 CORS 預檢。Bearer Token 與 Project 標頭仍由平台 HTTP 能力附加。

最外層的「IndexedDB 備份」按鈕可直接用 `class` 融入 Project 樣式；class 只套用在觸發按鈕，不改變 Teleport 對話框：

```pug
IdbBox(
  class="chat-backup-button"
  url="https://chatcore-backup.example.com/api/idb-backups"
)
```

```sass
.chat-backup-button
  border: 1px solid currentColor
  border-radius: 999px
  background: transparent
```

不傳自訂 class 時，按鈕仍保有穩定的 `.idb-box__trigger` class，供各 Project 的全域 Sass 覆寫。點開後的 `.idb-box` 對話框維持平台共用預設樣式。

只需整理後的業務資料時使用 `mode="data"`。Project 以 `indexedDB.dataExports` 宣告 module、category、必要欄位與可選 mapping；平台會移除資料庫結構及 key／revision 包裝，並由 Project mapping 決定固定欄位、舊名稱 fallback、預設值及輸出是否直接使用根層陣列。此模式只提供上傳，不提供完整資料庫還原：

```pug
IdbBox(
  mode="data"
  url="https://example.com/api/idb-backups"
)
```

`mode="backup"`（預設）維持完整可還原備份。

點「IndexedDB 備份」後選擇上傳或下載。下載會列出本專案的共用版本，附上上傳者。選取後完整下載、確認並覆蓋本機資料。單份上限 16 MiB。公開網域需要登入；元件可用 `authorization-token` 傳入 Project 已取得的外部 Bearer Token，後端仍必須依該 Project 的正式身分來源驗證。`localhost`、loopback 與 RFC 1918 私有網段端點可在本機測試時匿名使用，後端上傳者記為 `local-anonymous`。

- 自動收集 `moducore:<tenant_id>:` 開頭的資料庫。舊名稱由 Project 的 `indexedDB.databases` 陣列明確登錄，例如 chatCore 的 `chatCore_private_chat`。
- 快照 v2 是可直接閱讀的單一 JSON，依 `project → databases → stores → records` 排列；一般資料保留原本物件結構，只有 Date、Blob/File、ArrayBuffer、TypedArray、Map/Set、BigInt 與循環／共享引用使用局部 `$moducore` 型別標記。還原端仍相容舊 `codec: 1` 備份，未支援的型別會拒絕備份。
- 還原前請停止資料操作並關閉同一 Origin 的其他分頁。多資料庫各有交易，平台先保存本機恢復快照。失敗時回復原資料，中斷後於下次 World 啟動或備份操作恢復。若恢復仍受阻，保留恢復快照並顯示錯誤。
- 相同結構在同一交易內清空並寫入。結構不同時以版本升級重建，IndexedDB 版本保持遞增。備份中不存在的本機專案資料庫會清空所有 Object Store，留下空資料庫殼。自動編號的歷史計數器可能保持較高值，現存紀錄主鍵保留。
- Web Locks 可用時，平台讀寫與整包備份共用鎖。區網 HTTP 無 Web Locks 時，只保證目前頁面備份操作串行，需人工停止其他分頁和即時寫入。
- 恢復日誌使用獨立的 `moducore-backup-journal:<tenant_id>` 資料庫，排除於上傳快照。

平台預設使用 `/api/idb-backups`，也可由 `IdbBox` 的 `url` 傳入完整跨網域端點。API 依登入身分驗證、依 Project 分開保存。後端保存原始檔案及上傳者，不解析業務紀錄。一般開發可透過 Vite 同源代理連接 Worker；Project 預設基址可由 `indexedDB.apiBase` 設定，單一元件的 `url` 優先。已設定 `IDB_BACKUPS` SQLite Durable Object binding 的 Worker 才可使用。遠端是否可用仍以實際部署為準。

原本 chatCore 單一聊天快照仍可透過舊的 `chatCoreBackup` Store 與 `/api/backups` 讀取。整包備份採新的格式與清單。

直接呼叫能力可使用 `world.iDB.captureData()`、`uploadData(snapshot, url, authorizationToken)`、`captureAll()`、`uploadAll(snapshot, url, authorizationToken)`、`listBackups(url, authorizationToken)`、`downloadBackup(id, url, authorizationToken)`、`restoreAll(snapshot)` 與 `recoverBackup()`；`url` 與外部 token 省略時沿用平台預設端點及 Session。元件已處理確認、狀態與錯誤提示。即時聊天室可選擇傳入 `restore-disabled` 與說明，阻止連線中還原。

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
