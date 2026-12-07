export const routes = [{
  path: '/journal',
  name: 'eat-go-map-journal',
  component: () => import('./pages/index.vue'),
  meta: {
    title: '旅遊日誌',
    access: { public: true, auth: true },
    nav: [{ area: 'bottom', label: '日誌', icon: 'journal', order: 3 }]
  }
}]
