# eatGoMap Layout 規劃入口

本目錄提供 `eatGoMap` 的 Project 視覺殼層。`LayoutRoot.vue` 僅作為 `RouterView` 容器；`BottomNav.vue` 從已註冊路由的 `meta.nav` 渲染視覺導覽，由各頁面放入自己的手機外框。導覽不載入模組、不解析 Container，也不決定模組啟用。
