import { eatGoMapMembers } from '../../components/members.js'
import world from '@/world.js'
import { watch } from 'vue'
import { createFavorite, deleteFavorite, importFavoritePlaces, listFavorites, updateFavorite } from './api/favoritesApi.js'
import { getPartnerToken, getPartnerMe, listPartnerUsers, loginPartnerUser, requestPartnerApi, revokePartnerToken } from './api/partnerApi.js'
import { readCover, fetchCover, saveCover, deleteCover } from './api/photoUploadApi.js'
import { listCheckIns } from './api/activityApi.js'
import { createTheme, deletePlaceMark, deletePlaceRanking, deletePlaceTheme, listPlaceExtras, putPlaceMark, putPlaceRanking, putPlaceTheme, putPlaceVotes, requestWorker } from './api/placeExtrasApi.js'
import { listWebLinks, createWebLink, updateWebLink, updateWebLinkIntent, deleteWebLink, refreshWebLinkPreview, linkWebLinkPlace, unlinkWebLinkPlace } from './api/placeExtrasApi.js'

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

// 後端回應若帶有整理後的地點資料（上傳格式為 map_details），本機缺資料時直接採用，免查 Google
function backendPlaceDetails(remote = {}) {
  const nested = [remote.map_details, remote.google_details, remote.details].find(value => value && typeof value === 'object')
  if (!nested) return null
  const details = normalizeGoogleDetails(nested)
  return hasCompleteDetails(details) ? details : null
}

// 畫面需要的名稱、地址、座標是否齊全；Google details 或後端自訂欄位任一來源齊全即可
function isPlaceComplete(item = {}) {
  if (hasCompleteDetails(item.google_details)) return true
  const lat = Number(item.latitude)
  const lng = Number(item.longitude)
  return Boolean(item.custom_name && item.custom_address && item.latitude != null && item.longitude != null &&
    Number.isFinite(lat) && Number.isFinite(lng))
}

