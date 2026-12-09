# ranking 排行模組

## 範圍

底部導覽「排行」頁（`/ranking`）。目前提供「評分榜」：依共同收藏的平均評分或距離排序，可依美食／景點與行政區篩選，評分以給分最高者頭像顆數呈現。「票選榜」為預留分頁，待 [`SHARED_DATA_EXECUTION_PLAN.md`](../../docs/SHARED_DATA_EXECUTION_PLAN.md) M5 實作。

## 閱讀順序

1. `index.js`、`routes.js`：模組宣告與路由（`meta.nav` 排序 3）。
2. `pages/index.vue`：頁面與資料讀取。
3. `regionRanking.js`：排序、行政區解析、評分頭像顆數等純計算；`placeGeometry.js` 為本模組自有的座標與距離計算。

## 邊界

- 不引用其他模組的內部程式。收藏與登入資料經 Container 取得：先以 `world.hasStore` 確認 `eatGoMapFavoriteStore`、`eatGoMapMemberStore` 存在，缺席時顯示無法使用，不讓頁面錯誤。
- 收藏清單使用 Store 的完整清單 `allItems`；後端尚未回應時先顯示 `cachedItems` 快照並標示。評分頭像透過 `eatGoMapFavoriteStore.listAllCheckIns()` 讀取全部打卡，失敗時退回星號。
- 位置只在進入頁面時以低精度定位取得一次，用於距離排序；未授權時停用依距離排序。
- 點選店家以 `/?place=<後端 Place id>` 回到地圖，由 `map-home` 開啟該收藏卡片。
- 頭像與標記圖示複製自 `map-home/assets`，以維持模組互不依賴。
