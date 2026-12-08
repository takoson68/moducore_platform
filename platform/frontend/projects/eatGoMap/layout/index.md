# eatGoMap Layout 規劃入口

本目錄提供 `eatGoMap` 的 Project 視覺殼層。`LayoutRoot.vue` 僅作為 `RouterView` 容器；`BottomNav.vue` 從已註冊路由的 `meta.nav` 渲染視覺導覽，由各頁面放入自己的手機外框。導覽不載入模組、不解析 Container，也不決定模組啟用。

## 啟動畫面

`vite.config.js` 於 eatGoMap 建置時在 `#app` 外注入 `#eatgomap-splash`（置中 App Icon，樣式內嵌），程式下載期間即可顯示。`LayoutRoot.vue` 掛載後，自頁面開啟起補足最少 0.8 秒再淡出並移除；只在整頁載入時出現，站內換頁不再顯示，且先於成員登入選擇。此行為僅屬視覺殼層，不等待模組、Store 或 API。
