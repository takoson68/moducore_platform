import { container, registerStore, resolveStore, resolveService, listStores, listRegistry } from './app/container/index.js'
import { coreStoreFactories } from './app/stores/index.js'
import { createStore as createCoreStore } from './app/stores/_storeFactory.js'
import { clearUISlots, registerUISlot } from './app/uiRegistry.js'
import { loadProjectConfig } from '../projects/loadProject.js'
import { initApi, http, authApi } from './app/api/index.js'
import { getApiMode } from './app/api/apiMode.js'
import { boot } from './app/boot/boot.js'
import { createAppRouter } from './router/index.js'
import { setRouter } from './router/holder.js'
import { createProjectIndexedDbDataExport } from './app/container/services/projectIndexedDbDataExport.js'

class World {
  constructor() {
    this.started = false
    this._startPromise = null
    this._resetPromise = null
    this._coreRegistered = false

    this._http = null
    this._context = null

    this._router = null
    this._appProps = {}
    this._projectConfig = null

    this.services = new Proxy({}, {
      get: (_, prop) => {
        if (typeof prop !== 'string') return undefined

        return (...args) => {
          let service
          try {
            service = this.service(prop)
          } catch (error) {
            throw new Error(`[World.services] service "${prop}" not found`, { cause: error })
          }

          if (typeof service === 'function') {
            return service(...args)
          }

          if (args.length > 0) {
            throw new Error(`[World.services] service "${prop}" is not callable`)
          }

          return service
        }
      }
    })
  }

  // 語法糖從目前 Project 取得租戶，實際操作仍經 Container Service。
  get iDB() {
    const config = this.projectConfig()
    const archive = () => this.services.projectIndexedDbBackup({
      project: config?.tenant_id,
      aliases: config?.indexedDB?.databases || []
    })
    const resolveBackupUrl = url => {
      const explicitUrl = typeof url === 'string' ? url.trim() : ''
      if (explicitUrl) return explicitUrl
      return `${config?.indexedDB?.apiBase || ''}/api/idb-backups`
    }
    const isLocalBackupUrl = url => {
      try {
        const hostname = new URL(url, globalThis.location?.origin || 'http://localhost').hostname.toLowerCase()
        if (hostname === 'localhost' || hostname === '0.0.0.0' || hostname === '::1' || hostname === '[::1]') return true
        if (/^127\./.test(hostname) || /^10\./.test(hostname) || /^192\.168\./.test(hostname)) return true
        const match = /^172\.(\d+)\./.exec(hostname)
        return Boolean(match && Number(match[1]) >= 16 && Number(match[1]) <= 31)
      } catch {
        return false
      }
    }
    const request = async (url, query = '', body, authorizationToken = '') => {
      const token = authorizationToken || this.store('token').getToken()
      const endpoint = resolveBackupUrl(url)
      if (!token && !isLocalBackupUrl(endpoint)) throw new Error('請先登入後使用備份。')
      const suffix = query && endpoint.includes('?') ? `&${query.replace(/^\?/, '')}` : query
      const options = token ? { headers: { Authorization: `Bearer ${token}` } } : {}
      const result = await http[body === undefined ? 'get' : 'post'](
        `${endpoint}${suffix}`,
        ...(body === undefined ? [options] : [body, options])
      )
      if (!result.ok || result.data?.success === false) throw new Error(result.data?.error?.message || '備份服務暫時無法使用。')
      return result.data
    }
    const scoped = module => this.services.indexedDb({
      tenantId: this.projectConfig()?.tenant_id,
      module
    })

    return {
      Box: this.services.indexedDbBox(),
      state: this.store('indexedDbBackup').state,
      captureAll: () => archive().capture(),
      captureData: () => createProjectIndexedDbDataExport({
        project: config?.tenant_id,
        exports: config?.indexedDB?.dataExports,
        read: (module, category) => scoped(module).list(category)
      }),
      inspectArchive: snapshot => archive().validate(snapshot),
      restoreAll: snapshot => archive().restore(snapshot),
      recoverBackup: () => archive().recover(),
      uploadAll: async (snapshot, url, authorizationToken) => {
        const data = snapshot ?? await archive().capture()
        archive().validate(data)
        return request(url, '', data, authorizationToken)
      },
      uploadData: async (snapshot, url, authorizationToken) => {
        const data = snapshot ?? await createProjectIndexedDbDataExport({
          project: config?.tenant_id,
          exports: config?.indexedDB?.dataExports,
          read: (module, category) => scoped(module).list(category)
        })
        if (!Array.isArray(data) && (data?.format !== 'moducore-data' || data.version !== 1 || data.project !== config?.tenant_id)) throw new Error('精簡資料格式無效。')
        return request(url, '', data, authorizationToken)
      },
      listBackups: async (url, authorizationToken) => {
        const result = await request(url, '', undefined, authorizationToken)
        if (!Array.isArray(result.backups)) throw new Error('備份清單格式無效。')
        return result.backups
      },
      downloadBackup: (id, url, authorizationToken) => request(url, `?${new URLSearchParams({ id })}`, undefined, authorizationToken),
      save: ({ module, category, id, data }) => scoped(module).set(category, id, data),
      get: ({ module, category, id }) => scoped(module).get(category, id),
      list: ({ module, category }) => scoped(module).list(category),
      remove: ({ module, category, id }) => scoped(module).remove(category, id),
      upload: ({ module, categories, upload }) => scoped(module).requestUpload({ categories, upload })
    }
  }