// 內容指紋（FNV-1a 32 位元）：本機清單只保存 8 字元指紋，不在記憶體重複保存整筆資料
function placeFingerprint(item) {
  const text = placeSnapshot(item)
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

function inventoryEntry(item) {
  return { fingerprint: placeFingerprint(item), complete: isPlaceComplete(item) }
}

// 只有以後端數字 id 為 key 的紀錄列入本機清單；舊版以 Google Place ID 為 key 的紀錄只供補資料，不列入也不刪除
function isBackendRecordKey(id) {
  return /^\d+$/.test(String(id))
}

// 將後端清單與本機清單逐筆對照：本機沒有或內容不同者列入 changed（需寫入 IndexedDB）
async function mergeRemotePlaces(remoteFavorites, known, inventory) {
  const changed = []
  const items = (await Promise.all(remoteFavorites.map(async remote => {
    const id = backendPlaceId(remote)
    const placeId = googlePlaceId(remote)
    if (!id || !placeId) return null
    const previous = known.get(id) || (inventory.has(String(id)) ? await world.iDB.get(placeRecord(id)) : null) || null
    const localDetails = previous?.google_details || await readLegacyGoogleDetails(placeId) || {}
    const fromBackend = hasCompleteDetails(normalizeGoogleDetails(localDetails)) ? null : backendPlaceDetails(remote)
    const details = fromBackend
      ? { ...fromBackend, fetched_at: fromBackend.fetched_at || Date.now(), refresh_failures: 0, refresh_error: '' }
      : localDetails
    const item = normalizePlaceRecord(remote, { ...(previous || {}), google_details: details })
    const entry = inventory.get(String(id))
    if (!entry || entry.fingerprint !== placeFingerprint(item)) changed.push(item)
    return item
  }))).filter(Boolean)
  return { items, changed }
}

// POST /place-imports 單筆格式：後端以 google_place_id 對應既有收藏，只補目前為 null 的欄位、不覆蓋已有內容
function placeImportPayload(item) {
  const details = item.google_details || {}
  return {
    google_place_id: item.google_place_id,
    category: item.category,
    custom_name: details.name || null,
    custom_address: details.address || null,
    custom_phone: details.phone || null,
    latitude: details.coordinates?.lat ?? null,
    longitude: details.coordinates?.lng ?? null
  }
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

export { eatGoMapMembers }

// 地圖個人偏好：只影響本機畫面、不需兩人共用，存於瀏覽器 localStorage；重新開頁沿用上次選擇
export const MAP_DISTANCE_OPTIONS_KM = [1, 3, 5, 10, 20, 100]
export const MAP_MODE_SEQUENCE = ['all', 'food', 'attraction']

export function createEatGoMapMapPreferenceStore() {
  const preferenceStore = world.createStore({
    name: 'eatGoMapMapPreferenceStore',
    storageKey: 'eatGoMap:map-preferences',
    defaultValue: { radiusKm: 1, showAllFavorites: false, mapMode: 'all', textSize: 'standard' },
    actions: {
      setRadiusKm(store, radiusKm) {
        // 全部只切換地圖顯示範圍，保留附近收藏使用的公里數。
        if (radiusKm === 'all') store.set({ ...store.get(), showAllFavorites: true })
        else if (MAP_DISTANCE_OPTIONS_KM.includes(radiusKm)) store.set({ ...store.get(), radiusKm, showAllFavorites: false })
      },
      setMapMode(store, mapMode) {
        if (MAP_MODE_SEQUENCE.includes(mapMode)) store.set({ ...store.get(), mapMode })
      },
      setTextSize(store, textSize) {
        if (['small', 'standard', 'large'].includes(textSize)) store.set({ ...store.get(), textSize })
      }
    }
  })
  watch(() => preferenceStore.state.textSize, value => {
    document.documentElement.dataset.egmTextSize = ['small', 'large'].includes(value) ? value : 'standard'
  }, { immediate: true })
  return preferenceStore
}

// 網路線索由 eatGoMap Worker＋D1 保存；本 Store 僅投影 API 回應。
export function createEatGoMapWebLinkStore() {
  const record = { module: 'map-home', category: 'web-links', id: 'last-list' }
  let version = 0
  let pending
  let owner
  let saving = Promise.resolve()

  // 同一瀏覽器只留最後一份清單。摘要只用來區隔快照，不授予操作權限。
  async function fingerprint(token) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
    return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('')
  }

  // 另一個分頁換人後，舊畫面的草稿不得用新會員送出。
  function currentOwner() {
    const token = getPartnerToken()
    if (!token || owner !== token) throw new Error('登入身分已變更，請重新整理網路收集。')
    return token
  }

  // 授權在編輯期間改變時只重新查詢，避免自動重送新增或刪除。
  async function write(store, send) {
    const token = currentOwner()
    try {
      const result = await send()
      commit(store, token, result.items)
    } catch (error) {
      if (token === getPartnerToken() && ([401, 403].includes(error.status) || error.code === 'MEMBER_LOGIN_REQUIRED')) void store.load()
      throw error
    }
  }

  function commit(store, token, items) {
    if (!token || token !== getPartnerToken()) return
    if (!Array.isArray(items)) throw new Error('網路收集回應不完整')
    version++
    owner = token
    const savedAt = Date.now()
    const data = JSON.parse(JSON.stringify(items))
    store.set({ items, savedAt, status: 'ready', error: '' })
    // 本機寫入失敗不影響已成功的線上操作，依回應順序寫入以免舊清單蓋過新清單。
    saving = saving.then(async () => {
      const key = await fingerprint(token)
      if (token === getPartnerToken()) await world.iDB.save({ ...record, data: { key, items: data, savedAt } })
    }).catch(() => {})
  }

  return world.createStore({
    name: 'eatGoMapWebLinkStore',
    defaultValue: { items: [], savedAt: 0, status: 'idle', error: '' },
    actions: {
      async loadCached(store) {
        const token = getPartnerToken()
        if (owner === token && token && (store.get().savedAt || pending?.token === token)) return
        const current = ++version
        owner = token
        store.set({ items: [], savedAt: 0, status: 'idle', error: '' })
        if (!token) return
        try {
          const [cached, key] = await Promise.all([world.iDB.get(record), fingerprint(token)])
          if (current !== version || token !== getPartnerToken() || cached?.key !== key || !Array.isArray(cached.items)) return
          store.set({ ...store.get(), items: cached.items, savedAt: cached.savedAt })
        } catch { /* 快照不可用時仍以線上回應為準 */ }
      },
      async load(store) {
        const token = getPartnerToken()
        if (pending?.token === token && token) return pending.promise
        if (owner !== token) void store.loadCached()
        const current = version
        store.set({ ...store.get(), status: 'loading', error: '' })
        const promise = listWebLinks().then(result => {
          if (current === version) commit(store, token, result.items)
        }).catch(error => {
          if (current !== version || token !== getPartnerToken()) return
          const denied = [401, 403].includes(error.status)
          store.set({ ...store.get(), ...(denied ? { items: [], savedAt: 0 } : {}), status: denied ? 'denied' : error.code === 'MEMBER_LOGIN_REQUIRED' ? 'reselect' : 'error', error: error.message })
          if (denied) {
            version++
            saving = saving.then(() => world.iDB.remove(record)).catch(() => {})
          }
        }).finally(() => { if (pending?.promise === promise) pending = null })
        pending = { token, promise }
        return promise
      },
      async create(store, input) {
        return write(store, () => createWebLink(input))
      },
      async update(store, id, input) {
        return write(store, () => updateWebLink(id, input))
      },
      async setIntent(store, id, intentLevel) {
        return write(store, () => updateWebLinkIntent(id, intentLevel))
      },
      async remove(store, id) {
        return write(store, () => deleteWebLink(id))
      },
      async linkPlace(store, id, placeId) {
        return write(store, () => linkWebLinkPlace(id, placeId))
      },
      async unlinkPlace(store, id, placeId) {
        return write(store, () => unlinkWebLinkPlace(id, placeId))
      },
      async refreshPreview(store, id, missing = false) {
        const token = currentOwner()
        const result = await refreshWebLinkPreview(id, missing)
        if (missing) {
          const updated = result.items?.find(item => item.id === id)
          if (updated) {
            const state = store.get()
            const items = state.items.map(item => item.id === id ? {
              ...item, needs_preview: updated.needs_preview, preview_title: updated.preview_title,
              title: updated.preview_title || item.title, preview_description: updated.preview_description,
              preview_image_url: item.preview_image_url || updated.preview_image_url
            } : item)
            if (state.status === 'ready') commit(store, token, items)
          }
          return result.preview_found
        }
        commit(store, token, result.items)
        return result.preview_found
      }
    }
  })
}

// 店的附加屬性（新店探索／推薦標記、排行與記名投票、主題）：事實來源是我們的 eatGoMap Worker，Store 只保存 API 回應。
// items 以合作方 Place id 為 key：{ [placeId]: { want: [...], recommend: [...], ranking: { ranked, ranked_by, votes, total_votes } } }
export const PLACE_MARK_KINDS = ['want', 'recommend']
const DEFAULT_VOTING = { votes_per_user: 20, max_votes_per_place: 5 }

function marksFromItem(item) {
  const marks = item?.marks || {}
  const ranking = item?.ranking || {}
  return {
    want: Array.isArray(marks.want) ? marks.want : [],
    recommend: Array.isArray(marks.recommend) ? marks.recommend : [],
    ranking: {
      ranked: Boolean(ranking.ranked),
      ranked_by: ranking.ranked_by ?? null,
      votes: Array.isArray(ranking.votes) ? ranking.votes : [],
      total_votes: Number(ranking.total_votes) || 0
    },
    themes: Array.isArray(item?.themes) ? item.themes.map(Number) : []
  }
}

function votingFrom(settings, fallback) {
  const voting = settings?.voting
  return voting && Number(voting.votes_per_user) > 0 && Number(voting.max_votes_per_place) > 0 ? voting : fallback
}

export function createEatGoMapPlaceExtrasStore() {
  let hydration = null
  return world.createStore({
    name: 'eatGoMapPlaceExtrasStore',
    defaultValue: { items: {}, themes: [], users: {}, voting: DEFAULT_VOTING, syncState: 'idle', error: '' },
    actions: {
      // 讀取全部標記；同時取得合作方使用者清單，用來把 user id 顯示成名字
      async hydrate(store) {
        if (hydration) return hydration
        if (store.get().syncState !== 'ready') store.set({ ...store.get(), syncState: 'loading', error: '' })
        hydration = (async () => {
          try {
            const [{ items, themes, settings }, users] = await Promise.all([listPlaceExtras(), listPartnerUsers().catch(() => [])])
            const nextItems = Object.fromEntries(items.map(item => [String(item.place_id), marksFromItem(item)]))
            const nextUsers = Object.fromEntries(users.map(user => [String(user.id), user]))
            store.set({
              ...store.get(),
              items: nextItems,
              themes,
              users: Object.keys(nextUsers).length ? nextUsers : store.get().users,
              voting: votingFrom(settings, store.get().voting),
              syncState: 'ready',
              error: ''
            })
            return true
          } catch (error) {
            store.set({ ...store.get(), syncState: store.get().syncState === 'ready' ? 'ready' : 'error', error: error?.message || '新店探索載入失敗' })
            return false
          }
        })().finally(() => { hydration = null })
        return hydration
      },
      // 切換自己對某間店的標記（推薦需帶推薦指數）；成功後以後端回傳的該店標記取代，不先做本機假更新
      async setMark(store, placeId, kind, enabled, level) {
        if (!PLACE_MARK_KINDS.includes(kind)) throw new Error('標記種類錯誤')
        const item = enabled ? await putPlaceMark(placeId, kind, level) : await deletePlaceMark(placeId, kind)
        store.set({ ...store.get(), items: { ...store.get().items, [String(placeId)]: marksFromItem(item) } })
        return item
      },
      // 加入或移出排行（加入限已打卡；移出限零票，由後端裁決）
      async setRanked(store, placeId, enabled) {
        const item = enabled ? await putPlaceRanking(placeId) : await deletePlaceRanking(placeId)
        store.set({ ...store.get(), items: { ...store.get().items, [String(placeId)]: marksFromItem(item) } })
        return item
      },
      // 新增主題（同名沿用既有），回傳主題物件並加入清單
      async createTheme(store, name) {
        const theme = await createTheme(name)
        if (theme && !store.get().themes.some(entry => entry.id === theme.id)) {
          store.set({ ...store.get(), themes: [...store.get().themes, theme] })
        }
        return theme
      },
      // 替店加上或拿掉主題
      async setPlaceTheme(store, placeId, themeId, enabled) {
        const item = enabled ? await putPlaceTheme(placeId, themeId) : await deletePlaceTheme(placeId, themeId)
        store.set({ ...store.get(), items: { ...store.get().items, [String(placeId)]: marksFromItem(item) } })
        return item
      },
      // 設定自己對某間店的票數（0 表示收回）；上限由後端依設定表檢查
      async setVotes(store, placeId, votes) {
        const payload = await putPlaceVotes(placeId, votes)
        store.set({
          ...store.get(),
          items: { ...store.get().items, [String(placeId)]: marksFromItem(payload?.item) },
          voting: votingFrom(payload?.settings, store.get().voting)
        })
        return payload?.item
      }
    }
  })
}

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
        if (!user) {
          store.clear()
          return null
        }
        const member = eatGoMapMembers.find(item => item.avatarCode === user.avatar_code)
        if (!member) throw new Error('登入使用者不在目前可選清單')
        store.set({ memberId: member.id, partnerUser: user })
        return user
      },
      async switchMember(store, memberId) {
        await revokePartnerToken()
        await store.selectMember(memberId)
      },
      // 跨模組需要合作方 API 時只經會員 Store 能力呼叫，不直接依賴 map-home 私有 API 檔案。
      async requestPartner(store, path, options = {}) {
        return requestPartnerApi(path, options)
      },
      // 自有 Worker 的 API 同樣只經此能力呼叫，其他模組不接觸登入憑證。
      async requestWorker(store, path, options = {}) {
        return requestWorker(path, options)
      }
    }
  })
}

