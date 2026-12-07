export const routes = [
  {
    path: '/',
    name: 'eat-go-map-home',
    component: () => import('./pages/index.vue'),
    meta: {
      title: '食旅地圖',
      access: { public: true, auth: true },
      nav: [{ area: 'bottom', label: '地圖', icon: 'map', order: 1 }]
    }
  },
  {
    path: '/favorites',
    name: 'eat-go-map-favorites',
    component: () => import('./pages/index.vue'),
    meta: {
      title: '我的最愛',
      access: { public: true, auth: true },
      nav: [{ area: 'bottom', label: '收藏', icon: 'bookmark', showCount: true, order: 2 }]
    }
  }
]
