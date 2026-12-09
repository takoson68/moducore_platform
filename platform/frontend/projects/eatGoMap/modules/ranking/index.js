import { routes } from './routes.js'

// 排行模組：只輸出頁面與路由；收藏與打卡資料經 Container 取得，不引用其他模組內部程式。
export default {
  name: 'ranking',
  setup: {
    routes
  }
}
