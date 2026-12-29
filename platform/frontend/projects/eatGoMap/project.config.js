import { mapEatGoMapPlaceForExport } from './projectDataExport.js'

export default {
  name: 'eatGoMap',
  title: '食旅共享地圖與日誌',
  tenant_id: 'eatGoMap',
  indexedDB: {
    dataExports: [{
      module: 'map-home',
      category: 'places',
      as: 'places',
      requiredFields: ['id', 'google_place_id', 'category'],
      map: mapEatGoMapPlaceForExport,
      outputRoot: true
    }]
  },
  modules: ['map-canvas', 'map-home', 'meetups', 'notifications', 'ranking', 'travel-journal'],
  description: '供兩位專案成員共同收藏地點、建立打卡紀錄，並將足跡整理為美食與旅遊日誌的私人前端 Project。',
  scenario: '以手機為主要使用情境，從地圖探索或搜尋地點，保存共同收藏、個人打卡、評分、評論與照片，再將打卡紀錄組合成旅程足跡與日誌。',
  skills: [],
  capabilities: [
    'map-canvas',
    'map-home',
    'meetups',
    'notifications',
    'ranking',
    'travel-journal',
    'google-maps-javascript-api',
    'partner-auth',
    'shared-place-collection',
    'shared-check-ins',
    'place-comments'
  ],
  constraints: [
    '首頁使用 Google Maps JavaScript API 顯示大阪難波底圖與合成地點標記；本機 Key 由 .env.local 提供，Staging Key 由 GitHub Environment Secret 注入；最終網域確定後再設定 API 與來源限制。',
    '首頁地圖載入時請求一次瀏覽器 Geolocation，使用者可按定位按鈕重試；不持續追蹤、不分享位置。共同收藏以合作方 Place API 為事實來源；瀏覽器以後端 Place id 保存紀錄，Google Places 資料只補入 google_details，不覆蓋後端欄位。照片服務尚未串接。',
    '前端預計部署於 ModuCore 的前端環境，後端由合作開發者以獨立伺服器提供 API。',
    '前端不得直接存取後端資料庫，所有後端事實一律透過 API 交換。',
    '第一階段優先規劃地圖、地點收藏與打卡；旅遊日誌於後續階段實作。'
  ],
  assumptions: [
    '初期僅供兩位已知成員私人使用，正式身分驗證與多人權限可延後設計。',
    'Google Maps JavaScript API 已選作首頁底圖與地點搜尋；照片儲存服務及尚未開放的後端功能仍待定案。',
    '地圖底圖與地點搜尋使用 Google Maps Platform；合作方 Place API 回傳的 id、google_place_id、category、custom_*、created_by 等欄位構成收藏主紀錄，本機只補存 Google 顯示資料與快取狀態。'
  ]
}