  async start() {
    if (this.started) return
    if (this._startPromise) return this._startPromise

    this._startPromise = (async () => {
      this._registerCoreStores()

      const projectConfig = await loadProjectConfig()
      if (typeof window !== 'undefined' && typeof globalThis.indexedDB?.databases === 'function') {
        await this.services.projectIndexedDbBackup({
          project: projectConfig.tenant_id,
          aliases: projectConfig.indexedDB?.databases || []
        }).recover()
      }
      const hasWindow = typeof window !== 'undefined'
      const locationLike = hasWindow ? window.location : null
      this._context = {
        isServer: !hasWindow,
        url: locationLike
          ? `${locationLike.pathname || ''}${locationLike.search || ''}${locationLike.hash || ''}`
          : '',
        host: locationLike?.hostname || '',
        headers: {},
        initialState: null,
        projectName: import.meta.env.VITE_PROJECT || projectConfig?.name || null
      }

      initApi({
        projectName: import.meta.env.VITE_PROJECT || projectConfig?.name
      })

      const { appProps } = await boot({ projectConfig })
      const { router, cleanup } = await createAppRouter(projectConfig?.router)
      setRouter(router, cleanup)

      this._http = http
      this._appProps = appProps
      this._projectConfig = projectConfig
      this._router = router
      this.started = true
    })()

    try {
      await this._startPromise
    } finally {
      this._startPromise = null
    }
  }

  _registerCoreStores() {
    if (this._coreRegistered) return

    for (const [name, factory] of Object.entries(coreStoreFactories)) {
      registerStore(name, factory)
    }

    this._coreRegistered = true
  }

  _ensureStarted() {
    if (!this.started && !this._startPromise) {
      throw new Error('World not started')
    }
  }

  async reset() {
    this._ensureStarted()
    if (this._resetPromise) return this._resetPromise

    this._resetPromise = this._reset()
    try {
      await this._resetPromise
    } finally {
      this._resetPromise = null
    }
  }

  async _reset() {
    if (this._startPromise) await this._startPromise
    const lifecycleStore = resolveStore('lifecycle')
    lifecycleStore.setPhase('booting')

    const moduleStore = resolveStore('module')
    if (typeof moduleStore.clearAll === 'function') {
      moduleStore.clearAll()
    } else {
      moduleStore.clear?.()
    }

    const platformConfigStore = resolveStore('platformConfig')
    if (typeof platformConfigStore.reset === 'function') {
      platformConfigStore.reset()
    } else {
      platformConfigStore.clear?.()
    }

    const authStore = resolveStore('auth')
    if (typeof authStore.resetUserContext === 'function') {
      authStore.resetUserContext()
    } else {
      authStore.logout?.()
    }

    container.reset()
    clearUISlots()

    const { appProps } = await boot({ projectConfig: this._projectConfig })
    this._appProps = appProps
  }

  dispose() {
    container.destroy()
    clearUISlots()
    setRouter(null)

    this.started = false
    this._startPromise = null
    this._coreRegistered = false
    this._http = null
    this._context = null
    this._router = null
    this._appProps = {}
    this._projectConfig = null
  }

  http() {
    this._ensureStarted()
    return this._http || http
  }

  authApi() {
    this._ensureStarted()
    return authApi
  }

  apiMode() {
    this._ensureStarted()
    return getApiMode()
  }

  getContext() {
    if (!this._context) return null
    return Object.freeze({ ...this._context })
  }

  store(name) {
    this._ensureStarted()
    return resolveStore(name)
  }

  hasStore(name) {
    this._ensureStarted()
    return listStores().includes(name)
  }

  list() {
    this._ensureStarted()
    return listRegistry()
  }

  service(name) {
    this._ensureStarted()
    return resolveService(name)
  }

  appProps() {
    this._ensureStarted()
    return this._appProps
  }

  projectConfig() {
    this._ensureStarted()
    return this._projectConfig
  }

  router() {
    this._ensureStarted()
    return this._router
  }

  createStore(options) {
    return createCoreStore(options)
  }

  registerUISlot(slotName, descriptor) {
    registerUISlot(slotName, descriptor)
  }
}

export default new World()
