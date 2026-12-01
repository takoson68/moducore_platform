// modules/notification/index.js
import { routes } from "./routes.js";
import { createNotificationStore } from "./store/createNotificationStore.js";
import NotificationBell from "./components/NotificationBell.vue";
//- 任何會被跨模組主動呼叫的能力，必須在平台啟動時完成註冊，不得依賴 lazy module 載入。

export default {
  name: "notification",
  setup: {
    stores: {
      // 提供 notificationStore 給任務、投票，由使用方處理模組缺席。
      notificationStore: () => Object.assign(createNotificationStore(), {
        async fetchList() {
          const { notificationService } = await import("./services/notificationService.js");
          return notificationService.fetchList();
        },
      }),
    },
    routes,
    ui: {
      slots: {
        "header:right": {
          // 建議使用同步元件，避免 async loader 造成 slot 註冊/渲染時序問題。
          component: NotificationBell,
          access: { public: false, auth: true },
          order: 10,
        },
      },
    },
  },
};
