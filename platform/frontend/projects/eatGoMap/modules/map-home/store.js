import world from '@/world.js'
import { createFavorite, deleteFavorite, listFavorites, updateFavorite } from './api/favoritesApi.js'
import { getPartnerMe, listPartnerUsers, loginPartnerUser, revokePartnerToken } from './api/partnerApi.js'

const LEGACY_PLACE_PREFIX = 'eatGoMap:place'
const PLACE_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000

function backendPlaceId(value) {
  const raw = value?.id ?? value?.place_id ?? value
  if (Number.isInteger(raw) && raw > 0) return raw
  if (typeof raw === 'string' && /^\d+$/.test(raw.trim()) && Number(raw) > 0) return Number(raw)
  return null
}

function googlePlaceId(value = {}) {
  const id = value.google_place_id ?? value.googlePlaceId ?? value.placeId ??
    (typeof value.id === 'string' && !/^\d+$/.test(value.id) ? value.id : null)
  return typeof id === 'string' && id.trim() && !['undefined', 'null'].includes(id.trim()) ? id.trim() : null
}

function normalizeGoogleDetails(details = {}) {
  const rawCoordinates = details.coordinates || details.location
  const coordinates = Array.isArray(rawCoordinates)
    ? { lat: Number(rawCoordinates[0]), lng: Number(rawCoordinates[1]) }
    : rawCoordinates?.toJSON?.() || rawCoordinates
  const lat = Number(coordinates?.lat)
  const lng = Number(coordinates?.lng)
  return {
    name: String(details.name ?? details.displayName ?? ''),
    address: String(details.address ?? details.formattedAddress ?? ''),
    phone: String(details.phone ?? details.nationalPhoneNumber ?? ''),
    coordinates: Number.isFinite(lat) && lat >= -90 && lat <= 90 && Number.isFinite(lng) && lng >= -180 && lng <= 180
      ? { lat, lng }
      : null,
    fetched_at: Number(details.fetched_at ?? details.fetchedAt ?? details.detailsFetchedAt ?? 0),
    refresh_failures: Math.max(0, Math.min(2, Number(details.refresh_failures ?? details.detailsRefreshFailures ?? 0))),
    refresh_error: typeof (details.refresh_error ?? details.detailsRefreshError) === 'string'
      ? (details.refresh_error ?? details.detailsRefreshError)
      : ''
  }
}

function normalizePlaceRecord(remote = {}, cached = {}) {
  const id = backendPlaceId(remote) ?? backendPlaceId(cached)
  const placeId = googlePlaceId(remote) ?? googlePlaceId(cached)
  if (!id || !placeId) throw new Error('合作方地點資料缺少有效 id 或 google_place_id')
  const field = (name, legacyName, fallback) => Object.hasOwn(remote, name)
    ? remote[name]
    : cached[name] ?? (legacyName ? cached[legacyName] : undefined) ?? fallback
  const createdBy = field('created_by', null, null)
  return {
    id,
    google_place_id: placeId,
    category: field('category', null, 'food'),
    custom_name: field('custom_name', 'customName', null),
    custom_address: field('custom_address', 'customAddress', null),
    custom_phone: field('custom_phone', null, null),
    custom_note: field('custom_note', 'personalNote', null),
    custom_rating: field('custom_rating', null, null),
    latitude: field('latitude', null, null),
    longitude: field('longitude', null, null),
    created_by: createdBy && typeof createdBy === 'object'
      ? {
          id: backendPlaceId(createdBy),
          display_name: String(createdBy.display_name ?? createdBy.displayName ?? ''),
          avatar_code: String(createdBy.avatar_code ?? createdBy.avatarCode ?? '')
        }
      : null,
    check_ins_count: field('check_ins_count', null, 0),
    average_personal_rating: field('average_personal_rating', null, null),
    is_archived: Boolean(field('is_archived', null, false)),
    created_at: field('created_at', null, null),
    updated_at: field('updated_at', null, null),
    google_details: normalizeGoogleDetails(cached.google_details || remote.google_details || cached.details || remote.details || cached)
  }
}

// 收藏內容簽章：normalizePlaceRecord 的欄位順序固定，可直接序列化比對新舊資料是否相同
function placeSnapshot(item) {
  return JSON.stringify(item)
}

function samePlaceList(nextItems = [], currentItems = []) {
  if (nextItems.length !== currentItems.length) return false
  return nextItems.every((item, index) => placeSnapshot(item) === placeSnapshot(currentItems[index]))
}

