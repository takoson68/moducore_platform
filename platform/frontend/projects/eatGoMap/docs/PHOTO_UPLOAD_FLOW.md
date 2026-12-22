# eatGoMap 地點主圖與打卡照片

2026-12-22 更新，接續 2026-12-18 討論。來源為 Julie 提供的 R2 CORS 截圖、圖片規格與合作方 API 第十三節（13.1–13.4）。

**現況**　地點主圖與打卡照片第一版已於 Staging v0.1.80 通過使用者實機驗收。打卡表單會在跨分頁登入身分變更時關閉，避免換人後沿用舊打卡重試。

## 1. 私有 R2 與 CORS

| 設定 | Julie 提供的值 | 用途 |
|---|---|---|
| AllowedOrigins | `https://eatgomap-staging.takoson68.workers.dev`、`http://localhost:5180` | Staging 與本機前端 |
| AllowedMethods | `PUT`、`GET`、`HEAD` | 直傳、簽名讀取、必要時查詢物件中繼資料 |
| AllowedHeaders | `Content-Type` | 依簽名指定圖片格式 |
| ExposeHeaders | `ETag` | 前端可讀取上傳回應，完成請求未要求回傳此值 |
| MaxAgeSeconds | `3600` | 瀏覽器可快取預檢結果一小時，與簽名網址效期分開計算 |

Laravel 決定 object key、上傳者與目標關聯。前端不得保存或依賴 object key。合作方登入權杖只送到 Laravel，R2 存取金鑰留在後端。CORS 開放 HEAD 不代表 PUT 或 GET 的簽名可直接用於 HEAD。

## 2. 共用產圖與上傳契約

| 版本 | 最長邊上限 | 檔案大小上限 |
|---|---|---|
| 顯示圖 `display` | 1600 px | 2 MB |
| 縮圖 `thumbnail` | 480 px | 300 KB |

每張照片都要產生兩個版本。前端先校正方向，再等比例縮放，兩份輸出維持相同長寬比並移除 EXIF／GPS 中繼資料。同一張照片的兩份檔案都用 JPEG 或都用 WebP。

只接受 `image/webp`、`image/jpeg`。前端只上傳兩份處理後的檔案，資料庫不保存手機原圖或圖片二進位內容。以下為單張照片的申請資料，填入實際輸出值。

```json
{
  "mime_type": "image/webp",
  "display": {"file_size": 482315, "width": 1600, "height": 1200},
  "thumbnail": {"file_size": 58420, "width": 480, "height": 360}
}
```

1. 向對應的 Laravel 端點申請上傳。每張照片的兩份檔案各用一個有效 **10 分鐘** 的 signed PUT URL。
2. 依各自的 `url` 直傳檔案至 R2，原樣使用該份的 `headers`。只有兩份 PUT 都成功的照片才可提交完成請求。
3. Laravel 向 R2 確認兩個物件存在、Content-Type 與實際檔案大小。前端收到後端建立成功的回應後才顯示為已儲存。

## 3. Place 主圖

兩位使用者都能管理共同地點的一張主圖。以下皆為合作方 API 相對路徑。

| 方法與路徑 | 請求與結果 |
|---|---|
| `POST /places/{place}/cover-photo/upload-request` | 直接送出第 2 節的單張資料。回傳 `upload_id`、兩版各自的 `url` 與 `headers`，以及 `expires_at`。 |
| `PUT /places/{place}/cover-photo` | 提交 `{"upload_id":"019b..."}`。驗證通過後才建立 `place_photos` 並設定 `places.cover_photo_id`。 |
| `DELETE /places/{place}/cover-photo` | 移除主圖，`cover_photo` 回到 `null`。 |

更換時保留舊主圖，直到新圖切換成功才由後端刪除舊紀錄及兩個舊物件。Places 列表與單筆回應都新增可為 `null` 的 `cover_photo`。小卡只提供短效 `thumbnail_url`、寬、高與 `url_expires_at`，效期依回應判斷。

## 4. Check-in 照片

每次打卡最多 **3 張**。只有打卡本人可申請、建立與刪除，雙方均可查看未軟刪除的打卡照片。

新增時先沿用文字版 `POST /check-ins`，取得 `check_in.id` 後才申請照片。**照片失敗不回滾打卡，重試照片不得重送建立打卡。**

| 方法與路徑 | 用途 |
|---|---|
| `POST /check-ins/{checkIn}/photo-upload-requests` | 以 `photos` 陣列批次申請，每項使用第 2 節格式。 |
| `POST /check-ins/{checkIn}/photos` | 只提交成功的照片，依原選取順序給予連續的 `sort_order`。 |
| `GET /check-ins/{checkIn}/photos` | 列表及單筆只帶 `photo_count`，不含網址。依 P5 最新需求，有照片的打卡進入可視範圍即取得有效 **5 分鐘** 的顯示圖與縮圖網址。 |
| `DELETE /check-ins/{checkIn}/photos/{photo}` | 刪除指定照片。 |

單張申請也要包在陣列中。

```json
{"photos":[{"mime_type":"image/webp","display":{"file_size":482315,"width":1600,"height":1200},"thumbnail":{"file_size":58420,"width":480,"height":360}}]}
```

例如新打卡選了三張，第二張只有縮圖上傳成功，完成請求只送第一、第三張，序號不留空缺。

```json
{"uploads":[{"upload_id":"019b...","sort_order":1},{"upload_id":"019c...","sort_order":2}]}
```

## 5. 刪除與後端清理

- Place 或 Check-in 軟刪除時，保留照片資料與 R2 物件，一般 API 停止提供讀取。
- 明確移除主圖、更換成功或刪除打卡照片時，後端刪除對應照片紀錄及兩個版本的物件。
- 未完成的上傳由 `photo-uploads:cleanup` 在簽名網址**過期後 24 小時**清理。R2 刪除暫時失敗時，後端將上傳紀錄標記為 `cleanup_pending`，由清理命令重試。

## 6. 後續維護可與 Julie 核對的契約細節

1. 提供申請、完成、讀取、刪除的完整回應與錯誤範例。批次申請如何對應原照片？部分拒絕時如何識別成功項目？
2. 主圖放大如何取得顯示圖？縮圖過期時要重新查詢哪支 API？若需 HEAD，如何取得對應簽名？
3. 單一版本失敗或網址逾期時，能否沿用原識別碼補傳或重簽？完成通知逾時後如何查詢結果或安全重送，避免重複建立？
4. 已有照片時追加、刪除後補位或部分失敗再重試，排序起點與剩餘名額如何計算？
5. `file_size` 的單位、兩種容量上限的確切位元組數，以及等比例取整的容許誤差為何？

## 7. 實作計畫與驗證紀錄

[照片上傳執行書](./PHOTO_UPLOAD_EXECUTION_PLAN.md)統一維護 P0 範圍審閱與 P1～P6 的進入條件、測試案例及結案紀錄。第 6 節仍由本文件追蹤契約問題。

## 合規驗收

| 驗收項 | 依據與證據 | 判定 |
|---|---|---|
| World 規範 | World v2.1 的 Project 隔離及 API 事實來源邊界。第 1–5 節將權限、關聯與完成確認留給合作方，未變更共享 Runtime。 | 文件審查通過 |
| 工程規範 | AI_WORKFLOW 純文件檢查，核對專案索引、工作紀錄連結與契約範例。 | 文件審查通過 |
| 功能驗收 | 使用者確認 Staging v0.1.80 實機測試正常，詳見執行書 P6 最終驗收。 | 第一版結案 |
