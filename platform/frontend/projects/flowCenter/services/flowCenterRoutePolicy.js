import { watch } from 'vue'
import { listRoutes } from '@/app/container/index.js'
import { useFlowCenterAuth } from './flowCenterAuthService.js'
import { canAccessFlowRoute, findFlowFallbackPath } from './flowCenterRouteAccess.js'

function hasFlowAccessPolicy(route) {
  const meta = route?.meta || {}
  const access = meta.access || {}

  return typeof access.public === 'boolean'
    || typeof access.auth === 'boolean'
    || typeof meta.public === 'boolean'
    || typeof meta.auth === 'boolean'
    || Boolean(meta.identityAccess)
}

export function setupFlowCenterRoutePolicy(router) {
  // 使用 Project Auth facade 與已註冊路由的權限中繼資料，讓 Router 維持最後存取防線。
  const auth = useFlowCenterAuth()
  const routes = listRoutes()

  function resolveAccess(route) {
    if (!hasFlowAccessPolicy(route)) return true
    if (canAccessFlowRoute(route, auth.user.value)) return true

    const fallbackPath = findFlowFallbackPath(routes, auth.user.value)
    return {
      path: fallbackPath && fallbackPath !== route.path ? fallbackPath : '/404',
      replace: true
    }
  }

  const removeGuard = router.beforeEach((to) => {
    const targetRoute = [...to.matched]
      .reverse()
      .find((route) => route.name !== 'root' && route.path !== '/')

    return targetRoute ? resolveAccess(targetRoute) : true
  })

  const stopIdentityWatch = watch(
    [
      () => router.currentRoute.value.fullPath,
      auth.user,
      auth.role,
      auth.companyId
    ],
    () => {
      const currentRoute = [...router.currentRoute.value.matched]
        .reverse()
        .find((route) => route.name !== 'root' && route.path !== '/')
      if (!currentRoute) return

      const redirect = resolveAccess(currentRoute)
      if (redirect !== true) {
        router.replace(redirect).catch((error) => {
          console.warn('[flowCenter Router] 無法切換頁面', error)
        })
      }
    }
  )

  return () => {
    stopIdentityWatch()
    removeGuard()
  }
}
