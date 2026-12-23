# ranking 排行模組

## 範圍

底部導覽「排行」頁（`/ranking`）。「評分榜」依共同收藏的平均評分或距離排序，可依美食／景點與行政區篩選，評分以給分最高者頭像顆數呈現。「票選榜」為記名、即時、長期存在的投票：只能從打過卡的店加入排行，每人總票數與單店上限由 Worker 設定表決定（初始 20／5），零票的店才可移出；規格見 [`SHARED_DATA_EXECUTION_PLAN.md`](../../docs/SHARED_DATA_EXECUTION_PLAN.md) M5。

## 閱讀順序

1. `index.js`、`routes.js`：模組宣告與路由（`meta.nav` 排序 3）。
2. `pages/index.vue`：頁面與資料讀取。
3. `regionRanking.js`：評分榜排序、行政區解析、評分頭像顆數等純計算；`voteRanking.js`：票選榜排序（同票比投票人數，仍同則並列）與已用票數；`placeGeometry.js` 為本模組自有的座標與距離計算。

## 邊界

- 不引用其他模組的內部程式。收藏與登入資料經 Container 取得：先以 `world.hasStore` 確認 `eatGoMapFavoriteStore`、`eatGoMapMemberStore` 存在，缺席時顯示無法使用，不讓頁面錯誤。
- 收藏清單使用 Store 的完整清單 `allItems`；後端尚未回應時先顯示 `cachedItems` 快照並標示。評分頭像透過 `eatGoMapFavoriteStore.listAllCheckIns()` 讀取全部打卡，失敗時退回星號。
- 票選資料經 Container 的 `eatGoMapPlaceExtrasStore` 讀寫（`setRanked`、`setVotes`），缺席時顯示票選無法使用；加入排行、票數上限與移出規則一律由 Worker 裁決，前端只做按鈕停用等輔助。
- 主題篩選套用到評分榜與票選榜，只列出實際有店使用的主題；主題資料經 Container 的 `eatGoMapPlaceExtrasStore` 取得。
- 位置只在進入頁面時以低精度定位取得一次，用於距離排序；未授權時停用依距離排序。
- 點選店家以 `/?place=<後端 Place id>` 回到地圖，由 `map-home` 開啟該收藏卡片。
- 評分使用專案共用 RatingAvatar，依原有同分輪替與半顆規則顯示。標記圖示沿用本模組資產。