export function createEatGoMapFavoriteStore() {
  // 主圖是短效的 API 投影，與要寫入 IndexedDB 的 Place 主紀錄分開。
  const coverReads = new Map()
  const coverWrites = new Set()
  const revisions = new Map()
  let revision = 0

  function applyCovers(store, places, started) {
    const covers = { ...store.get().covers }
    let changed = false
    for (const place of places) {
      const id = backendPlaceId(place)
      const cover = readCover(place)
      if (!id || cover === undefined || (revisions.get(id) || 0) > started || coverWrites.has(id)) continue
      if (covers[id]?.thumbnail_url === cover?.thumbnail_url && Object.hasOwn(covers, id)) continue
      covers[id] = cover
      changed = true
    }
    if (changed) store.set({ ...store.get(), covers })
  }

  function publishCover(store, id, cover) {
    revisions.set(id, ++revision)
    store.set({ ...store.get(), covers: { ...store.get().covers, [id]: cover } })
  }

  let hydrationPromise = null
  let allHydrationPromise = null
  let activeListFilters = {}
  const detailsRefreshes = new Map()
  // 本機收藏清單（IndexedDB 收藏的目錄）：後端 id → { fingerprint, complete }，由 IndexedDB 收藏紀錄建立；
  // 所有收藏寫入／刪除都經 writePlace／deletePlace，確保清單與 IndexedDB 一致，不另存一份表。
  const localInventory = new Map()
  let inventoryLoad = null
  // 本次開頁已送過補資料的收藏 id；後端沒有補上時不在同一次開頁內反覆送出
  const importedPlaceIds = new Set()

  async function loadInventory() {
    const entries = await world.iDB.list({ module: 'map-home', category: 'places' })
    localInventory.clear()
    for (const entry of entries) {
      if (!isBackendRecordKey(entry.id)) continue
      try {
        const item = normalizePlaceRecord(entry.data)
        localInventory.set(String(item.id), inventoryEntry(item))
      } catch { /* 格式不完整的紀錄不列入清單，下次同步會由後端資料重寫 */ }
    }
    return entries
  }

  function ensureInventory() {
    if (!inventoryLoad) inventoryLoad = loadInventory().catch(error => { inventoryLoad = null; throw error })
    return inventoryLoad
  }

  async function writePlace(item) {
    await world.iDB.save({ ...placeRecord(item.id), data: item })
    localInventory.set(String(item.id), inventoryEntry(item))
  }

  async function deletePlace(id) {
    await world.iDB.remove(placeRecord(id))
    localInventory.delete(String(id))
  }

  return world.createStore({
    name: 'eatGoMapFavoriteStore',
    defaultValue: { covers: {}, items: [], allItems: [], cachedItems: [], hydrated: false, syncState: 'loading', allSyncState: 'loading', refreshing: false, allRefreshing: false },
    actions: {
      async refreshCover(store, id) {
        if (!Number.isSafeInteger(id) || id <= 0 || coverWrites.has(id)) return
        if (coverReads.has(id)) return coverReads.get(id)
        const started = revision
        const token = getPartnerToken()
        const pending = fetchCover(id).then(cover => {
          if (getPartnerToken() === token && !coverWrites.has(id) && (revisions.get(id) || 0) <= started) {
            publishCover(store, id, cover)
          }
        }).finally(() => coverReads.delete(id))
        coverReads.set(id, pending)
        return pending
      },
      async changeCover(store, id, operation, uploadId) {
        const token = getPartnerToken()
        if (!token || !Number.isSafeInteger(id) || id <= 0 || !['save', 'delete'].includes(operation)) {
          throw new Error('請先確認登入和地點。')
        }
        if (coverWrites.has(id)) throw new Error('主圖處理中，請稍候。')
        coverWrites.add(id)
        revisions.set(id, ++revision)
        try {
          const deleting = operation === 'delete'
          const response = await (deleting ? deleteCover(id) : saveCover(id, uploadId))
          if (getPartnerToken() !== token) throw new Error()
          const data = response?.data ?? response
          let cover = deleting ? null : readCover(data?.place ?? data)
          if (!deleting && !cover) cover = await fetchCover(id)
          if (getPartnerToken() !== token || (!deleting && !cover)) throw new Error()
          publishCover(store, id, cover)
        } catch (error) {
          if (error.status >= 400 && error.status < 500 && error.status !== 408) {
            throw new Error('主圖操作失敗（HTTP ' + error.status + '），請確認權限或重新選圖。')
          }
          // 完成回應可能遺失，僅重新查詢，不自動重送 PUT 或 DELETE。
          if (getPartnerToken() === token) {
            try {
              const current = await fetchCover(id)
              if (getPartnerToken() === token) publishCover(store, id, current)
            } catch { /* 保留先前已確認的畫面 */ }
          }
          throw new Error('主圖操作結果尚未確認，請重新查看主圖後再操作。')
        } finally {
          revisions.set(id, ++revision)
          coverWrites.delete(id)
        }
      },
      async loadCached(store) {
        inventoryLoad = loadInventory().catch(error => { inventoryLoad = null; throw error })
        const entries = await inventoryLoad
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
            const started = revision
            const { items: remoteFavorites } = await listFavorites()
            await ensureInventory()
            const current = store.get()
            const { items, changed } = await mergeRemotePlaces(remoteFavorites, knownPlaceMap(current), localInventory)
            // 完整清單是全部收藏：本機有、後端沒有的（已被刪除）一併移除；本機沒有或內容不同的寫入
            const remoteIds = new Set(items.map(item => String(item.id)))
            const removed = [...localInventory.keys()].filter(id => !remoteIds.has(id))
            await Promise.all([...changed.map(writePlace), ...removed.map(deletePlace)])
            applyCovers(store, remoteFavorites, started)
            if (background && samePlaceList(items, current.allItems)) {
              store.set({ ...store.get(), allRefreshing: false })
              return true
            }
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
            const started = revision
            const { items: remoteFavorites, meta, links } = await listFavorites(activeListFilters)
            await ensureInventory()
            const current = store.get()
            const { items, changed } = await mergeRemotePlaces(remoteFavorites, knownPlaceMap(current), localInventory)
            // 附近清單只是部分收藏，只寫入缺少或變動的紀錄，不據此刪除
            await Promise.all(changed.map(writePlace))
            applyCovers(store, remoteFavorites, started)
            if (background && samePlaceList(items, current.items)) {
              store.set({ ...store.get(), refreshing: false })
              return true
            }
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
        await writePlace(item)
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
        const persisted = await store.persistPlace(normalizePlaceRecord(remote, { ...existing, google_details: details }))
        // 收藏成功後立即把 Google 名稱、地址、電話與座標送給後端補齊，讓另一位使用者與附近查詢可用；
        // 失敗不影響收藏本身，之後完整同步會由 backfillPlaceDetails 補送
        importedPlaceIds.add(persisted.id)
        void importFavoritePlaces([placeImportPayload(persisted)]).catch(() => importedPlaceIds.delete(persisted.id))
        return persisted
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
        await deletePlace(id)
        publishCover(store, id, null)
        store.set({ ...store.get(), items: store.get().items.filter(item => item.id !== id), allItems: store.get().allItems.filter(item => item.id !== id), cachedItems: store.get().cachedItems.filter(item => item.id !== id), syncState: 'ready' })
      },
      // 後端缺經緯度、但本機已有完整 Google 資料的收藏，批次送 POST /place-imports 補齊（單批最多 500 筆）。
      // 後端只補 null 欄位，不會覆蓋任何一方已編輯的內容；回傳送出的筆數。
      async backfillPlaceDetails(store) {
        const targets = store.get().allItems.filter(item => (item.latitude == null || item.longitude == null) &&
          hasCompleteDetails(item.google_details) && !importedPlaceIds.has(item.id)).slice(0, 500)
        if (!targets.length) return 0
        targets.forEach(item => importedPlaceIds.add(item.id))
        await importFavoritePlaces(targets.map(placeImportPayload))
        return targets.length
      },
      // 讀取全部共同打卡（不帶篩選），供其他模組經 Container 取得評分資料；不寫入 Store，呼叫端自行處理失敗
      listAllCheckIns() {
        return listCheckIns()
      },
      // 依本機清單列出資料不齊、且查詢失敗未達 2 次的收藏，供頁面排隊補查 Google 地點資料
      incompletePlaces(store) {
        return store.get().allItems.filter(item => {
          const entry = localInventory.get(String(item.id))
          return entry && !entry.complete && Number(item.google_details?.refresh_failures || 0) < 2
        })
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
