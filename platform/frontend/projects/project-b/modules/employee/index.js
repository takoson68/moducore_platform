// modules/employee/index.js
import { watch } from "vue";
import world from "@/world.js";
import { routes } from "./routes.js";
import { createEmployeeStore } from "./store.js";

import { mockEmployees } from "./api/mockEmployees.js";

export default {
  name: "employee",
  setup: {
    stores: {
      // 提供 employeeStore 給Dashboard、通知中心、任務 Mock，由使用方處理模組缺席。
      employeeStore: () => {
        const store = createEmployeeStore();
        const auth = world.store("auth");
        // 員工模組接收平台身分變更，清理自己的 Session。
        const stop = watch(
          () => [auth.state.user?.tenant_id, auth.state.user?.id, auth.state.user?.role].join(":"),
          () => store.resetSession(),
          { immediate: true, flush: "sync" }
        );
        return Object.assign(store, {
          async fetchList() {
            const { employeeService } = await import("./services/employeeService.js");
            return employeeService.fetchList();
          },
          getMockEmployees: () => structuredClone(mockEmployees),
          dispose() {
            stop();
            store.resetSession();
          },
        });
      },
    },
    routes,
  },
};
