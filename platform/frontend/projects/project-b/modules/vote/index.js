// modules/vote/index.js
import { routes } from "./routes.js";
import { createVoteStore } from "./store.js";

export default {
  name: "vote",
  setup: {
    stores: {
      // 提供 voteStore 給Dashboard、通知中心，由使用方處理模組缺席。
      voteStore: () => Object.assign(createVoteStore(), {
        async fetchList() {
          const { voteService } = await import("./services/voteService.js");
          return voteService.fetchList();
        },
      }),
    },
    routes,
  },
};
