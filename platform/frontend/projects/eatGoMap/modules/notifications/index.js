import { createNotificationStore } from './store.js'

// Component Module：提供通知、未讀、徽章與推播能力，不輸出頁面與路由。
export default {
  name: 'notifications',
  setup: {
    stores: { eatGoMapNotificationStore: createNotificationStore },
    ui: {
      slots: {
        'eat-go-map-member-settings': {
          component: () => import('./components/NotificationSettings.vue'),
          order: 10,
          access: { public: true, auth: true }
        },
        'eat-go-map-notification-list': {
          component: () => import('./components/NotificationList.vue'),
          order: 10,
          access: { public: true, auth: true }
        }
      }
    }
  }
}
