export const routes = [{
  path: '/ranking',
  name: 'eat-go-map-ranking',
  component: () => import('./pages/index.vue'),
  meta: {
    title: '排行',
    access: { public: true, auth: true },
    nav: [{ area: 'bottom', label: '排行', icon: 'trophy', order: 3 }]
  }
}]
