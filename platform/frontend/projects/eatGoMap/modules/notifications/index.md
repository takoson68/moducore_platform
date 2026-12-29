# notifications 通知元件模組

提供站內通知、未讀數、桌面徽章與推播能力，不輸出頁面與路由。規則見[聚會需求](../../docs/MEETUP_REQUIREMENTS.md)，第二階段留言推播沿用本模組。

- `store.js` 註冊 `eatGoMapNotificationStore`。業務模組以 `activate(viewer)` 在會員驗證後啟用，以 `setOpener(category, fn)` 登記開啟方式，以 `setCount('comments', 則數)` 提供留言未讀。換人時呼叫 `reset()`。
- `device.js` 處理推播訂閱與徽章。`public/eatgomap-sw.js` 只處理推播與點擊，不快取頁面。兩者共用 IndexedDB `eatgomap-push`，欄位須一致。
- `components/` 經插槽 `eat-go-map-member-settings` 與 `eat-go-map-notification-list` 顯示。
- 會員 Store 缺席時請求失敗並顯示原因。本模組缺席時，聚會與地圖照常，只是沒有鈴鐺、徽章與推播設定。
