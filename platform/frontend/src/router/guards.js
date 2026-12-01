//- src/router/guards.js
// beforeEach：登入、權限、模組啟用判斷
import { watch } from 'vue'
import world from '@/world.js'

function routeAccess(route) {
  const meta = route.meta || {}
  const access = meta.access || {}
  return {
    publicFlag: typeof access.public === 'boolean' ? access.public : meta.public,
    authFlag: typeof access.auth === 'boolean' ? access.auth : meta.auth,
  }
}

export function setupAuthGuard(router, { recheckOnLogout = false } = {}) {
  const removeGuard = router.beforeEach((to) => {
    const { publicFlag, authFlag } = routeAccess(to)
    const hasFlags = typeof publicFlag === 'boolean' && typeof authFlag === 'boolean'

    // 非模組路由或未標示權限旗標，直接通過
    if (!hasFlags) {
      return true
    }

    const isPublic = publicFlag === true && authFlag === true
    const isDisabled = publicFlag === false && authFlag === false

    if (isPublic) {
      return true
    }

    if (isDisabled) {
      return { path: '/404' }
    }

    // auth-only 路由
    let authStore = null
    try {
      authStore = world.store("auth")
    } catch (err) {
      console.warn('[RouterGuard] auth store not available')
      return { path: '/' }
    }

    // ⭐ 平台唯一登入判斷點
    const isLoggedIn = authStore.isLoggedIn()

    if (!isLoggedIn) {
      console.warn('[RouterGuard] 未登入，導向 /')

      return {
        path: '/',
      }
    }

    return true
  })

  // Project 啟用時，Router 負責在身分失效後離開受保護頁。
  const stop = recheckOnLogout ? watch(
    () => world.store('auth').isLoggedIn(),
    loggedIn => {
      const { publicFlag, authFlag } = routeAccess(router.currentRoute.value)
      if (!loggedIn && publicFlag === false && authFlag === true) {
        router.replace('/').catch(error => console.warn('[RouterGuard] 無法返回首頁', error))
      }
    }
  ) : null

  return () => {
    stop?.()
    removeGuard()
  }
}
