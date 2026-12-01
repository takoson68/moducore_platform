import { watch } from 'vue'
import { useDineCoreStaffAuth } from './dineCoreStaffAuthService.js'
import { useDineCoreOrderingFlow } from './dineCoreOrderingFlowService.js'
import { canAccessStaffRoute, resolveStaffLandingPath } from './dineCoreStaffShellService.js'

export function setupDineCoreRoutePolicy(router) {
  const staffAuth = useDineCoreStaffAuth()
  const orderingFlow = useDineCoreOrderingFlow()

  function staffRedirect(route) {
    const session = staffAuth.session.value
    const matchedPath = route.matched.at(-1)?.path
    if (!route.path.startsWith('/staff/') || staffAuth.status.value !== 'auth' || !session || !matchedPath) return
    if (canAccessStaffRoute(router, matchedPath, session)) return

    const landingPath = resolveStaffLandingPath(router, session)
    return landingPath && landingPath !== route.path && canAccessStaffRoute(router, landingPath, session)
      ? landingPath
      : '/'
  }

  function replace(path) {
    router.replace(path).catch(error => console.warn('[dineCore Router] 無法切換頁面', error))
  }

  // 已登入的新導航由 Router 判斷，另監聽留在原頁時的身分變更。
  const removeStaffGuard = router.beforeEach(staffRedirect)
  const stopStaffWatch = watch([staffAuth.status, staffAuth.session], () => {
    const target = staffRedirect(router.currentRoute.value)
    if (target) replace(target)
  })
  const stopGuestWatch = watch(
    [() => router.currentRoute.value.path, () => orderingFlow.guestShellState.value.canTrackOrder],
    ([path, canTrack]) => {
      if (canTrack || !/^\/t\/[^/]+\/order\/[^/]+$/.test(path)) return
      if (!router.getRoutes().some(record => record.path === '/t/:tableCode/cart')) return
      const tableCode = router.currentRoute.value.params.tableCode
      if (tableCode) replace('/t/' + encodeURIComponent(tableCode) + '/cart')
    },
    { immediate: true }
  )

  return () => {
    stopGuestWatch()
    stopStaffWatch()
    removeStaffGuard()
  }
}
