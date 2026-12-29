# meetups 聚會模組

Tako 與 Julie 的聚會清單、詳情、意願回覆、編輯、取消、選地點、地圖標記與行事曆。規則與 API 契約以[聚會需求](../../docs/MEETUP_REQUIREMENTS.md)為準。

## 責任

- `store.js` 註冊 `eatGoMapMeetupStore`，只保存 Worker 回應的投影。換人時清空，並丟棄前一位會員的回應。
- `calendarLink.js` 辨別 iPhone 與 iPad。這些裝置的「加入行事曆」改為訂閱，已訂閱時不重設網址，其他裝置仍下載 .ics。
- `seenStore.js` 記住這台裝置點開過的聚會，看過後收起地圖下方卡片，改期後再顯示一次。
- `api/meetupsApi.js` 經會員 Store 的 `requestWorker` 呼叫 API，不接觸登入憑證。
- `meetupTime.js` 與 `meetupDraft.js` 為純函式，處理時區顯示、草稿比較與衝突合併。儲存時刻以 Worker 計算為準。
- `meetupPlace.js` 處理地點快照、同地點分組、導航連結與時區建議，`meetupMarker.js` 產生標記內容。
- `components/MeetupOverlay.vue` 掛在 `eat-go-map-overlay` 插槽，無獨立路由。收藏卡「約在這裡」與行事曆設定各用一個插槽。網址 `/?meetup=編號` 會在登入後開啟該場。

## 依賴

| 能力 | 用途 | 缺席時 |
|---|---|---|
| `eatGoMapMemberStore` | 會員身分與 Worker 請求 | 不顯示聚會入口 |
| `eatGoMapMapHostStore` | 面板互斥、標記、選點、全部收藏與重新登入 | 不顯示聚會入口 |
| `eatGoMapNotificationStore` | 鈴鐺、已讀與開啟通知 | 不顯示鈴鐺 |

本模組缺席時，地圖只是少了聚會入口，其他功能照常。選頭像登入即可使用，權限由 Worker 判定。

測試：`node --test scripts/test-eatgomap-meetups.mjs`（於 `platform/frontend`）。
