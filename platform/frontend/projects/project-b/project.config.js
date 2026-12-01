//- projects/project-b/project.config.js
export default {
  name: 'project-b',
  title: 'Project B',
  tenant_id: 'project-b',
  // Router 在登入狀態失效時重新檢查目前頁面。
  router: { recheckOnLogout: true },
  modules: ['shell', 'dashboard', 'employee', 'task', 'vote', 'notification', 'mtk2mad', 'welcome']
}
