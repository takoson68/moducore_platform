// modules/task/index.js
import { routes } from "./routes.js";
import { createTaskStore } from "./store.js";

export default {
  name: "task",
  setup: {
    stores: {
      // 提供 taskStore 給Dashboard、通知中心，由使用方處理模組缺席。
      taskStore: () => Object.assign(createTaskStore(), {
        async fetchList() {
          const { taskService } = await import("./services/taskService.js");
          return taskService.fetchList();
        },
      }),
    },
    routes,
  },
};
