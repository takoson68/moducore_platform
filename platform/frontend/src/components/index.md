# 前端共用元件

本目錄提供各 Project 可使用的前端元件。頁面決定元件位置與所需資料，平台能力仍由 World 提供。

程式公開入口為 `index.js`，外部引用使用具名匯入，例如 `import { iDB_box } from '@/components/index.js'`。同目錄元件的內部引用可使用相對路徑。

- `LoginButton.vue`、`LoginModal.vue` 提供登入入口與對話框。
- `IndexedDbBackupButton.vue` 提供備份入口，可直接顯示按鈕，或把觸發屬性綁到自訂按鈕或連結。分類及上傳方法由 Project 提供。
- `ProjectIndexedDbBox.vue` 由 `world.iDB.Box` 提供，封裝整個 Project 的備份、清單與還原。頁面以 World 取得元件，無須接線。
- [`iDB_box.vue`](./iDB_box.vue) 提供單一備份入口、上傳與下載選項及版本清單。傳入 `state`（`busy`、`backups`、`status`、`error`），以 `upload`、`list`、`restore`、`close` 事件接上 Project 的備份流程。選取版本時，`restore` 會帶出該筆備份。
- `ThemeToggle.vue` 提供主題切換。
- `UiSlot.vue` 顯示已註冊的 UI 插槽。

使用範例見 [World 使用手冊](../world使用手冊.md)。
