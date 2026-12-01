# Container Services 文件索引

## 範圍

本目錄保存 Container 對外註冊的共用 Service 能力與相關契約文件。

## 閱讀順序

1. 先讀 `_VibeCore/core/index.md` 與 `_VibeCore/engineering/index.md` 對應能力邊界。
2. 再讀本目錄 [Storage](./storage.md) 或 [IndexedDB 備份](./indexed-db-backup.md) 等能力文件，最後確認實際 service factory、Container 註冊與測試。
3. 只可透過正式公開註冊入口使用能力；不可因文件範例而直接跨層匯入內部實作。

## 權限

此目錄文件描述能力契約，不自行授權變更平台生命週期或建立單一 Project 特例。

整包備份實作為 `projectIndexedDbBackup.js`，structured-clone 型別編碼由 `indexedDbArchive.js` 負責，經 `projectIndexedDbBackup` Container Service 提供。公開用法見 IndexedDB 備份文件。