// 以記憶體中已有的收藏作為 Google details 來源，只有記憶體沒有時才讀 IndexedDB／舊格式資料
function knownPlaceMap(state) {
  const known = new Map()
  for (const item of [...(state.cachedItems || []), ...(state.allItems || []), ...(state.items || [])]) {
    if (item?.id) known.set(item.id, item)
  }
  return known
}

async function mergeRemotePlaces(remoteFavorites, known) {
  const changed = []
  const items = (await Promise.all(remoteFavorites.map(async remote => {
    const id = backendPlaceId(remote)
    const placeId = googlePlaceId(remote)
    if (!id || !placeId) return null
    const previous = known.get(id) || await world.iDB.get(placeRecord(id)) || null
    const details = previous?.google_details || await readLegacyGoogleDetails(placeId) || {}
    const item = normalizePlaceRecord(remote, { ...(previous || {}), google_details: details })
    // 只有內容真的不同才需要寫回 IndexedDB
    if (!previous || placeSnapshot(normalizePlaceRecord(previous, previous)) !== placeSnapshot(item)) changed.push(item)
    return item
  }))).filter(Boolean)
  return { items, changed }
}

function hasCompleteDetails(details) {
  return Boolean(details?.name && details?.address && details?.coordinates &&
    Number.isFinite(details.coordinates.lat) && Number.isFinite(details.coordinates.lng))
}

function placeRecord(id) {
  return { module: 'map-home', category: 'places', id: String(id) }
}

function refreshFailureRecord(placeId) {
  return { module: 'map-home', category: 'place-refresh-failures', id: placeId }
}

function legacyPlaceKey(placeId) {
  return `${LEGACY_PLACE_PREFIX}:${encodeURIComponent(placeId)}`
}

async function readLegacyGoogleDetails(placeId) {
  const legacyStorage = world.services.storage()
  const indexed = await world.iDB.get(placeRecord(placeId))
  const stored = indexed ?? await legacyStorage.get(legacyPlaceKey(placeId))
  return stored ? normalizeGoogleDetails(stored.google_details || stored) : null
}

async function readRefreshFailures(placeId) {
  return Number(await world.iDB.get(refreshFailureRecord(placeId))) || 0
}

async function clearRefreshFailures(placeId) {
  await world.iDB.remove(refreshFailureRecord(placeId))
}

function refreshFailureMessage(error) {
  return String(error?.message || error || '未知錯誤')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[已隱藏 API 金鑰]')
    .slice(0, 240)
}

export const eatGoMapMembers = [
  { id: 'male', label: 'Tako', avatarCode: 'tako' },
  { id: 'female', label: 'Julie', avatarCode: 'julie' }
]

export function createEatGoMapMemberStore() {
  return world.createStore({
    name: 'eatGoMapMemberStore',
    storageKey: 'eatGoMap:member',
    defaultValue: { memberId: null },
    actions: {
      async selectMember(store, memberId) {
        const member = eatGoMapMembers.find(item => item.id === memberId)
        if (!member) return
        const users = await listPartnerUsers()
        if (!users.some(user => user.avatar_code === member.avatarCode)) throw new Error('合作方尚未提供此使用者')
        const user = await loginPartnerUser(member.avatarCode, `eatgomap-${member.avatarCode}-${navigator.userAgent.slice(0, 40)}`)
        store.set({ memberId, partnerUser: user })
        store.flushPersist()
      },
      async restoreSession(store) {
        const user = await getPartnerMe()
        if (!user) return null
        const member = eatGoMapMembers.find(item => item.avatarCode === user.avatar_code)
        if (!member) throw new Error('登入使用者不在目前可選清單')
        store.set({ memberId: member.id, partnerUser: user })
        return user
      },
      async switchMember(store, memberId) {
        await revokePartnerToken()
        await store.selectMember(memberId)
      }
    }
  })
}

