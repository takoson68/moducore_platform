# map-canvas 元件模組入口

本模組是 eatGoMap 的 Component Module（World 01）：不輸出頁面與路由，只經 Container 註冊 `eatGoMapMapCanvasStore`，提供各業務模組共用的 Google 地圖能力。它不附屬於任何業務模組，也不讀取收藏、打卡或日誌資料。

## 對外能力

- `load()`：載入 Google Maps SDK（API Key、`mapId`、語言與地區設定、單一載入 Promise 都集中在此），回傳 `{ maps, mapId, Map, Polyline, AdvancedMarkerElement, LatLngBounds }`。需要 `places` 等其他程式庫時，使用端以 `maps.importLibrary` 自行載入。未設定 Key 時丟出 `code: 'missing-key'` 的錯誤。
- `drawFootprint(element, options)`：在指定元素建立足跡地圖，回傳 `{ update({ points, focusId, refit, fit }), destroy() }`；`points` 為依連線順序排列的 `{ id, number, latitude, longitude, title?, subtitle?, badge?, badgeColor? }`；`badge` 為標記上方的短標示（如「起」「終」），文字與顏色由使用端決定；有 `title` 時，點選標記會顯示資訊框（編號、名稱、副標），點地圖空白處關閉。資訊框內容以 `textContent` 建立，不插入 HTML。`fit` 預設 `'core'`：先框住打卡集中區，離群點仍畫在地圖上，`update` 回傳 `{ outsideCount }` 供使用端提示；`'all'` 框住全部點。`options.onSelect(id)` 可選：點選標記時回報該點 id，點地圖空白處回報 `null`，供使用端同步自己的清單；地圖不知道使用端的清單結構。

## 使用規則

- 使用端必須先以 `world.hasStore('eatGoMapMapCanvasStore')` 確認能力存在，再以 `world.store(...)` 取得；不得 import 本模組內部檔案（INV-03）。
- 能力缺席、未設定 Key 或載入失敗時，使用端須有退回畫面（INV-04）：`map-home` 顯示地圖未啟用／未設定提示，`travel-journal` 退回 SVG 示意圖。
- state 只保存 `status`（`idle`／`loading`／`ready`／`unavailable`／`error`）與訊息；地圖物件不放入 state。

閱讀順序：`index.md` → `index.js` → `store.js` → `googleMaps.js`（SDK 載入）→ `footprint.js`（足跡繪製）→ `viewport.js`（初始視野的核心區判斷，純函式）。