export function createEatGoMapFavoriteStore() {
  let hydrationPromise = null
  let allHydrationPromise = null
  let activeListFilters = {}
  const detailsRefreshes = new Map()
  return world.createStore({
    name: 'eatGoMapFavoriteStore',
    defaultValue: { items: [], allItems: [], cachedItems: [], hydrated: false, syncState: 'loading', allSyncState: 'loading', refreshing: false, allRefreshing: false },
    actions: {
      async loadCached(store) {
        const entries = await world.iDB.list({ module: 'map-home', category: 'places' })
        const cachedItems = entries.map(entry => {
          try { return normalizePlaceRecord(entry.data) } catch { return null }
        }).filter(Boolean)
        if (store.get().allSyncState !== 'ready') store.set({ ...store.get(), cachedItems })
        return cachedItems
      },
      // 完整收藏同步：第一次載入才進入 loading；之後為背景更新，畫面沿用現有資料。
      // 後端回應與目前資料相同時不更新 Store、不寫 IndexedDB，避免畫面重繪。回傳是否成功。
      async hydrateAll(store) {
        if (allHydrationPromise) return allHydrationPromise
        const background = store.get().allSyncState === 'ready'
        store.set({ ...store.get(), ...(background ? { allRefreshing: true } : { allSyncState: 'loading' }), allError: '' })
        allHydrationPromise = (async () => {
          try {
            const { items: remoteFavorites } = await listFavorites()
            const current = store.get()
            const { items, changed } = await mergeRemotePlaces(remoteFavorites, knownPlaceMap(current))
            if (background && samePlaceList(items, current.allItems)) {
              store.set({ ...store.get(), allRefreshing: false })
              return true
            }
            const knownIds = new Set(items.map(item => String(item.id)))
            const oldEntries = await world.iDB.list({ module: 'map-home', category: 'places' })
            await Promise.all([
              ...changed.map(item => world.iDB.save({ ...placeRecord(item.id), data: item })),
              ...oldEntries.filter(entry => !knownIds.has(entry.id)).map(entry => world.iDB.remove(placeRecord(entry.id)))
            ])
            store.set({ ...store.get(), allItems: items, cachedItems: items, allSyncState: 'ready', allRefreshing: false })
            return true
          } catch (error) {
            const message = error?.message || '完整收藏載入失敗'
            // 已有資料時保留畫面，只記錄錯誤；第一次載入失敗才進入 error 狀態
            store.set({ ...store.get(), ...(background ? {} : { allSyncState: 'error' }), allRefreshing: false, allError: message })
            return false
          }
        })().finally(() => { allHydrationPromise = null })
        return allHydrationPromise
      },
      // 附近收藏同步：規則同 hydrateAll；已有附近清單時 force 只做背景更新，不把畫面切回 loading。回傳是否成功。
      async hydrate(store, { force = false, filters } = {}) {
        if (hydrationPromise) return hydrationPromise
        if (store.get().hydrated && !force) return true
        if (filters) activeListFilters = { ...filters }
        const background = store.get().syncState === 'ready'
        if (force) store.set({ ...store.get(), ...(background ? { refreshing: true } : { hydrated: false, syncState: 'loading' }), error: '' })
        hydrationPromise = (async () => {
          try {
            const { items: remoteFavorites, meta, links } = await listFavorites(activeListFilters)
            const current = store.get()
            const { items, changed } = await mergeRemotePlaces(remoteFavorites, knownPlaceMap(current))
            if (background && samePlaceList(items, current.items)) {
              store.set({ ...store.get(), refreshing: false })
              return true
            }
            await Promise.all(changed.map(item => world.iDB.save({ ...placeRecord(item.id), data: item })))
            store.set({ ...store.get(), items, meta, links, hydrated: true, syncState: 'ready', refreshing: false })
            return true
          } catch (error) {
            const message = error?.message || '共同收藏載入失敗'
            store.set({ ...store.get(), hydrated: true, ...(background ? {} : { syncState: 'error' }), refreshing: false, error: message })
            return false
          }
        })().finally(() => { hydrationPromise = null })
        return hydrationPromise
      },
      async persistPlace(store, place) {
        const item = normalizePlaceRecord(place, place)
        const record = placeRecord(item.id)
        await world.iDB.save({ ...record, data: item })
        const persisted = normalizePlaceRecord(await world.iDB.get(record) || {}, {})
        if (persisted.id !== item.id || persisted.google_place_id !== item.google_place_id) {
          throw new Error('收藏資料寫入 IndexedDB 後讀回不一致')
        }
        const items = store.get().items.map(existing => existing.id === item.id ? item : existing)
        if (!items.some(existing => existing.id === item.id)) items.unshift(item)
        const allItems = store.get().allItems.map(existing => existing.id === item.id ? item : existing)
        if (!allItems.some(existing => existing.id === item.id)) allItems.unshift(item)
        const cachedItems = store.get().cachedItems.map(existing => existing.id === item.id ? item : existing)
        if (!cachedItems.some(existing => existing.id === item.id)) cachedItems.unshift(item)
        store.set({ ...store.get(), items, allItems, cachedItems })
        return persisted
      },
      async addFavorite(store, favorite) {
        await store.hydrate()
        const placeId = googlePlaceId(favorite)
        if (!placeId) throw new Error('Google 地標沒有提供有效 Place ID，未加入收藏')
        const existing = store.get().items.find(item => item.google_place_id === placeId)
        const failures = await readRefreshFailures(placeId)
        const { fetchDetails, ...input } = favorite
        let details = normalizeGoogleDetails(input)
        if (!hasCompleteDetails(details)) {
          if (typeof fetchDetails !== 'function') throw new Error('收藏前缺少地點名稱、地址或座標')
          if (failures >= 2) throw new Error('此 Place ID 已連續查詢失敗 2 次，已停止再次呼叫')
          try {
            details = normalizeGoogleDetails(await fetchDetails(placeId))
            if (!hasCompleteDetails(details)) throw new Error('Place Details 未回傳完整名稱、地址與座標')
          } catch (error) {
            await world.iDB.save({ ...refreshFailureRecord(placeId), data: Math.min(2, failures + 1) })
            throw error
          }
        }
        details.fetched_at = Date.now()
        details.refresh_failures = 0
        details.refresh_error = ''
        const remote = await createFavorite({ googlePlaceId: placeId, category: favorite.category || 'food' })
        if (!remote) throw new Error('新增收藏回應沒有 Place 資料')
        await clearRefreshFailures(placeId)
        return store.persistPlace(normalizePlaceRecord(remote, { ...existing, google_details: details }))
      },
      async savePersonalFields(store, { placeId, category, customName, customAddress, customPhone, customNote }) {
        const id = backendPlaceId(placeId)
        const existing = [...store.get().items, ...store.get().allItems].find(item => item.id === id)
        if (!existing) throw new Error('找不到本機收藏資料')
        if (!['food', 'attraction'].includes(category)) throw new Error('收藏分類必須是美食或景點')
        const nullableText = value => typeof value === 'string' && value.trim() ? value.trim() : null
        const remote = await updateFavorite(id, {
          category,
          custom_name: nullableText(customName),
          custom_address: nullableText(customAddress),
          custom_phone: nullableText(customPhone),
          custom_note: nullableText(customNote)
        })
        if (!remote) throw new Error('更新收藏回應沒有 Place 資料')
        return store.persistPlace(normalizePlaceRecord(remote, existing))
      },
      async removeFavorite(store, placeId) {
        const id = backendPlaceId(placeId)
        if (!id) throw new Error('移除收藏缺少後端 Place ID')
        await deleteFavorite(id)
        await world.iDB.remove(placeRecord(id))
        store.set({ ...store.get(), items: store.get().items.filter(item => item.id !== id), allItems: store.get().allItems.filter(item => item.id !== id), cachedItems: store.get().cachedItems.filter(item => item.id !== id), syncState: 'ready' })
      },
      async refreshPlaceDetails(store, { placeId, fetchDetails }) {
        const id = backendPlaceId(placeId)
        const existing = [...store.get().items, ...store.get().allItems].find(item => item.id === id)
        if (!existing) return null
        const googleId = existing.google_place_id
        const currentDetails = existing.google_details || {}
        const fresh = currentDetails.fetched_at > 0 && Date.now() - currentDetails.fetched_at < PLACE_CACHE_TTL_MS
        if (fresh || currentDetails.refresh_failures >= 2) return existing
        if (detailsRefreshes.has(googleId)) return detailsRefreshes.get(googleId)
        const refresh = (async () => {
          try {
            const details = normalizeGoogleDetails(await fetchDetails(googleId))
            if (!hasCompleteDetails(details)) throw new Error('地點資料格式不完整：需要名稱、地址與有效座標')
            await clearRefreshFailures(googleId)
            return store.persistPlace({
              ...existing,
              google_details: { ...details, fetched_at: Date.now(), refresh_failures: 0, refresh_error: '' }
            })
          } catch (error) {
            const failures = Math.min(2, await readRefreshFailures(googleId) + 1)
            await world.iDB.save({ ...refreshFailureRecord(googleId), data: failures })
            await store.persistPlace({
              ...existing,
              google_details: { ...currentDetails, refresh_failures: failures, refresh_error: refreshFailureMessage(error) }
            })
            throw error
          }
        })().finally(() => detailsRefreshes.delete(googleId))
        detailsRefreshes.set(googleId, refresh)
        return refresh
      }
    }
  })
}
