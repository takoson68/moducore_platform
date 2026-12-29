<script setup>
import { useAvatars } from '../../../components/useAvatars.js'
import RatingAvatar from '../../../components/RatingAvatar.vue'
import MemberAvatar from '../../../components/MemberAvatar.vue'
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import world from '@/world.js'
import AvatarEditor from '../components/AvatarEditor.vue'
import CoverThumbnail from '../components/CoverThumbnail.vue'
import CheckInPhotos from '../components/CheckInPhotos.vue'
import PhotoPicker from '../components/PhotoPicker.vue'
import { useCommentReceipts } from '../components/useCommentReceipts.js'
import UiSlot from '@/components/UiSlot.vue'
import WebCollection from '../components/WebCollection.vue'
import BottomNav from '../../../layout/BottomNav.vue'
import foodMarker from '../assets/markers/food.svg'
import foodDoneMarker from '../assets/markers/food-done.svg'
import spotMarker from '../assets/markers/spot.svg'
import spotDoneMarker from '../assets/markers/spot-done.svg'
import { eatGoMapMembers, MAP_DISTANCE_OPTIONS_KM as DISTANCE_OPTIONS_KM, MAP_MODE_SEQUENCE } from '../store.js'
import { fetchPlaceSuggestions } from '../placeSearch.js'
import { distanceMeters, placeCoordinates, withinRadius } from '../favoriteDistance.js'
import { getPartnerToken } from '../api/partnerApi.js'
import {
  createCheckIn,
  createPlaceComment,
  deleteCheckIn,
  deletePlaceComment,
  listCheckIns,
  listPlaceComments,
  listUnreadPlaces,
  updateCheckIn,
  updatePlaceComment
} from '../api/activityApi.js'

const favoriteStore = world.store('eatGoMapFavoriteStore')
const webLinkStore = world.store('eatGoMapWebLinkStore')
const memberStore = world.store('eatGoMapMemberStore')
const placeExtrasStore = world.store('eatGoMapPlaceExtrasStore')
const mapHost = world.store('eatGoMapMapHostStore')
const avatars = useAvatars()
const memberDialog = ref(null)
// 選擇後先顯示頭像；寫入仍須等待合作方確認。
const selectingMember = ref(null)
const activeMember = computed(() => eatGoMapMembers.find(member => member.id === (selectingMember.value || memberStore.state.memberId)))
const activePartnerUser = computed(() => memberStore.state.partnerUser || null)

const IdbBox = world.iDB.Box
const indexedDbBackupUrl = '/api/idb-backups'
const indexedDbBackupToken = computed(() => activeMember.value ? getPartnerToken() : '')
const releaseVersionLabel = import.meta.env.VITE_RELEASE_VERSION
  ? `v${import.meta.env.VITE_RELEASE_VERSION}`
  : '本機版'
const reopenMemberPickerKey = 'eatGoMap:reopen-member-picker'
const refreshQueryKey = '_egm_refresh'

function openMemberPicker() {
  memberDialog.value.showModal()
}

function reloadForMemberPicker() {
  window.sessionStorage.setItem(reopenMemberPickerKey, '1')
  // 重新取得入口 HTML，讓瀏覽器依新版檔名載入對應程式與樣式。
  const target = new URL(window.location.href)
  target.searchParams.set(refreshQueryKey, String(Date.now()))
  window.location.replace(target.href)
}

async function selectMember(memberId, renew = false) {
  if (selectingMember.value) return
  memberDialog.value.close()
  if (!renew && activeMember.value?.id === memberId && getPartnerToken() && webLinkStore.state.status !== 'reselect') {
    if (!favoriteSessionReady.value) void restoreFavoriteSession()
    return
  }
  selectingMember.value = memberId
  mapHost.beginSession()
  sessionGeneration++
  resetComments()
  commentToken = ''
  window.clearTimeout(sessionRetryTimer)
  stopFavoriteForegroundSync()
  clearFavoriteRetry()
  favoriteSessionReady.value = false
  sessionWaiting.value = true
  retrying.value = false
  try {
    if (getPartnerToken()) await memberStore.switchMember(memberId)
    else await memberStore.selectMember(memberId)
    if (!favoritePageMounted) return
    selectingMember.value = null
    void avatars.refresh()
    finishFavoriteLogin('login')
    if (!googleMap && !mapInitializationPromise) void initializeMap()
    else if (googleMap) void locateCurrentPosition()
  } catch (error) {
    if (!favoritePageMounted) return
    sessionWaiting.value = false
    showLocationMessage(error?.message || '登入失敗，請稍後再試。')
    if (!favoriteSessionReady.value) openMemberPicker()
  } finally {
    selectingMember.value = null
    if (favoritePageMounted) mapHost.endSession()
  }
}
// 地圖分類篩選：all（美食／景點）→ food → attraction 循環切換，預設全部顯示。
const MAP_MODE_LABELS = { all: '美食／景點', food: '美食', attraction: '景點' }
// 地圖分類與半徑由偏好 Store 保存（localStorage），讀回的值不合法時回到預設
const mapPreferenceStore = world.store('eatGoMapMapPreferenceStore')
const textSize = computed(() => ['small', 'large'].includes(mapPreferenceStore.state.textSize) ? mapPreferenceStore.state.textSize : 'standard')
const activeMode = computed({
  get: () => MAP_MODE_SEQUENCE.includes(mapPreferenceStore.state.mapMode) ? mapPreferenceStore.state.mapMode : 'all',
  set: mode => mapPreferenceStore.setMapMode(mode)
})
const route = useRoute()
const router = useRouter()
const activeTab = ref(route.path === '/favorites' ? 'favorites' : 'map')
// 地圖與收藏由 map-home 自有路由切換；其他模組的導覽由路由 metadata 提供，這裡不假設其存在。
watch(() => route.path, path => {
  activeTab.value = path === '/favorites' ? 'favorites' : 'map'
  if (activeTab.value !== 'map') closeSearchSuggestions()
  if (activeTab.value === 'favorites') {
    stopFavoriteForegroundSync()
    if (!currentCoordinates.value) void loadLastFavoriteLocation()
    void prefetchFavoriteLocation()
  } else if (favoriteSessionReady.value) {
    startFavoriteForegroundSync()
    void synchronizeFavorites('route')
  }
})
// 其他模組可用路由帶入搜尋關鍵字（q）與返回路徑（return），例如日誌補打卡找不到收藏時。
// return 只接受站內且存在的路由，避免被帶往外部網址。
const returnPath = computed(() => {
  const target = route.query.return
  if (typeof target !== 'string' || !target.startsWith('/') || target.startsWith('//')) return null
  return router.resolve(target).matched.length ? target : null
})
function applyRouteSearch() {
  const keyword = typeof route.query.q === 'string' ? route.query.q.trim() : ''
  if (!keyword || activeTab.value !== 'map') return
  searchQuery.value = keyword
  updateSearchSuggestions()
}
// 新店探索／推薦標記：資料來自我們的 Worker（eatGoMapPlaceExtrasStore），本人標記由後端依 token 判定
const MARK_LABELS = { want: '想去', recommend: '推薦' }
const markSaving = ref('')
const markMessage = ref('')
const currentPartnerUserId = computed(() => Number(memberStore.state.partnerUser?.id) || null)
function placeMarks(placeId) {
  return placeExtrasStore.state.items[String(placeId)] || { want: [], recommend: [] }
}
function markUserName(userId) {
  const user = placeExtrasStore.state.users[String(userId)]
  return user?.display_name || (userId === currentPartnerUserId.value ? memberStore.state.partnerUser?.display_name : '') || '成員'
}
function hasMyMark(placeId, kind) {
  return placeMarks(placeId)[kind].some(mark => mark.user_id === currentPartnerUserId.value)
}
// 卡片上的標記摘要，例如「Tako 想吃 · Julie 推薦」
// 推薦指數：彈窗由高到低列出；既有推薦未設定時視為「可以去」
const RECOMMEND_LEVELS = [
  { level: 3, label: '必須去' },
  { level: 2, label: '跟你說要去' },
  { level: 1, label: '可以去' }
]
function recommendLevelLabel(level) {
  return RECOMMEND_LEVELS.find(option => option.level === Number(level))?.label || '可以去'
}
function myRecommendLevel(placeId) {
  return placeMarks(placeId).recommend.find(mark => mark.user_id === currentPartnerUserId.value)?.level || null
}
// 推薦以「誰 + 指數」呈現，例如「Tako 必須去・Julie 可以去」
function recommendText(marks) {
  return marks.map(mark => `${markUserName(mark.user_id)} ${recommendLevelLabel(mark.level)}`).join('・')
}
function markSummary(placeId) {
  const marks = placeMarks(placeId)
  const parts = []
  if (marks.want.length) parts.push(`${marks.want.map(mark => markUserName(mark.user_id)).join('、')} ${MARK_LABELS.want}`)
  if (marks.recommend.length) parts.push(`推薦：${recommendText(marks.recommend)}`)
  return parts.join(' · ')
}
function canWriteFavorites() {
  if (favoriteSessionReady.value) return true
  showLocationMessage('正在確認登入，請稍後再操作。')
  return false
}

async function saveMark(place, kind, enabled, level) {
  if (!canWriteFavorites()) return
  if (markSaving.value) return
  markSaving.value = kind
  markMessage.value = ''
  try {
    await placeExtrasStore.setMark(place.id, kind, enabled, level)
  } catch (error) {
    markMessage.value = error?.message || '標記失敗，請稍後再試。'
  } finally {
    markSaving.value = ''
  }
}
// 新店探索直接切換；推薦改由彈窗選擇指數
const isRecommendPickerOpen = ref(false)
function toggleMark(place, kind) {
  if (kind === 'recommend') {
    isRecommendPickerOpen.value = true
    return
  }
  void saveMark(place, kind, !hasMyMark(place.id, kind))
}
// 點選指數或取消後立即存檔並關閉彈窗
function chooseRecommendLevel(place, level) {
  isRecommendPickerOpen.value = false
  void saveMark(place, 'recommend', level !== null, level ?? undefined)
}

// 新店探索面板（地圖左下角入口），包含新店探索與推薦：
// - 新店探索：我標記想去（kind=want）的店；我在標記之後留下有評分的打卡即收起
// - 推薦：兩人共用的候選清單（kind=recommend，含自己推薦的），用來挑一間去吃；推薦之後任何人留下有評分的打卡即收起
// 「吃過」以有評分的打卡為準（只打卡沒評分不算）；資料保留在後端，只控制顯示。
const isWishlistOpen = ref(false)
const wishlistTab = ref('explore')
const isUnreadOpen = ref(false)
let unreadTimer
let readRefreshTimer
const unreadPlaces = ref([])
const unreadCount = ref(null)
const unreadError = ref('')
const unreadLoading = ref(false)
let unreadVersion = 0
let commentToken = ''
function currentCommentSession() {
  return favoritePageMounted && favoriteSessionReady.value && !!commentToken && commentToken === getPartnerToken()
}

function toggleUnread() {
  isWishlistOpen.value = false
  isUnreadOpen.value = !isUnreadOpen.value
  if (isUnreadOpen.value && favoriteSessionReady.value && !unreadLoading.value) void refreshUnread()
}

async function refreshUnread() {
  window.clearTimeout(readRefreshTimer)
  if (!currentCommentSession()) {
    unreadError.value = '請重新整理並確認登入身分。'
    return
  }
  const version = ++unreadVersion
  unreadLoading.value = true
  unreadError.value = ''
  try {
    const { data, meta } = await listUnreadPlaces()
    if (version !== unreadVersion || !currentCommentSession()) return
    unreadPlaces.value = data
    unreadCount.value = meta.unread_place_count
    // 桌面徽章以未讀則數計算，與地圖按鈕的地點數不同。
    if (world.hasStore('eatGoMapNotificationStore')) {
      world.store('eatGoMapNotificationStore').setCount('comments', data.reduce((total, row) => total + Number(row.unread_count), 0))
    }
  } catch (error) {
    if (version !== unreadVersion || !currentCommentSession()) return
    unreadError.value = error.message
    unreadCount.value = null
  } finally {
    if (version === unreadVersion) unreadLoading.value = false
  }
}
const showEatenWishlist = ref(false)
const wishlistCheckIns = ref([])
function visitedTime(checkIn) {
  const time = Date.parse(`${checkIn?.visited_date}T${checkIn?.visited_time || '23:59:59'}`)
  return Number.isFinite(time) ? time : null
}
function isMyRatedCheckIn(checkIn) {
  return Number(checkIn?.user?.id) === currentPartnerUserId.value &&
    checkIn?.personal_rating !== null && checkIn?.personal_rating !== undefined
}
function isRatedCheckIn(checkIn) {
  return checkIn?.personal_rating !== null && checkIn?.personal_rating !== undefined
}
// onlyMe：新店探索只看本人；推薦是共用清單，看任何人
function ratedVisitAfter(placeId, markedAt, onlyMe) {
  return markedAt !== null && wishlistCheckIns.value.some(checkIn =>
    String(checkIn?.place?.id ?? checkIn?.place_id) === placeId &&
    (onlyMe ? isMyRatedCheckIn(checkIn) : isRatedCheckIn(checkIn)) &&
    (visitedTime(checkIn) ?? 0) > markedAt)
}
function wishlistRowsFor(tab) {
  const favorites = new Map([...favoriteStore.state.cachedItems, ...favoriteStore.state.allItems].map(item => [String(item.id), item]))
  const me = currentPartnerUserId.value
  return Object.entries(placeExtrasStore.state.items)
    .map(([placeId, marks]) => {
      const item = favorites.get(placeId)
      // 新店探索只放本人沒吃過的店：本人在此店有任何評分打卡就完全不列出（不提供切換顯示）
      if (tab === 'explore' && wishlistCheckIns.value.some(checkIn =>
        String(checkIn?.place?.id ?? checkIn?.place_id) === placeId && isMyRatedCheckIn(checkIn))) return null
      const relevant = tab === 'explore'
        ? marks.want.filter(mark => mark.user_id === me)
        : marks.recommend
      if (!item || !relevant.length) return null
      const times = relevant.map(mark => Date.parse(mark.created_at)).filter(Number.isFinite)
      const markedAt = times.length ? Math.min(...times) : null
      const [place] = displayFavorites([item])
      const topLevel = tab === 'explore' ? 0 : Math.max(...relevant.map(mark => Number(mark.level) || 1))
      // 推薦列最前面顯示推薦人頭像（依推薦先後，最多兩位）
      const avatars = tab === 'explore' ? [] : relevant.slice(0, 2).map(mark => ({
        userId: mark.user_id,
        name: markUserName(mark.user_id),
        user: { id: mark.user_id }
      }))
      return place ? { place, eaten: ratedVisitAfter(placeId, markedAt, tab === 'explore'), markedAt, topLevel, avatars, note: tab === 'explore' ? '想去' : recommendText(relevant) } : null
    })
    .filter(Boolean)
    // 推薦依最高指數排序（必須去在前），同指數或新店探索依標記時間由新到舊
    .sort((a, b) => b.topLevel - a.topLevel || (b.markedAt || 0) - (a.markedAt || 0))
}
const wishlistRows = computed(() => wishlistRowsFor(wishlistTab.value))
const visibleWishlistRows = computed(() => wishlistRows.value.filter(row => showEatenWishlist.value || !row.eaten))
const eatenWishlistCount = computed(() => wishlistRows.value.filter(row => row.eaten).length)
const wishlistTabCounts = computed(() => ({
  explore: wishlistRowsFor('explore').filter(row => !row.eaten).length,
  recommended: wishlistRowsFor('recommended').filter(row => !row.eaten).length
}))
async function toggleWishlist() {
  isUnreadOpen.value = false
  isWishlistOpen.value = !isWishlistOpen.value
  if (!isWishlistOpen.value) return
  void placeExtrasStore.hydrate()
  wishlistCheckIns.value = await listCheckIns().catch(() => wishlistCheckIns.value)
}
// 新店探索只收本人沒吃過（沒有評分過）的店；卡片依已讀取的打卡紀錄停用加入按鈕（後端仍會再檢查）
const iCheckedInSelected = computed(() => selectedCheckIns.value.some(isMyRatedCheckIn))
// 本人評分過的店不顯示「新店探索」按鈕；打卡紀錄讀取完成前也先不顯示，避免判斷前誤按
const visibleMarkKinds = computed(() => activityLoading.value || iCheckedInSelected.value ? ['recommend'] : ['want', 'recommend'])
function selectWishlistPlace(place) {
  isWishlistOpen.value = false
  void selectFavoritePlace(place)
}
async function selectUnreadPlace(row) {
  const version = unreadVersion
  const find = () => allFavorites.value.find(place => place.id === row.place_id)
  if (!find()) await favoriteStore.hydrateAll()
  if (version !== unreadVersion || !currentCommentSession() || activeTab.value !== 'map' || !isUnreadOpen.value) return
  const place = find()
  if (!place) {
    unreadError.value = '暫時找不到這個收藏，請重新載入。'
    return
  }
  isUnreadOpen.value = false
  void selectFavoritePlace(place, { initialTab: 'comments' })
}

// 主題：使用者自行新增的分類（火鍋、小吃…），存於我們的 Worker；一間店可有多個主題
const isThemePickerOpen = ref(false)
const newThemeName = ref('')
const themeSaving = ref(false)
const themeMessage = ref('')
function placeThemes(placeId) {
  const ids = placeExtrasStore.state.items[String(placeId)]?.themes || []
  return ids.map(id => placeExtrasStore.state.themes.find(theme => theme.id === id)).filter(Boolean)
}
function availableThemes(placeId) {
  const used = new Set(placeExtrasStore.state.items[String(placeId)]?.themes || [])
  return placeExtrasStore.state.themes.filter(theme => !used.has(theme.id))
}
async function runThemeAction(action) {
  if (!canWriteFavorites()) return
  if (themeSaving.value) return
  themeSaving.value = true
  themeMessage.value = ''
  try {
    await action()
  } catch (error) {
    themeMessage.value = error?.message || '主題更新失敗，請稍後再試。'
  } finally {
    themeSaving.value = false
  }
}
function toggleThemePicker() {
  isThemePickerOpen.value = !isThemePickerOpen.value
  themeMessage.value = ''
  if (isThemePickerOpen.value) void placeExtrasStore.hydrate()
}
function addThemeToPlace(place, theme) {
  void runThemeAction(() => placeExtrasStore.setPlaceTheme(place.id, theme.id, true))
}
function removeThemeFromPlace(place, theme) {
  void runThemeAction(() => placeExtrasStore.setPlaceTheme(place.id, theme.id, false))
}
// 新增主題後直接套用到目前這間店；同名主題由後端沿用既有的
function createAndAddTheme(place) {
  const name = newThemeName.value.trim()
  if (!name) return
  void runThemeAction(async () => {
    const theme = await placeExtrasStore.createTheme(name)
    await placeExtrasStore.setPlaceTheme(place.id, theme.id, true)
    newThemeName.value = ''
  })
}

// 其他模組可用 place 參數（後端 Place id）要求開啟某間收藏的卡片，例如排行頁點選店家。
// 收藏資料與地圖就緒後開啟一次，再移除參數，避免返回時重複開啟。
function applyRoutePlace() {
  const placeId = Number(route.query.place)
  if (!Number.isInteger(placeId) || placeId <= 0 || activeTab.value !== 'map' || mapState.value !== 'ready') return
  const state = favoriteStore.state
  const item = [...state.items, ...state.allItems, ...state.cachedItems].find(entry => entry.id === placeId)
  if (!item) return
  const [place] = displayFavorites([item])
  if (!place) return
  const { place: _place, ...query } = route.query
  void router.replace({ query })
  void selectFavoritePlace(place)
}
// 收藏清單晚於地圖載入時（例如後端冷啟動），資料到齊後再嘗試開啟
watch(() => [route.query.place, favoriteStore.state.items, favoriteStore.state.allItems, favoriteStore.state.cachedItems], applyRoutePlace)
function goBackToReturnPath() {
  if (returnPath.value) router.push(returnPath.value)
}
// 地圖附近收藏半徑（公里）；以下拉選單選擇，選項較多時不必反覆點選循環
const showAllFavorites = computed(() => mapPreferenceStore.state.showAllFavorites === true)
const selectedDistanceKm = computed({
  get: () => DISTANCE_OPTIONS_KM.includes(mapPreferenceStore.state.radiusKm) ? mapPreferenceStore.state.radiusKm : 1,
  set: km => mapPreferenceStore.setRadiusKm(km)
})
const distance = computed(() => showAllFavorites.value ? '全部' : `${selectedDistanceKm.value} 公里`)
const currentCoordinates = ref(null)
const favoriteLocationState = ref('loading')
const favoriteLocationSource = ref('none')
const isRefreshingFavorites = ref(false)
const searchedFavoriteCategory = ref('food')
const selectedPlaceId = ref(null)
const selectedMapPoi = ref(null)
const mapElement = ref(null)
const mapState = ref('loading')
const mapMessage = ref('正在連接 Google 地圖…')
const isLocating = ref(false)
const locationMessage = ref('')
const searchQuery = ref('')
const googleSuggestions = ref([])
const favoriteKeyword = ref('')
const searchSuggestions = computed(() => {
  const keyword = favoriteKeyword.value
  if (!keyword) return googleSuggestions.value
  const matches = allFavorites.value.filter(place =>
    [place.displayName, place.displayAddress, place.google_details?.name, place.google_details?.address]
      .some(text => text?.toLowerCase().includes(keyword))
  )
  const ids = new Set(matches.map(favoritePlaceId))
  return [
    ...matches.map(place => ({ place, text: [place.displayName, place.displayAddress].filter(Boolean).join(' · ') })),
    ...googleSuggestions.value.filter(item => !ids.has(item.prediction.placeId))
  ]
})
const isSearching = ref(false)
const searchMessage = ref('')
const searchedPlace = ref(null)
const selectedFavoriteId = ref(null)
// 切換店家時收起主題選單
watch(selectedFavoriteId, () => {
  isRecommendPickerOpen.value = false
  isThemePickerOpen.value = false
  newThemeName.value = ''
  themeMessage.value = ''
})
const favoriteDetailTab = ref('comments')
const isCreatingCheckIn = ref(false)
const editingCheckInId = ref(null)
const commentDraft = ref('')
const editingCommentId = ref(null)
const checkInDraft = ref({ mode: 'realtime', visitedDate: '', visitedTime: '', timezone: 'UTC', rating: '', comment: '' })
const commentsByPlace = ref({})
const checkInsByPlace = ref({})
const activityLoading = ref(false)
const activitySaving = ref(false)
const activityError = ref('')
const isSavingFavorite = ref(false)
const loadingFavoriteIds = ref(new Set())
const editingFavoriteId = ref(null)
const editFavoriteName = ref('')
const editFavoriteAddress = ref('')
const editFavoritePhone = ref('')
const editFavoriteNote = ref('')
const editFavoriteCategory = ref('food')
const favoriteListTab = ref(showAllFavorites.value ? 'all' : 'nearby')
const favoritePage = ref(1)
const favoriteCacheReady = ref(false)
let sessionGeneration = 0
let restoringSession = false
let sessionRetryTimer
let sessionFailures = 0
const sessionWaiting = ref(false)
const retrying = ref(false)
const syncNotice = computed(() => {
  const status = retrying.value ? '連線暫時中斷，會自動重試' : '正在連線'
  return status + (favoriteCacheReady.value && favoriteStore.state.cachedItems.length
    ? '，先顯示這台裝置的收藏快照。' : '，等待載入收藏。')
})
let favoriteLocationPromise
const favoriteSessionReady = ref(false)
let favoritePageMounted = false
let favoriteForegroundTimer
let favoriteRetryTimer
let favoriteLocationWatchId = null
let lastFavoriteSyncAt = 0
let lastFavoriteSyncCoordinates = null
let favoriteSyncFailures = 0
let lastMovementSyncAt = 0

// 收藏同步頻率：兩位使用者的收藏變動不頻繁，前景定時與回前景同步放寬，降低 API 呼叫次數
const FAVORITE_FOREGROUND_STALE_MS = 5 * 60 * 1000
const FAVORITE_FOREGROUND_INTERVAL_MS = 10 * 60 * 1000
const FAVORITE_MOVE_THRESHOLD_METERS = 400
// 移動同步只更新附近清單，且兩次之間至少間隔 2 分鐘，避免開車或搭車時連續呼叫
const FAVORITE_MOVE_COOLDOWN_MS = 2 * 60 * 1000
const FAVORITE_RETRY_DELAYS_MS = [5, 10, 20].map(minutes => minutes * 60 * 1000)

function favoritePlaceId(item) {
  const id = item?.google_place_id || item?.googlePlaceId || item?.placeId
  return typeof id === 'string' && id.trim() ? id.trim() : null
}

function brandMarkerAsset(category, done = false) {
  if (isSpotCategory(category)) return done ? spotDoneMarker : spotMarker
  return done ? foodDoneMarker : foodMarker
}

function isSpotCategory(category) {
  return category === 'attraction' || category === 'travel' || category === 'poi'
}

function matchesMapMode(category) {
  if (activeMode.value === 'all') return true
  return activeMode.value === 'attraction' ? isSpotCategory(category) : !isSpotCategory(category)
}

function markerAssetForPlace(place) {
  return brandMarkerAsset(place?.kind || place?.category, place?.status === '已打卡' || Number(place?.check_ins_count) > 0)
}

function favoriteListMarker(place) {
  if (editingFavoriteId.value === place?.id) return brandMarkerAsset(editFavoriteCategory.value, Number(place?.check_ins_count) > 0)
  return markerAssetForPlace(place)
}

function createBrandMarkerContent(category, done = false) {
  const image = document.createElement('img')
  image.className = 'brand-map-marker'
  image.src = brandMarkerAsset(category, done)
  image.alt = ''
  image.setAttribute('aria-hidden', 'true')
  return image
}

const savedPlaceIds = computed(() => new Set(allFavorites.value.map(favoritePlaceId).filter(Boolean)))
function displayFavorites(items) {
  return items
  .filter(item => favoritePlaceId(item))
  .map(item => {
    const details = item.google_details || {}
    return {
      ...item,
      displayName: item.custom_name || details.name || `已收藏地點 ${item.google_place_id.slice(0, 8)}`,
      displayAddress: item.custom_address || details.address,
      phone: item.custom_phone || details.phone,
      coordinates: placeCoordinates(item),
      personalNote: item.custom_note,
      detailsFetchedAt: details.fetched_at,
      detailsRefreshFailures: details.refresh_failures,
      detailsRefreshError: details.refresh_error,
      kind: item.category === 'attraction' ? 'poi' : 'search'
    }
  })
}
// 後端清單尚未回應時，地圖先使用本機最後一次成功同步的收藏快照。
// 快照只供顯示；後端一旦完成同步，立即切回正式清單。
// 背景同步由 Store 保持 syncState 為 ready 並沿用現有清單，這裡不需另外保留舊資料。
const allFavorites = computed(() => displayFavorites(
  favoriteStore.state.allSyncState === 'ready'
    ? favoriteStore.state.allItems
    : favoriteCacheReady.value ? favoriteStore.state.cachedItems : []
))
const savedPlaces = computed(() => showAllFavorites.value ? allFavorites.value : displayFavorites(
  favoriteStore.state.syncState === 'ready'
    ? favoriteStore.state.items
    : favoriteCacheReady.value
      ? favoriteStore.state.cachedItems
      : []
))
const favoriteListItems = computed(() => {
  const all = favoriteListTab.value === 'all'
  const backendState = all ? favoriteStore.state.allSyncState : favoriteStore.state.syncState
  const backendItems = all ? favoriteStore.state.allItems : favoriteStore.state.items
  if (backendState === 'ready') return displayFavorites(backendItems)
  if (!favoriteCacheReady.value) return []
  const cached = favoriteStore.state.cachedItems
  return displayFavorites(all ? cached : cached.filter(item => withinRadius(item, currentCoordinates.value, selectedRadiusMeters())))
})
const favoriteListState = computed(() => !favoriteSessionReady.value ? 'loading' : favoriteListTab.value === 'all' ? favoriteStore.state.allSyncState : favoriteStore.state.syncState)
// 收藏列表每頁顯示筆數選項；預設 20 筆。
const FAVORITE_PAGE_SIZE_OPTIONS = [10, 20, 30]
const favoritePageSize = ref(20)
const favoriteListPageCount = computed(() => Math.max(1, Math.ceil(favoriteListItems.value.length / favoritePageSize.value)))
const visibleFavoriteList = computed(() => favoriteListItems.value.slice((favoritePage.value - 1) * favoritePageSize.value, favoritePage.value * favoritePageSize.value))
watch([favoriteListTab, favoriteListItems, favoritePageSize], () => { favoritePage.value = 1 })
const favoritesPageElement = ref(null)
// 網路收集前往地圖再返回時，沿用篩選並回到原本位置。
const newWebView = () => ({ selectedCreator: '', dateOrder: 'newest', selectedTag: '', selectedLevel: '' })
const webView = reactive(newWebView())
let webScrollTop = 0
watch(() => activeMember.value?.id, () => {
  Object.assign(webView, newWebView())
  webScrollTop = 0
})
watch(activeTab, async (tab, previous) => {
  if (favoriteListTab.value !== 'web') return
  if (previous === 'favorites') webScrollTop = favoritesPageElement.value?.scrollTop || 0
  if (tab !== 'favorites') return
  await nextTick()
  favoritesPageElement.value?.scrollTo({ top: webScrollTop })
})
function showLinkedPlace(placeId) {
  void router.push({ path: '/', query: { place: placeId } })
}
// 換頁後讓收藏列表捲回最上方，避免停在上一頁的底部位置。
watch(favoritePage, () => {
  favoritesPageElement.value?.scrollTo({ top: 0 })
}, { flush: 'post' })

let googleMap
let mapInitializationPromise
let googleMarkers = []
let CurrentLocationMarker
let currentLocationMarker
let locationMessageTimer
let viewportMeta
let originalViewportContent
const placesReady = ref(false)
let AutocompleteSuggestion
let AutocompleteSessionToken
let Place
let autocompleteSessionToken
let autocompleteTimer
let autocompleteRequestId = 0
let searchMarker
let SearchMarkerElement
let favoriteMarkers = []
let mapPoiClickListener
let favoriteDetailsQueueRunning = false

const mapCenter = { lat: 25.0641, lng: 121.5336 }
const PLACE_DETAILS_TIMEOUT_MS = 15_000

const places = [
  {
    id: 'namba-ramen',
    name: '難波拉麵店',
    kind: 'food',
    icon: '餐',
    position: { left: '47%', top: '55%' },
    owner: '阿宇收藏',
    status: '尚未打卡',
    detail: '濃郁雞白湯與現做叉燒',
    coordinates: { lat: 34.6672, lng: 135.5018 },
    tone: 'coral'
  },
  {
    id: 'takoyaki',
    name: '道頓堀章魚燒',
    kind: 'food',
    icon: '食',
    position: { left: '20%', top: '36%' },
    owner: '小林收藏',
    status: '已打卡',
    detail: '外酥內軟的在地人氣小吃',
    coordinates: { lat: 34.6688, lng: 135.5014 },
    tone: 'coral'
  },
  {
    id: 'osaka-castle',
    name: '大阪城',
    kind: 'travel',
    icon: '景',
    position: { left: '79%', top: '20%' },
    owner: '共同收藏',
    status: '想去看看',
    detail: '天守閣與公園散步路線',
    coordinates: { lat: 34.6873, lng: 135.5262 },
    tone: 'teal'
  },
  {
    id: 'hozenji',
    name: '法善寺',
    kind: 'travel',
    icon: '景',
    position: { left: '76%', top: '48%' },
    owner: '阿宇收藏',
    status: '已打卡',
    detail: '藏在巷弄裡的靜謐寺院',
    coordinates: { lat: 34.6685, lng: 135.5071 },
    tone: 'teal'
  },
  {
    id: 'namba-shrine',
    name: '難波八阪神社',
    kind: 'travel',
    icon: '景',
    position: { left: '17%', top: '70%' },
    owner: '小林收藏',
    status: '尚未打卡',
    detail: '巨大獅子殿是代表性景觀',
    coordinates: { lat: 34.6628, lng: 135.4959 },
    tone: 'teal'
  }
]

const visiblePlaces = computed(() => places.filter(place => matchesMapMode(place.kind)))
const mapModeIcon = computed(() => {
  if (activeMode.value === 'food') return foodMarker
  if (activeMode.value === 'attraction') return spotMarker
  return '/eatgomap-icon.svg'
})
// 新收藏的預設分類跟隨目前篩選；全部顯示時預設美食。
function defaultFavoriteCategory() {
  return activeMode.value === 'attraction' ? 'attraction' : 'food'
}

const selectedPlace = computed(() => {
  return places.find(place => place.id === selectedPlaceId.value) || null
})
// 選取的收藏優先取附近清單；從排行頁等外部帶入、不在目前半徑內的店，改由完整清單取得
const selectedFavorite = computed(() => savedPlaces.value.find(place => place.id === selectedFavoriteId.value) ||
  displayFavorites([...favoriteStore.state.cachedItems, ...favoriteStore.state.allItems].filter(item => item.id === selectedFavoriteId.value))[0] || null)
const unreadRows = computed(() => {
  const names = new Map(allFavorites.value.map(place => [place.id, place.displayName]))
  return unreadPlaces.value.map(row => ({
    ...row, name: row.place_name || names.get(row.place_id) || '收藏地點'
  }))
})
let activityVersion = 0
function resetComments() {
  isUnreadOpen.value = false
  unreadVersion++
  activityVersion++
  unreadCount.value = null
  unreadPlaces.value = []
  unreadError.value = ''
  unreadLoading.value = false
  commentsByPlace.value = {}
  activityLoading.value = false
  commentDraft.value = ''
  editingCommentId.value = null
  isWishlistOpen.value = false
  closePlaceCard()
}
function checkCommentSession() {
  if (commentToken && commentToken !== getPartnerToken()) {
    resetComments()
    commentToken = ''
    showLocationMessage('登入身分已變更，請重新整理頁面。')
  }
}
const selectedComments = computed(() => commentsByPlace.value[selectedFavoriteId.value] || [])
const selectedCheckIns = computed(() => checkInsByPlace.value[selectedFavoriteId.value] || [])
const commentList = ref(null)
// 留言由舊到新排列。先定位最新一筆，再觀察實際可見的未讀留言。
watch([commentList, selectedComments, activeTab], ([list, rows, tab]) => {
  if (list && rows.length && tab === 'map') list.scrollTop = list.scrollHeight
}, { flush: 'post' })
const { failed: readFailed, retryRead } = useCommentReceipts({
  list: commentList,
  comments: selectedComments,
  viewer: computed(() => favoriteSessionReady.value ? activePartnerUser.value?.id : null),
  place: selectedFavoriteId,
  currentSession: currentCommentSession,
  onRead: () => {
    if (!currentCommentSession()) return
    if (activeTab.value !== 'map' || document.hidden) return
    // 捲動時合併多次已讀回應，地點數以後端重新查詢為準。
    window.clearTimeout(readRefreshTimer)
    readRefreshTimer = window.setTimeout(refreshUnread, 300)
  }
})
const hasSelectedPlace = computed(() => Boolean(selectedFavorite.value || selectedMapPoi.value || searchedPlace.value || selectedPlace.value))
// 其他模組的面板掛在地圖插槽，占用狀態經地圖宿主能力交換。
watch([hasSelectedPlace, () => isWishlistOpen.value || isUnreadOpen.value || Boolean(returnPath.value)], ([place, panel]) => {
  mapHost.setOccupied(place, panel)
  if (place || isWishlistOpen.value || isUnreadOpen.value) mapHost.closeOverlay(mapHost.state.overlay)
}, { immediate: true })
// 只含聚會等模組需要的共同欄位，不帶個人備註與快取資訊。
function sharedPlace(place) {
  return {
    favoriteId: place.id, googlePlaceId: place.google_place_id || '', name: place.displayName, address: place.displayAddress || '',
    coordinates: place.coordinates, category: place.category
  }
}
// 收藏的來源文章。開啟卡片時才讀取，一分鐘內不重複查詢。
const sourceArticles = computed(() => selectedFavorite.value
  ? webLinkStore.state.items.filter(item => item.places?.some(row => row.place_id === selectedFavorite.value.id))
  : [])
watch(() => selectedFavorite.value?.id, id => {
  if (id && favoriteSessionReady.value && Date.now() - webLinkStore.state.savedAt > 60000) void webLinkStore.load()
})
watch(selectedFavorite, place => mapHost.setActivePlace(place ? sharedPlace(place) : null), { immediate: true })
let pickVersion = 0
// 選點時改為回傳 Google 地點，不開啟地點卡。
async function pickGooglePlace(place, fallback = {}) {
  const version = ++pickVersion
  const candidate = { favoriteId: null, googlePlaceId: place.id, name: fallback.name || '', address: '', coordinates: fallback.coordinates || null }
  mapHost.offerPlace({ ...candidate, loading: true })
  try {
    await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location'] })
    Object.assign(candidate, {
      name: place.displayName?.toString() || candidate.name, address: place.formattedAddress || '',
      coordinates: place.location?.toJSON() || candidate.coordinates
    })
  } catch { candidate.failed = true }
  if (version !== pickVersion || !mapHost.state.picking) return
  mapHost.offerPlace(candidate)
  if (candidate.coordinates) mapHost.focus(candidate.coordinates, 200)
}
function pickPlace(place, move = false) {
  pickVersion++
  mapHost.offerPlace(place)
  if (move && place.coordinates) mapHost.focus(place.coordinates, 200)
}
let ignoreMapClick = false
let holdPosition = false
const activePlace = computed(() => {
  if (selectedFavorite.value) {
    return { ...selectedFavorite.value, name: selectedFavorite.value.displayName, tone: 'purple', kind: 'favorite' }
  }
  if (selectedMapPoi.value) {
    return { name: '地圖上的地標', tone: 'teal', kind: 'poi' }
  }
  return searchedPlace.value || selectedPlace.value
})
const selectedPlaceIsSaved = computed(() => {
  if (selectedFavorite.value) return true
  if (selectedMapPoi.value) return savedPlaceIds.value.has(selectedMapPoi.value.id)
  if (!searchedPlace.value) return Boolean(selectedPlace.value)
  return savedPlaceIds.value.has(searchedPlace.value.id)
})
const selectedPlaceMarker = computed(() => {
  if (searchedPlace.value) {
    const saved = allFavorites.value.find(place => favoritePlaceId(place) === searchedPlace.value.id)
    return saved ? markerAssetForPlace(saved) : brandMarkerAsset(searchedFavoriteCategory.value, false)
  }
  return markerAssetForPlace(selectedPlace.value)
})
const selectedPlaceKicker = computed(() => {
  if (selectedFavorite.value) return selectedFavorite.value.personalNote ? '我的收藏紀錄' : '已收藏 · 尚未建立打卡紀錄'
  if (selectedMapPoi.value) return selectedPlaceIsSaved.value ? '已收藏' : 'Google 地圖地標'
  if (!searchedPlace.value) {
    return selectedPlace.value ? `${selectedPlace.value.owner} · ${selectedPlace.value.status}` : ''
  }
  return selectedPlaceIsSaved.value ? '已收藏 · 尚未打卡' : '尚未收藏'
})
const selectedPlaceDetail = computed(() => {
  if (selectedFavorite.value) return selectedFavorite.value.displayAddress || `Place ID：${selectedFavorite.value.id}`
  if (selectedMapPoi.value) return '地點名稱與地址請查看 Google 地圖資訊窗。'
  return searchedPlace.value?.address || selectedPlace.value?.detail || ''
})
// 尚未收藏的搜尋地點或底圖 POI，在小卡上選擇收藏分類。
const showNewFavoriteCategoryPicker = computed(() => Boolean(
  !selectedFavorite.value && !selectedPlaceIsSaved.value && (searchedPlace.value || selectedMapPoi.value)
))
const selectedPlaceAction = computed(() => {
  if (selectedFavorite.value) return '建立打卡'
  if (selectedMapPoi.value) return selectedPlaceIsSaved.value ? '已收藏' : '加入收藏'
  return selectedPlaceIsSaved.value ? '打卡' : '收藏'
})
const savedPlaceCount = computed(() => favoriteStore.state.allSyncState === 'ready'
  ? favoriteStore.state.allItems.length
  : favoriteCacheReady.value
    ? favoriteStore.state.cachedItems.length
    : savedPlaces.value.length)

// 網路收集找店使用獨立的計費 Session，不影響地圖搜尋。
let finderSession = null
const placeFinder = {
  async search(input) {
    finderSession ||= new AutocompleteSessionToken()
    return fetchPlaceSuggestions(AutocompleteSuggestion, { input, sessionToken: finderSession })
  },
  async details(prediction) {
    try { return await fetchPlaceDetails(prediction.placeId, prediction.toPlace()) } finally { finderSession = null }
  },
  reset() { finderSession = null }
}
async function fetchPlaceDetails(placeId, requestedPlace) {
  if (!Place) throw new Error('Places library 尚未載入')
  requestedPlace ||= new Place({ id: placeId })
  let timeoutId
  let response
  try {
    response = await Promise.race([
      requestedPlace.fetchFields({ fields: ['displayName', 'formattedAddress', 'location', 'nationalPhoneNumber'] }),
      new Promise((_, reject) => {
        timeoutId = window.setTimeout(() => reject(new Error('Places Details 查詢逾時')), PLACE_DETAILS_TIMEOUT_MS)
      })
    ])
  } finally {
    window.clearTimeout(timeoutId)
  }
  const place = response?.place || requestedPlace
  const coordinates = place.location?.toJSON?.() || place.location || null
  const details = {
    name: place.displayName?.toString() || '',
    address: place.formattedAddress || '',
    coordinates: coordinates || null,
    phone: place.nationalPhoneNumber || ''
  }
  if (!details.name || !details.address || !Number.isFinite(coordinates?.lat) || !Number.isFinite(coordinates?.lng)) {
    throw new Error('Places Details 未回傳名稱、地址或座標')
  }
  return details
}

async function refreshFavoriteDetails(favorite, { quiet = false } = {}) {
  const placeId = favorite.id
  if (!favoritePlaceId(favorite) || !Place) return false
  const next = new Set(loadingFavoriteIds.value)
  next.add(placeId)
  loadingFavoriteIds.value = next
  try {
    const updated = await favoriteStore.refreshPlaceDetails({ placeId, fetchDetails: fetchPlaceDetails })
    return Boolean(updated?.google_details?.fetched_at)
  } catch (error) {
    if (!quiet) {
      const latest = favoriteStore.state.items.find(item => item.id === placeId)
      const reason = String(latest?.google_details?.refresh_error || error?.message || error || '未知錯誤')
        .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[已隱藏 API 金鑰]')
        .slice(0, 160)
      showLocationMessage(latest?.google_details?.refresh_failures >= 2
        ? `地點資訊已連續查詢失敗 2 次：${reason}`
        : `地點資訊查詢失敗：${reason}；同一地點最多再嘗試一次。`)
    }
    return false
  } finally {
    const updated = new Set(loadingFavoriteIds.value)
    updated.delete(placeId)
    loadingFavoriteIds.value = updated
  }
}

// 依 Store 的本機清單補齊收藏地點資料：資料不齊（例如其他使用者新增、後端也沒有地點資料）
// 或 Google 資料超過 30 天者，逐筆查詢並寫回；每次完整同步後執行，同一時間只跑一輪。
async function fillFavoriteDetails() {
  if (favoriteDetailsQueueRunning || !Place) return
  favoriteDetailsQueueRunning = true
  try {
    const expiredBefore = Date.now() - 30 * 24 * 60 * 60 * 1000
    const targets = new Map(favoriteStore.incompletePlaces().map(item => [item.id, item]))
    for (const item of favoriteStore.state.allItems) {
      const fetchedAt = Number(item.google_details?.fetched_at || 0)
      if (fetchedAt && fetchedAt < expiredBefore) targets.set(item.id, item)
    }
    for (const item of targets.values()) {
      if (!favoritePageMounted || document.hidden) break
      await refreshFavoriteDetails(item, { quiet: true })
    }
  } finally {
    favoriteDetailsQueueRunning = false
  }
}

function beginFavoriteEdit(favorite) {
  editingFavoriteId.value = favorite.id
  // Leave the form blank unless the user previously saved their own values.
  editFavoriteCategory.value = favorite.category === 'attraction' ? 'attraction' : 'food'
  editFavoriteName.value = favorite.custom_name || ''
  editFavoriteAddress.value = favorite.custom_address || ''
  editFavoritePhone.value = favorite.custom_phone || ''
  editFavoriteNote.value = favorite.custom_note || ''
}

function cancelFavoriteEdit() {
  editingFavoriteId.value = null
  editFavoriteName.value = ''
  editFavoriteAddress.value = ''
  editFavoritePhone.value = ''
  editFavoriteNote.value = ''
  editFavoriteCategory.value = 'food'
}

async function saveFavoriteLabels(favorite) {
  if (!canWriteFavorites()) return
  try {
    await favoriteStore.savePersonalFields({
      placeId: favorite.id,
      category: editFavoriteCategory.value,
      customName: editFavoriteName.value,
      customAddress: editFavoriteAddress.value,
      customPhone: editFavoritePhone.value,
      customNote: editFavoriteNote.value
    })
    cancelFavoriteEdit()
    showLocationMessage('已更新兩人共用的地點資料。')
    handleFavoriteMutation()
  } catch (error) {
    showLocationMessage(error?.message || '無法更新共同地點資料。')
  }
}

async function removeSavedPlace(placeId) {
  if (!canWriteFavorites()) return
  try {
    await favoriteStore.removeFavorite(placeId)
  } catch {
    showLocationMessage('收藏 API 無法連線，尚未移除地點。')
    return
  }
  showLocationMessage('已從此瀏覽器移除收藏。')
  handleFavoriteMutation()
}

// 搜尋到合成地點時切回既有卡片，不沿用外部搜尋結果。
function selectMockPlace(placeId) {
  selectedFavoriteId.value = null
  selectedMapPoi.value = null
  searchedPlace.value = null
  selectedPlaceId.value = placeId
  if (searchMarker) searchMarker.map = null
  searchMarker = null
}

async function selectFavoritePlace(place, { openCheckInForm = false, initialTab = 'checkins' } = {}) {
  selectedPlaceId.value = null
  selectedMapPoi.value = null
  searchedPlace.value = null
  selectedFavoriteId.value = place.id
  favoriteDetailTab.value = initialTab
  isCreatingCheckIn.value = false
  editingCheckInId.value = null
  editingCommentId.value = null
  commentDraft.value = ''
  if (openCheckInForm) beginCheckIn()
  if (place.coordinates) googleMap?.panTo(place.coordinates)
  await loadPlaceActivity(place.id)
}

function localDateParts(date = new Date()) {
  const visitedDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  const visitedTime = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`
  return { visitedDate, visitedTime }
}

function currentTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

function formatCommentTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date)
}

async function loadPlaceActivity(placeId) {
  if (selectedFavoriteId.value !== placeId) return
  const version = ++activityVersion
  const token = getPartnerToken()
  const current = () => version === activityVersion && token === getPartnerToken() && selectedFavoriteId.value === placeId
  activityLoading.value = true
  activityError.value = ''
  try {
    const [checkIns, comments] = await Promise.all([
      listCheckIns({ placeId }),
      listPlaceComments(placeId)
    ])
    if (!current()) return
    checkInsByPlace.value = { ...checkInsByPlace.value, [placeId]: checkIns }
    commentsByPlace.value = { ...commentsByPlace.value, [placeId]: comments }
  } catch (error) {
    if (current()) activityError.value = error?.message || '無法讀取打卡與留言。'
  } finally {
    if (version === activityVersion) activityLoading.value = false
  }
}

async function submitComment() {
  if (!canWriteFavorites() || !currentCommentSession()) return
  const content = commentDraft.value.trim()
  const placeId = selectedFavoriteId.value
  if (!placeId || !content || activitySaving.value) return
  activitySaving.value = true
  activityError.value = ''
  try {
    if (editingCommentId.value) await updatePlaceComment(placeId, editingCommentId.value, content)
    else await createPlaceComment(placeId, content)
    editingCommentId.value = null
    commentDraft.value = ''
    await loadPlaceActivity(placeId)
  } catch (error) {
    activityError.value = error?.message || '留言儲存失敗。'
  } finally {
    activitySaving.value = false
  }
}

function beginEditComment(comment) {
  editingCommentId.value = comment.id
  commentDraft.value = comment.content || ''
}

async function removeComment(comment) {
  if (!canWriteFavorites() || !currentCommentSession()) return
  const placeId = selectedFavoriteId.value
  if (!placeId || !window.confirm('確定刪除這則留言？')) return
  try {
    await deletePlaceComment(placeId, comment.id)
    await loadPlaceActivity(placeId)
  } catch (error) {
    activityError.value = error?.message || '留言刪除失敗。'
  }
}

const checkInPicker = ref(null)
const savedCheckIn = ref(null)
const checkInMessage = ref('')

// 打卡和照片重試必須沿用開啟表單時的登入身分。
let checkInFormToken = ''

function discardChangedCheckInSession() {
  if (!isCreatingCheckIn.value || checkInFormToken === getPartnerToken()) return false
  resetCheckInForm()
  showLocationMessage('登入身分已變更，已停止送出。請重新整理並確認打卡紀錄。')
  return true
}

function resetCheckInForm() {
  checkInFormToken = ''
  savedCheckIn.value = null
  checkInMessage.value = ''
  isCreatingCheckIn.value = false
  editingCheckInId.value = null
}

watch([selectedFavoriteId, activeMember, activeTab], resetCheckInForm, { flush: 'sync' })

watch(favoriteDetailTab, tab => {
  if (tab !== 'checkins' && savedCheckIn.value) void finishCheckInForm()
})

function beginCheckIn() {
  resetCheckInForm()
  favoriteDetailTab.value = 'checkins'
  const now = localDateParts()
  checkInFormToken = getPartnerToken()
  isCreatingCheckIn.value = true
  editingCheckInId.value = null
  checkInDraft.value = { mode: 'realtime', ...now, timezone: currentTimezone(), rating: '', comment: '' }
}

const remainingPhotoSlots = computed(() => {
  const item = selectedCheckIns.value.find(entry => entry.id === editingCheckInId.value)
  if (!item || item.user?.id !== activePartnerUser.value?.id || !Number.isInteger(item.photo_count)) return 0
  return Math.max(0, 3 - Math.max(0, item.photo_count))
})

function beginEditCheckIn(checkIn) {
  if (checkIn.user?.id !== activePartnerUser.value?.id || !activePartnerUser.value) return
  resetCheckInForm()
  checkInFormToken = getPartnerToken()
  isCreatingCheckIn.value = true
  editingCheckInId.value = checkIn.id
  checkInDraft.value = {
    mode: 'backfill',
    visitedDate: checkIn.visited_date,
    visitedTime: checkIn.visited_time || '',
    timezone: checkIn.timezone || currentTimezone(),
    rating: checkIn.personal_rating === null ? '' : Math.round(Number(checkIn.personal_rating)),
    comment: checkIn.comment || ''
  }
}

async function finishCheckInForm() {
  const placeId = selectedFavoriteId.value
  const saved = savedCheckIn.value
  const skipped = checkInPicker.value?.invalidCount || 0
  resetCheckInForm()
  if (!saved || !placeId) return
  await Promise.all([loadPlaceActivity(placeId), favoriteStore.hydrate({ force: true })])
  if (selectedFavoriteId.value === placeId) showLocationMessage(skipped ? '打卡已儲存，已略過 ' + skipped + ' 張無法處理的照片。' : '打卡已儲存。')
}

async function saveCheckIn() {
  if (discardChangedCheckInSession() || !canWriteFavorites()) return
  const placeId = selectedFavoriteId.value
  const picker = checkInPicker.value
  const token = getPartnerToken()
  if (!placeId || activitySaving.value || picker?.processing || picker?.uncertain || !token) return
  if (savedCheckIn.value && (!Number.isSafeInteger(savedCheckIn.value.id) || savedCheckIn.value.id <= 0)) return
  const current = () => selectedFavoriteId.value === placeId && isCreatingCheckIn.value &&
    picker === checkInPicker.value && token === getPartnerToken()
  activitySaving.value = true
  checkInMessage.value = ''
  try {
    // 一旦文字成功便只沿用該次打卡 ID，即使照片全部失敗也不重送文字。
    if (!savedCheckIn.value) {
      const draft = checkInDraft.value
      const fields = {
        visited_date: draft.visitedDate,
        visited_time: draft.visitedTime || null,
        timezone: draft.timezone,
        personal_rating: draft.rating === '' ? null : Math.round(Number(draft.rating)),
        comment: draft.comment.trim() || null
      }
      const editing = editingCheckInId.value
      const result = editing
        ? await updateCheckIn(editing, fields)
        : await createCheckIn({ place_id: placeId, mode: draft.mode, ...fields })
      if (!current()) return
      const id = Number(editing || result?.id)
      savedCheckIn.value = { id }
      if (picker?.hasPhotos && (!Number.isSafeInteger(id) || id <= 0)) {
        checkInMessage.value = '未取得打卡編號，沒有上傳照片。請先返回清單確認打卡。'
        return
      }
    }
    if (picker?.hasPhotos) {
      const complete = await picker.uploadCheckIn(savedCheckIn.value.id, token)
      if (!current()) return
      if (!complete) {
        checkInMessage.value = picker.uncertain
          ? '打卡已儲存，照片結果尚未確認。請返回清單核對張數。'
          : '打卡已儲存。可重試未完成的照片，或直接返回清單。'
        return
      }
    }
    await finishCheckInForm()
  } catch (error) {
    if (current()) checkInMessage.value = savedCheckIn.value ? '打卡已儲存，照片未完成。' : error?.message || '打卡儲存失敗。'
  } finally {
    discardChangedCheckInSession()
    activitySaving.value = false
  }
}

async function removeCheckIn(checkIn) {
  if (!canWriteFavorites()) return
  const placeId = selectedFavoriteId.value
  if (!placeId || !window.confirm('確定刪除這筆打卡？')) return
  try {
    await deleteCheckIn(checkIn.id)
    await Promise.all([loadPlaceActivity(placeId), favoriteStore.hydrate({ force: true })])
  } catch (error) {
    activityError.value = error?.message || '打卡刪除失敗。'
  }
}

// 關閉地點卡片並清除目前搜尋、選取與暫存標記。
function closePlaceCard() {
  selectedPlaceId.value = null
  selectedMapPoi.value = null
  searchedPlace.value = null
  selectedFavoriteId.value = null
  favoriteKeyword.value = ''
  searchQuery.value = ''
  googleSuggestions.value = []
  searchMessage.value = ''
  isSearching.value = false
  autocompleteSessionToken = null
  autocompleteRequestId += 1
  window.clearTimeout(autocompleteTimer)
  if (searchMarker) searchMarker.map = null
  searchMarker = null
}

async function toggleSearchedPlaceSaved() {
  if (!canWriteFavorites()) return
  if (!searchedPlace.value) {
    showLocationMessage('請先選擇要收藏或打卡的地點。')
    return
  }

  if (savedPlaceIds.value.has(searchedPlace.value.id)) {
    const saved = allFavorites.value.find(item => favoritePlaceId(item) === searchedPlace.value.id)
    if (saved) await removeSavedPlace(saved.id)
    return
  }

  try {
    const place = searchedPlace.value
    await favoriteStore.addFavorite({
      placeId: place.id,
      category: searchedFavoriteCategory.value,
      kind: 'search',
      name: place.name,
      address: place.address,
      coordinates: place.coordinates,
      phone: place.phone || '',
      detailsFetchedAt: Date.now()
    })
    showLocationMessage('已加入收藏。')
    handleFavoriteMutation()
  } catch {
    showLocationMessage('無法連接收藏 API，尚未加入收藏。')
  }
}

// 底圖 POI 收藏將 Place ID 存入 D1，再以 Place ID 取得並快取詳情。
async function handlePlacePrimaryAction() {
  if (!canWriteFavorites()) return
  if (selectedFavorite.value) {
    beginCheckIn()
    return
  }
  if (selectedMapPoi.value) {
    const selectedPoi = selectedMapPoi.value
    if (selectedPlaceIsSaved.value || isSavingFavorite.value) return
    if (!Place) {
      showLocationMessage('Places 資料服務尚未載入，這次未新增收藏。')
      return
    }

    isSavingFavorite.value = true
    try {
      await favoriteStore.addFavorite({
        placeId: selectedPoi.id,
        category: searchedFavoriteCategory.value,
        kind: 'poi',
        fetchDetails: fetchPlaceDetails
      })
      showLocationMessage('已加入收藏，名稱、地址、電話與座標已保存至此瀏覽器。')
      handleFavoriteMutation()
    } catch (error) {
      const message = error instanceof Error ? error.message : '收藏未完成，請稍後再試。'
      showLocationMessage(`收藏未完成：${message}`)
    } finally {
      isSavingFavorite.value = false
    }
    return
  }

  if (!selectedPlaceIsSaved.value) {
    toggleSearchedPlaceSaved()
    return
  }
  const saved = allFavorites.value.find(item => favoritePlaceId(item) === searchedPlace.value?.id)
  if (!saved) {
    showLocationMessage('找不到這個收藏地點的資料，請重新整理後再試。')
    return
  }
  await selectFavoritePlace(saved, { openCheckInForm: true })
}

function cycleMapMode() {
  const index = MAP_MODE_SEQUENCE.indexOf(activeMode.value)
  activeMode.value = MAP_MODE_SEQUENCE[(index + 1) % MAP_MODE_SEQUENCE.length]

  if (selectedPlaceId.value && !visiblePlaces.value.some(place => place.id === selectedPlaceId.value)) {
    selectedPlaceId.value = null
  }
}

function selectedRadiusKm() {
  return selectedDistanceKm.value
}

function selectedRadiusMeters() {
  return selectedRadiusKm() * 1000
}

// 回傳附近清單是否同步成功；失敗時 Store 保留原清單，由呼叫端決定提示或重試
async function refreshFavoritesForLocation(coordinates) {
  if (!coordinates || !favoriteSessionReady.value) return true
  const synced = await favoriteStore.hydrate({
    force: true,
    filters: {
      latitude: Number(coordinates.lat.toFixed(6)),
      longitude: Number(coordinates.lng.toFixed(6)),
      radius: selectedRadiusMeters()
    }
  })
  // 任何來源（定位按鈕、切換半徑、自動同步）成功取得附近清單後，都作為移動判斷的基準點
  if (synced !== false) lastFavoriteSyncCoordinates = { ...coordinates }
  return synced !== false
}

function clearFavoriteRetry() {
  window.clearTimeout(favoriteRetryTimer)
  favoriteRetryTimer = undefined
}

function scheduleFavoriteRetry() {
  clearFavoriteRetry()
  if (document.hidden || !favoritePageMounted) return
  const delays = lastFavoriteSyncAt ? FAVORITE_RETRY_DELAYS_MS : [5000, 15000, 30000, ...FAVORITE_RETRY_DELAYS_MS]
  const delay = delays[Math.min(favoriteSyncFailures - 1, delays.length - 1)]
  favoriteRetryTimer = window.setTimeout(() => { void synchronizeFavorites('retry') }, delay)
}

async function synchronizeFavorites(reason = 'automatic') {
  if (!favoriteSessionReady.value || document.hidden || !favoritePageMounted) return
  if (activeTab.value !== 'map' && !['initial', 'login', 'retry', 'manual', 'foreground'].includes(reason)) return
  if (isRefreshingFavorites.value) return
  isRefreshingFavorites.value = true
  try {
    const tasks = [favoriteStore.hydrateAll()]
    if (currentCoordinates.value) tasks.push(refreshFavoritesForLocation(currentCoordinates.value))
    const results = await Promise.all(tasks)
    if (results.some(result => result === false)) {
      throw new Error(favoriteStore.state.allError || favoriteStore.state.error || '收藏同步失敗')
    }
    lastFavoriteSyncAt = Date.now()
    lastFavoriteSyncCoordinates = currentCoordinates.value ? { ...currentCoordinates.value } : lastFavoriteSyncCoordinates
    retrying.value = false
    favoriteSyncFailures = 0
    clearFavoriteRetry()
    void placeExtrasStore.hydrate()
    // 先補齊本機地點資料，再把後端缺座標的收藏批次送去補齊（取代原本的手動上傳按鈕）
    void fillFavoriteDetails()
      .then(() => favoriteStore.backfillPlaceDetails())
      .catch(() => { /* 補送失敗不影響同步結果，下次開頁會再嘗試 */ })
    if (reason === 'manual') showLocationMessage('收藏資料已更新。')
  } catch (error) {
    retrying.value = true
    favoriteSyncFailures += 1
    scheduleFavoriteRetry()
    if (reason === 'manual') showLocationMessage(error?.message || '收藏資料更新失敗，稍後會自動重試。')
  } finally {
    isRefreshingFavorites.value = false
  }
}

function movedFromLastSync(coordinates) {
  if (!lastFavoriteSyncCoordinates) return true
  const moved = distanceMeters({ latitude: coordinates.lat, longitude: coordinates.lng }, lastFavoriteSyncCoordinates)
  return moved !== null && moved >= FAVORITE_MOVE_THRESHOLD_METERS
}

function observeFavoriteLocation(position) {
  // 手機低耗電定位在室內常以基地台／Wi-Fi 估算，誤差可達數百公尺；
  // 精度比移動門檻還差的點不採用，避免位置來回跳動被誤判為移動而反覆同步。
  const accuracy = Number(position.coords.accuracy)
  if (Number.isFinite(accuracy) && accuracy > FAVORITE_MOVE_THRESHOLD_METERS) return
  const coordinates = { lat: position.coords.latitude, lng: position.coords.longitude }
  currentCoordinates.value = coordinates
  favoriteLocationSource.value = 'current'
  favoriteLocationState.value = 'ready'
  saveFavoriteLocation(coordinates)
  if (movedFromLastSync(coordinates)) void synchronizeNearbyAfterMovement(coordinates)
}

// 移動後只呼叫附近清單 API（完整清單不受位置影響，交給定時同步）；冷卻期間略過，
// 基準點未更新，冷卻結束後的下一次定位回報仍會觸發。
async function synchronizeNearbyAfterMovement(coordinates) {
  if (!favoriteSessionReady.value || document.hidden || !favoritePageMounted || activeTab.value !== 'map') return
  if (isRefreshingFavorites.value || Date.now() - lastMovementSyncAt < FAVORITE_MOVE_COOLDOWN_MS) return
  lastMovementSyncAt = Date.now()
  await refreshFavoritesForLocation(coordinates)
}

function stopFavoriteLocationWatch() {
  if (favoriteLocationWatchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(favoriteLocationWatchId)
  favoriteLocationWatchId = null
}

function startFavoriteLocationWatch() {
  if (favoriteLocationWatchId !== null || document.hidden || !favoriteSessionReady.value || !navigator.geolocation || !window.isSecureContext) return
  favoriteLocationWatchId = navigator.geolocation.watchPosition(observeFavoriteLocation, () => {}, {
    enableHighAccuracy: false,
    maximumAge: 60000,
    timeout: 15000
  })
}

function stopFavoriteForegroundSync() {
  window.clearTimeout(readRefreshTimer)
  window.clearInterval(unreadTimer)
  window.clearInterval(favoriteForegroundTimer)
  favoriteForegroundTimer = undefined
  stopFavoriteLocationWatch()
}

function startFavoriteForegroundSync() {
  stopFavoriteForegroundSync()
  if (document.hidden || !favoriteSessionReady.value || activeTab.value !== 'map') return
  void refreshUnread()
  unreadTimer = window.setInterval(() => {
    if (!unreadLoading.value && currentCommentSession() && !document.hidden) void refreshUnread()
  }, 60000)
  favoriteForegroundTimer = window.setInterval(() => { void synchronizeFavorites('interval') }, FAVORITE_FOREGROUND_INTERVAL_MS)
  startFavoriteLocationWatch()
}

function finishFavoriteLogin(reason) {
  commentToken = getPartnerToken()
  favoriteSessionReady.value = true
  sessionWaiting.value = false
  retrying.value = false
  window.clearTimeout(sessionRetryTimer)
  startFavoriteForegroundSync()
  if (reason === 'login' || activeTab.value === 'map' || favoriteStore.state.allSyncState !== 'ready') {
    void synchronizeFavorites(reason)
  }
}

// 暫時斷線只延後驗證，不把快照當成登入依據。
async function restoreFavoriteSession() {
  if (selectingMember.value || !favoritePageMounted || restoringSession || favoriteSessionReady.value || document.hidden) return
  window.clearTimeout(sessionRetryTimer)
  const generation = sessionGeneration
  restoringSession = true
  sessionWaiting.value = Boolean(getPartnerToken())
  try {
    const user = await memberStore.restoreSession()
    if (generation !== sessionGeneration || !favoritePageMounted) return
    if (user) {
      finishFavoriteLogin('initial')
    } else {
      sessionWaiting.value = false
      retrying.value = false
      favoriteCacheReady.value = false
      openMemberPicker()
    }
  } catch {
    if (generation !== sessionGeneration || !favoritePageMounted || document.hidden) return
    retrying.value = true
    const delay = [3000, 8000, 15000, 30000, 60000][Math.min(sessionFailures++, 4)]
    sessionRetryTimer = window.setTimeout(restoreFavoriteSession, delay)
  } finally {
    restoringSession = false
  }
}

function handleFavoriteVisibilityChange() {
  if (document.hidden) {
    stopFavoriteForegroundSync()
    clearFavoriteRetry()
    window.clearTimeout(sessionRetryTimer)
    return
  }
  if (!favoriteSessionReady.value) {
    if (!memberDialog.value?.open) void restoreFavoriteSession()
    return
  }
  startFavoriteForegroundSync()
  if (retrying.value || !lastFavoriteSyncAt || Date.now() - lastFavoriteSyncAt >= FAVORITE_FOREGROUND_STALE_MS) void synchronizeFavorites('foreground')
}

function handleFavoriteMutation() {
  void synchronizeFavorites('mutation')
}

async function changeDistance(event) {
  if (event.target.value === 'all') {
    mapPreferenceStore.setRadiusKm('all')
    if (favoriteListTab.value === 'nearby') favoriteListTab.value = 'all'
    if (favoriteSessionReady.value && !await favoriteStore.hydrateAll()) {
      showLocationMessage('全部收藏暫時無法更新，稍後可再試一次。')
    }
    return
  }
  const km = Number(event.target.value)
  if (!DISTANCE_OPTIONS_KM.includes(km) || (!showAllFavorites.value && km === selectedDistanceKm.value)) return
  selectedDistanceKm.value = km
  if (currentCoordinates.value) {
    try {
      const synced = await refreshFavoritesForLocation(currentCoordinates.value)
      showLocationMessage(synced
        ? `已更新目前位置附近 ${selectedRadiusKm()} 公里的收藏地點。`
        : '收藏資料暫時無法更新，先顯示目前清單，稍後可再試一次。')
    } catch (error) {
      showLocationMessage(error?.message || '無法依新的顯示半徑更新收藏地點。')
    }
  }
}

function openTab(tab) {
  router.push(tab === 'favorites' ? '/favorites' : '/')
}

// 依輸入文字向 Places Autocomplete 請求店家、地標與地址建議。
function updateSearchSuggestions() {
  window.clearTimeout(autocompleteTimer)
  searchMessage.value = ''

  const input = searchQuery.value.trim()
  favoriteKeyword.value = input.toLowerCase()
  googleSuggestions.value = []
  if (input.length === 0) autocompleteSessionToken = null
  if (input.length < 2 || !AutocompleteSuggestion || !googleMap) {
    isSearching.value = false
    autocompleteRequestId += 1
    if (input.length >= 2 && !AutocompleteSuggestion) {
      searchMessage.value = 'Google 地點搜尋尚未就緒，請確認 Places API (New) 已啟用。'
    }
    return
  }

  if (!autocompleteSessionToken) autocompleteSessionToken = new AutocompleteSessionToken()
  const requestId = ++autocompleteRequestId
  isSearching.value = true
  autocompleteTimer = window.setTimeout(async () => {
    try {
      const suggestions = await fetchPlaceSuggestions(AutocompleteSuggestion, {
        input, sessionToken: autocompleteSessionToken, bounds: googleMap.getBounds()
      })
      if (requestId !== autocompleteRequestId) return
      googleSuggestions.value = suggestions
      if (searchSuggestions.value.length === 0) searchMessage.value = '找不到符合的店家或地址。'
    } catch {
      if (requestId === autocompleteRequestId) {
        googleSuggestions.value = []
        searchMessage.value = '搜尋無法使用，請確認 Google Cloud 已啟用 Places API (New)。'
      }
    } finally {
      if (requestId === autocompleteRequestId) isSearching.value = false
    }
  }, 250)
}

// 收合搜尋建議清單並清除暫存提示。
function closeSearchSuggestions() {
  favoriteKeyword.value = ''
  autocompleteRequestId += 1
  window.clearTimeout(autocompleteTimer)
  isSearching.value = false
  googleSuggestions.value = []
  searchMessage.value = ''
}

// 顯示 Google 地點資料，將地點卡片、地圖中心與搜尋標記同步更新。
async function showGooglePlace(place, fallbackName = '', addSearchMarker = true) {
  const requestId = ++autocompleteRequestId
  window.clearTimeout(autocompleteTimer)
  if (searchMarker) searchMarker.map = null
  searchMarker = null
  selectedFavoriteId.value = null
  selectedMapPoi.value = null
  googleSuggestions.value = []
  searchMessage.value = ''
  isSearching.value = false
  favoriteKeyword.value = ''
  searchQuery.value = fallbackName
  searchedFavoriteCategory.value = defaultFavoriteCategory()
  searchedPlace.value = {
    id: place.id,
    name: fallbackName || '載入地點資訊…',
    address: '',
    tone: 'teal',
    kind: 'search'
  }

  try {
    await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location', 'nationalPhoneNumber'] })
    if (requestId !== autocompleteRequestId || !googleMap) return
    if (!place.location) {
      showLocationMessage('無法取得此地點的位置，請改選其他地點。')
      return
    }

    const name = place.displayName?.toString() || fallbackName || '地圖地標'
    searchQuery.value = name
    searchedPlace.value = {
      id: place.id,
      name,
      address: place.formattedAddress || '',
      tone: 'teal',
      kind: 'search',
      coordinates: place.location.toJSON(),
      phone: place.nationalPhoneNumber || ''
    }
    googleSuggestions.value = []
    autocompleteSessionToken = null
    googleMap.panTo(place.location)
    googleMap.setZoom(Math.max(16, googleMap.getZoom() || 15))

    if (addSearchMarker) {
      searchMarker = new SearchMarkerElement({
        map: googleMap,
        position: place.location,
        title: name,
        content: createBrandMarkerContent(searchedFavoriteCategory.value, false)
      })
    }
    showLocationMessage(place.formattedAddress ? `已定位：${name}・${place.formattedAddress}` : `已定位：${name}`)
  } catch {
    showLocationMessage('地點卡片已顯示搜尋名稱，但無法取得完整位置資料，請再試一次。')
  } finally {
    autocompleteSessionToken = null
    if (requestId === autocompleteRequestId) isSearching.value = false
  }
}

// 選取搜尋建議後沿用 Places Autocomplete 的 Place 物件與計費 Session。
function selectSearchSuggestion(item) {
  if (mapHost.state.picking) {
    closeSearchSuggestions()
    searchQuery.value = ''
    autocompleteSessionToken = null
    if (item.place) pickPlace(sharedPlace(item.place), true)
    else void pickGooglePlace(item.prediction.toPlace(), { name: item.text })
    return
  }
  if (item.place) {
    closePlaceCard()
    searchQuery.value = item.place.displayName
    void selectFavoritePlace(item.place)
    return
  }
  void showGooglePlace(item.prediction.toPlace(), item.text)
}

// 接收底圖 POI 點擊；保留 Google 原生資訊窗，只用 placeId 提供收藏操作。
function handleGoogleMapClick(event) {
  if (mapHost.state.picking) {
    event.stop?.()
    // 長按放開時也會觸發點擊，不可蓋掉剛選的位置。
    if (event.placeId && !ignoreMapClick) void pickGooglePlace(new Place({ id: event.placeId }), { coordinates: event.latLng?.toJSON() })
    return
  }
  if (!event.placeId) {
    selectedMapPoi.value = null
    return
  }

  selectedPlaceId.value = null
  selectedFavoriteId.value = null
  searchedPlace.value = null
  selectedMapPoi.value = { id: event.placeId }
  searchedFavoriteCategory.value = defaultFavoriteCategory()
  favoriteKeyword.value = ''
  searchQuery.value = ''
  googleSuggestions.value = []
  searchMessage.value = ''
  isSearching.value = false
  autocompleteSessionToken = null
  autocompleteRequestId += 1
  window.clearTimeout(autocompleteTimer)
  if (searchMarker) searchMarker.map = null
  searchMarker = null
}

function showLocationMessage(message) {
  locationMessage.value = message
  window.clearTimeout(locationMessageTimer)
  locationMessageTimer = window.setTimeout(() => {
    locationMessage.value = ''
  }, 6500)
}

function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      maximumAge: 30000,
      timeout: 15000
    })
  })
}

const favoriteLocationRecord = { module: 'map-home', category: 'context', id: 'last-location' }

async function loadLastFavoriteLocation() {
  try {
    const last = await world.iDB.get(favoriteLocationRecord)
    if (!favoritePageMounted || favoriteLocationSource.value === 'current') return
    const lat = Number(last?.lat)
    const lng = Number(last?.lng)
    const savedAt = Number(last?.savedAt)
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180 || !Number.isFinite(savedAt) || Date.now() - savedAt > 2 * 60 * 60 * 1000) return
    currentCoordinates.value = { lat, lng }
    favoriteLocationSource.value = 'cached'
  } catch { /* 沒有位置快取時仍可等待即時定位 */ }
}

function saveFavoriteLocation(coordinates) {
  void world.iDB.save({ ...favoriteLocationRecord, data: { ...coordinates, savedAt: Date.now() } }).catch(() => {})
}

async function prefetchFavoriteLocation() {
  if (favoriteLocationSource.value === 'current' || favoriteLocationPromise) return favoriteLocationPromise
  if (!window.isSecureContext || !navigator.geolocation) {
    favoriteLocationState.value = 'error'
    return
  }
  favoriteLocationState.value = 'loading'
  favoriteLocationPromise = getCurrentPosition().then(position => {
    if (!favoritePageMounted) return
    const coordinates = { lat: position.coords.latitude, lng: position.coords.longitude }
    currentCoordinates.value = coordinates
    favoriteLocationSource.value = 'current'
    favoriteLocationState.value = 'ready'
    saveFavoriteLocation(coordinates)
    if (favoriteSessionReady.value && favoriteStore.state.syncState !== 'ready') void refreshFavoritesForLocation(coordinates)
  }).catch(() => {
    if (favoritePageMounted) favoriteLocationState.value = 'error'
  }).finally(() => { favoriteLocationPromise = null })
  return favoriteLocationPromise
}

async function locateCurrentPosition() {
  if (isLocating.value) return

  if (!window.isSecureContext) {
    showLocationMessage('目前位置需要 HTTPS 安全連線。請開啟 GPS，並允許瀏覽器存取此網站的位置。')
    return
  }

  if (!navigator.geolocation) {
    showLocationMessage('此瀏覽器不支援定位，請改用支援位置服務的瀏覽器。')
    return
  }

  if (!googleMap || !CurrentLocationMarker) {
    showLocationMessage('地圖仍在載入，請稍後再點定位。')
    return
  }

  isLocating.value = true
  holdPosition = false

  try {
    const position = await getCurrentPosition()
    const coordinates = {
      lat: position.coords.latitude,
      lng: position.coords.longitude
    }
    currentCoordinates.value = coordinates
    favoriteLocationSource.value = 'current'
    favoriteLocationState.value = 'ready'
    saveFavoriteLocation(coordinates)
    if (!holdPosition) {
      googleMap.panTo(coordinates)
      googleMap.setZoom(Math.max(16, googleMap.getZoom() || 15))
    }

    if (currentLocationMarker) {
      currentLocationMarker.position = coordinates
      currentLocationMarker.map = googleMap
    } else {
      const markerContent = document.createElement('span')
      markerContent.className = 'current-location-dot'
      markerContent.setAttribute('aria-hidden', 'true')
      currentLocationMarker = new CurrentLocationMarker({
        map: googleMap,
        position: coordinates,
        title: '目前位置',
        content: markerContent,
        zIndex: 1000
      })
    }

    if (favoriteSessionReady.value && activeTab.value === 'map') {
      const synced = await (showAllFavorites.value ? favoriteStore.hydrateAll() : refreshFavoritesForLocation(coordinates))
      showLocationMessage(synced
        ? showAllFavorites.value ? '已定位並更新全部收藏。' : `已定位並更新附近 ${selectedRadiusKm()} 公里的收藏地點。`
        : '已定位，但收藏資料暫時無法更新，先顯示目前清單。')
    } else if (!favoriteSessionReady.value) {
      showLocationMessage('已取得目前位置；登入確認完成後會更新附近收藏。')
    }
  } catch (error) {
    if (error?.code === 1) {
      showLocationMessage('請開啟裝置 GPS／定位服務，並允許瀏覽器存取此網站的位置。')
    } else if (error?.code === 2) {
      showLocationMessage('無法取得位置，請確認裝置 GPS／定位服務已開啟後重試。')
    } else if (error?.code === 3) {
      showLocationMessage('定位逾時，請檢查 GPS／定位服務是否開啟後重試。')
    } else {
      showLocationMessage('定位失敗，請檢查 GPS 是否開啟，並確認瀏覽器已允許此網站使用位置。')
    }
  } finally {
    isLocating.value = false
  }
}

function drawGoogleMarkers(AdvancedMarkerElement) {
  googleMarkers.forEach(marker => { marker.map = null })
  googleMarkers = visiblePlaces.value.map(place => {
    const marker = new AdvancedMarkerElement({
      map: googleMap,
      position: place.coordinates,
      title: place.name,
      content: createBrandMarkerContent(place.kind, place.status === '已打卡'),
      gmpClickable: true
    })
    marker.addEventListener('gmp-click', () => {
      if (mapHost.state.picking) return
      selectMockPlace(place.id)
      googleMap.panTo(place.coordinates)
    })
    return marker
  })
}

// 記錄目前 Marker 的內容簽章；同步回來的資料若與畫面一致就不重建，避免每次同步都閃一下。
let favoriteMarkerSignature = ''

function drawFavoriteMarkers() {
  // 開啟的收藏不在目前半徑或分類時，仍顯示它的標記。
  const outside = selectedFavorite.value && !savedPlaces.value.some(place => place.id === selectedFavorite.value.id && matchesMapMode(place.category))
  const drawablePlaces = savedPlaces.value
    .filter(place => matchesMapMode(place.category) && !(outside && place.id === selectedFavorite.value.id))
    .concat(outside ? [selectedFavorite.value] : [])
    .filter(place => place.coordinates && Number.isFinite(place.coordinates.lat) && Number.isFinite(place.coordinates.lng))
  const signature = googleMap && SearchMarkerElement
    ? drawablePlaces.map(place => [
      place.id,
      place.category,
      Number(place.check_ins_count) > 0 ? 1 : 0,
      place.coordinates.lat,
      place.coordinates.lng,
      place.displayName
    ].join('|')).join('\n')
    : ''
  if (signature && signature === favoriteMarkerSignature) return
  favoriteMarkers.forEach(marker => { marker.map = null })
  favoriteMarkers = []
  favoriteMarkerSignature = signature
  if (!googleMap || !SearchMarkerElement) return
  favoriteMarkers = drawablePlaces
    .map(place => {
      const marker = new SearchMarkerElement({
        map: googleMap,
        position: place.coordinates,
        title: place.displayName,
        gmpClickable: true,
        content: createBrandMarkerContent(place.category, Number(place.check_ins_count) > 0)
      })
      marker.addEventListener('gmp-click', () => mapHost.state.picking ? pickPlace(sharedPlace(place)) : selectFavoritePlace(place))
      return marker
    })
}

watch(savedPlaces, drawFavoriteMarkers, { deep: true })
watch(() => selectedFavorite.value?.id, drawFavoriteMarkers)
// 切換地圖分類時，原型地點與收藏 Marker 都依新篩選重畫。
watch(activeMode, () => {
  if (googleMap && SearchMarkerElement) drawGoogleMarkers(SearchMarkerElement)
  drawFavoriteMarkers()
})

watch([visiblePlaces, selectedPlaceId], () => {
  if (!googleMap) return
  const place = places.find(item => item.id === selectedPlaceId.value)
  if (place) googleMap.panTo(place.coordinates)
})

onMounted(async () => {
  window.addEventListener('storage', checkCommentSession)
  window.addEventListener('storage', discardChangedCheckInSession)
  const reopenMemberPicker = window.sessionStorage.getItem(reopenMemberPickerKey) === '1'
  window.sessionStorage.removeItem(reopenMemberPickerKey)
  if (reopenMemberPicker && refreshQueryKey in route.query) {
    const query = { ...route.query }
    delete query[refreshQueryKey]
    await router.replace({ path: route.path, query, hash: route.hash })
  }
  favoritePageMounted = true
  mapHost.connect({
    closePanels() {
      isWishlistOpen.value = false
      isUnreadOpen.value = false
      if (hasSelectedPlace.value) closePlaceCard()
    },
    loadPlaces: async () => favoriteStore.state.allSyncState === 'ready' || (favoriteSessionReady.value && await favoriteStore.hydrateAll()),
    listPlaces: () => allFavorites.value.map(sharedPlace),
    openPlace(id) {
      const place = allFavorites.value.find(item => item.id === id)
      if (place) void selectFavoritePlace(place)
    },
    // 使用者已指定要看的位置時，進行中的自動定位不再移動地圖。
    holdPosition() { holdPosition = true },
    reselectMember() {
      if (activeMember.value) void selectMember(activeMember.value.id, true)
      else openMemberPicker()
    }
  })
  document.addEventListener('visibilitychange', handleFavoriteVisibilityChange)
  window.addEventListener('online', handleFavoriteVisibilityChange)
  if (getPartnerToken()) {
    favoriteStore.loadCached().then(() => { favoriteCacheReady.value = Boolean(getPartnerToken()) }).catch(() => { favoriteCacheReady.value = false })
  }
  if (activeTab.value === 'favorites') {
    void loadLastFavoriteLocation()
    void prefetchFavoriteLocation()
  }
  mapInitializationPromise = initializeMap().finally(() => { mapInitializationPromise = null })
  if (reopenMemberPicker) openMemberPicker()
  void restoreFavoriteSession()
})

async function initializeMap() {
  viewportMeta = document.querySelector('meta[name="viewport"]')
  originalViewportContent = viewportMeta?.content
  if (viewportMeta) {
    viewportMeta.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no'
  }

  // 地圖能力由 map-canvas 元件模組經 Container 提供；缺席或未設定 Key 時保留原本的提示畫面。
  if (!world.hasStore('eatGoMapMapCanvasStore')) {
    mapState.value = 'error'
    mapMessage.value = '地圖能力模組未啟用。'
    return
  }
  let mapCanvas
  try {
    mapCanvas = await world.store('eatGoMapMapCanvasStore').load()
  } catch (error) {
    mapState.value = error?.code === 'missing-key' ? 'needs-key' : 'error'
    mapMessage.value = error instanceof Error ? error.message : 'Google 地圖載入失敗。'
    return
  }

  try {
    const maps = mapCanvas.maps
    const [{ Map }, { AdvancedMarkerElement }] = await Promise.all([
      maps.importLibrary('maps'),
      maps.importLibrary('marker')
    ])
    CurrentLocationMarker = AdvancedMarkerElement
    SearchMarkerElement = AdvancedMarkerElement

    googleMap = new Map(mapElement.value, {
      center: mapCenter,
      zoom: 15,
      mapId: mapCanvas.mapId,
      clickableIcons: false,
      fullscreenControl: false,
      mapTypeControl: false,
      streetViewControl: false
    })
    try {
      const placesLibrary = await maps.importLibrary('places')
      AutocompleteSuggestion = placesLibrary.AutocompleteSuggestion
      AutocompleteSessionToken = placesLibrary.AutocompleteSessionToken
      Place = placesLibrary.Place
      placesReady.value = true
      googleMap.setOptions({ clickableIcons: true })
      mapPoiClickListener = googleMap.addListener('click', handleGoogleMapClick)
      void fillFavoriteDetails()
    } catch {
      // Places 不可用時仍保留底圖與既有地圖互動，並停用無法載入卡片的底圖 POI。
    }
    drawGoogleMarkers(AdvancedMarkerElement)
    drawFavoriteMarkers()
    mapState.value = 'ready'
    void locateCurrentPosition()
    mapElement.value.addEventListener('pointerdown', () => { ignoreMapClick = false }, { capture: true, passive: true })
    mapHost.attachMap({
      map: googleMap, maps, element: mapElement.value, Marker: AdvancedMarkerElement,
      onLongPress(coordinates) {
        if (!mapHost.state.picking) return
        ignoreMapClick = true
        pickPlace({ favoriteId: null, googlePlaceId: '', name: '', address: '', coordinates })
      }
    })
    applyRouteSearch()
    applyRoutePlace()
  } catch (error) {
    mapState.value = 'error'
    mapMessage.value = error instanceof Error ? error.message : 'Google 地圖載入失敗。'
  }
}

onUnmounted(() => {
  window.removeEventListener('storage', checkCommentSession)
  window.removeEventListener('storage', discardChangedCheckInSession)
  favoritePageMounted = false
  mapHost.disconnect()
  document.removeEventListener('visibilitychange', handleFavoriteVisibilityChange)
  stopFavoriteForegroundSync()
  clearFavoriteRetry()
  window.clearTimeout(sessionRetryTimer)
  window.removeEventListener('online', handleFavoriteVisibilityChange)
  if (viewportMeta && originalViewportContent) viewportMeta.content = originalViewportContent
  viewportMeta = null
  originalViewportContent = undefined
  window.clearTimeout(locationMessageTimer)
  window.clearTimeout(autocompleteTimer)
  autocompleteRequestId += 1
  mapPoiClickListener?.remove()
  mapPoiClickListener = null
  if (searchMarker) searchMarker.map = null
  searchMarker = null
  googleMarkers.forEach(marker => { marker.map = null })
  googleMarkers = []
  favoriteMarkers.forEach(marker => { marker.map = null })
  favoriteMarkers = []
  favoriteMarkerSignature = ''
  if (currentLocationMarker) currentLocationMarker.map = null
  currentLocationMarker = null
  googleMap = null
})
</script>

<template lang="pug">
main.map-home
  dialog.member-picker(ref="memberDialog" aria-labelledby="member-picker-title" @cancel="!(activeMember && (favoriteSessionReady || sessionWaiting)) && $event.preventDefault()")
    .member-picker-content
      img.member-picker-icon(src="/eatgomap-icon.svg" alt="" aria-hidden="true")
      span.member-picker-brand EatGoMap
      h1#member-picker-title 選擇使用者
      p 選擇你的頭像，開始探索美食與旅程。
      .member-options
        button.member-option(
          v-for="member in eatGoMapMembers"
          :key="member.id"
          type="button"
          :class="{ 'member-option-current': activeMember?.id === member.id }"
          @click="selectMember(member.id)"
        )
          MemberAvatar(:member-id="member.id")
          span {{ member.label }}
      AvatarEditor(v-if="activeMember && !selectingMember && (sessionWaiting || favoriteSessionReady)" :key="activeMember.id" :member="activeMember" :avatars="avatars" @reselect="selectMember(activeMember.id, true)")
      .member-display-settings(aria-label="顯示設定")
        span.member-display-title 顯示設定 · 文字大小
        .member-text-options
          button(type="button" :aria-pressed="textSize === 'small'" :class="{ active: textSize === 'small' }" @click="mapPreferenceStore.setTextSize('small')") 縮小
          button(type="button" :aria-pressed="textSize === 'standard'" :class="{ active: textSize === 'standard' }" @click="mapPreferenceStore.setTextSize('standard')") 標準
          button(type="button" :aria-pressed="textSize === 'large'" :class="{ active: textSize === 'large' }" @click="mapPreferenceStore.setTextSize('large')") 放大
      UiSlot(v-if="activeMember && !selectingMember && favoriteSessionReady" name="eat-go-map-member-settings")
      button.member-picker-cancel(v-if="activeMember && (favoriteSessionReady || sessionWaiting)" type="button" @click="memberDialog.close()") 取消

  section.app-frame(aria-label="食旅地圖首頁視覺原型")
    header.map-header(:class="{ 'map-header-page': activeTab !== 'map' }")
      template(v-if="activeTab === 'map'")
        .brand-row
          button.brand-home-button(type="button" aria-label="重新載入並選擇使用者與顯示設定" title="重新載入並選擇使用者與顯示設定" aria-haspopup="dialog" @click="reloadForMemberPicker")
            img.brand-home-icon(src="/eatgomap-icon.svg" alt="" aria-hidden="true")
            span.brand-home-copy(aria-hidden="true")
              span.brand-home-label EatGoMap
              span.brand-home-version {{ releaseVersionLabel }}
          .filter-row(aria-label="地圖篩選")
            button.filter-chip.mode-chip.active(
              type="button"
              :aria-label="`地圖分類：${MAP_MODE_LABELS[activeMode]}，點選切換`"
              @click="cycleMapMode"
            )
              img.filter-chip-icon(:src="mapModeIcon" alt="" aria-hidden="true" :class="{ 'filter-chip-icon-brand': activeMode === 'all' }")
              span {{ MAP_MODE_LABELS[activeMode] }}
            label.filter-chip.distance-chip
              span(aria-hidden="true")
                span.distance-prefix(v-if="!showAllFavorites") {{ '附近 ' }}
                | {{ distance }}
              span.chevron(aria-hidden="true")
              select.distance-select(:value="showAllFavorites ? 'all' : selectedDistanceKm" aria-label="地圖收藏顯示範圍" @change="changeDistance")
                option(v-for="km in DISTANCE_OPTIONS_KM" :key="km" :value="km") 附近 {{ km }} 公里
                option(value="all") 全部
        .search-row
          .search-area
            label.search-box
              svg.search-icon(viewBox="0 0 24 24" aria-hidden="true")
                circle(cx="10.5" cy="10.5" r="6.5")
                path(d="m16 16 5 5")
              input(
                v-model="searchQuery"
                type="search"
                placeholder="搜尋店家或地址"
                aria-label="搜尋店家或地址"
                role="combobox"
                aria-autocomplete="list"
                :aria-expanded="searchSuggestions.length > 0 || isSearching || Boolean(searchMessage)"
                aria-controls="place-search-results"
                @input="updateSearchSuggestions"
                @keydown.esc="closeSearchSuggestions"
              )
            .search-suggestions(
              v-if="searchSuggestions.length || isSearching || searchMessage"
              id="place-search-results"
              role="listbox"
            )
              button.search-suggestion(
                v-for="(item, index) in searchSuggestions"
                :key="`${item.text}-${index}`"
                type="button"
                role="option"
                @click="selectSearchSuggestion(item)"
              )
                span.suggestion-icon(aria-hidden="true") {{ item.place ? '★' : '⌖' }}
                span {{ item.text }}
              p.search-feedback(v-if="isSearching" role="status") 搜尋中…
              p.search-feedback(v-else-if="searchMessage && !searchSuggestions.length" role="status") {{ searchMessage }}
          button.search-avatar(
            :disabled="Boolean(selectingMember)"
            v-if="activeMember"
            type="button"
            :aria-label="`目前會員：${activeMember.label}，切換會員`"
            aria-haspopup="dialog"
            @click="openMemberPicker"
          )
            MemberAvatar(:member-id="activeMember.id")

      .page-header(v-else)
        h1 {{ activeTab === 'favorites' ? '我的最愛' : '旅遊日誌' }}
        span(v-if="activeTab === 'favorites'") {{ savedPlaceCount }} 個收藏地點
        .favorite-page-actions(v-if="activeTab === 'favorites'")
          button.favorite-refresh(
            type="button"
            :disabled="favoriteListTab !== 'web' && isRefreshingFavorites"
            aria-label="重新整理收藏"
            title="重新整理收藏"
            @click="favoriteListTab === 'web' ? webLinkStore.load() : !favoriteSessionReady ? restoreFavoriteSession() : synchronizeFavorites('manual')"
          ) {{ favoriteListTab !== 'web' && isRefreshingFavorites ? '更新中' : '更新' }}
        IdbBox(
          v-else
          class="eatgomap-backup-button"
          mode="data"
          :url="indexedDbBackupUrl"
          :authorization-token="indexedDbBackupToken"
        )
    section.map-canvas(v-show="activeTab === 'map'" aria-label="大阪難波地圖" :style="{ '--egm-map-inset': mapHost.state.bottomInset + 'px' }")
      .google-map(ref="mapElement" aria-label="Google 地圖")
      .map-status(v-if="mapState !== 'ready'" :class="`map-status-${mapState}`" role="status")
        strong {{ mapState === 'loading' ? '正在載入地圖' : mapState === 'needs-key' ? 'Google 地圖尚未設定' : 'Google 地圖載入失敗' }}
        span {{ mapMessage }}

      template(v-if="mapState !== 'ready'")
        .map-grid(aria-hidden="true")
        .river(aria-hidden="true")
        .road.road-a(aria-hidden="true")
        .road.road-b(aria-hidden="true")
        .road.road-c(aria-hidden="true")
        .district-label.namba-label
          strong 難波
          span Namba
        .district-label.dotonbori-label 道頓堀川
        .district-label.station-label
          span.station-symbol(aria-hidden="true") M
          | 南海難波站

      .legend-card(v-if="!mapHost.state.overlay")
        span
          img.legend-pin(:src="foodMarker" alt="" aria-hidden="true")
          | 美食收藏
        span
          img.legend-pin(:src="foodDoneMarker" alt="" aria-hidden="true")
          | 美食已打卡
        span
          img.legend-pin(:src="spotMarker" alt="" aria-hidden="true")
          | 景點收藏
        span
          img.legend-pin(:src="spotDoneMarker" alt="" aria-hidden="true")
          | 景點已打卡

      button.map-marker(
        v-if="mapState !== 'ready'"
        v-for="place in visiblePlaces"
        :key="place.id"
        type="button"
        :class="[place.tone, { selected: selectedPlaceId === place.id }]"
        :style="place.position"
        :aria-label="`查看 ${place.name}`"
        @click="selectMockPlace(place.id)"
      )
        span.marker-bubble
          img(:src="markerAssetForPlace(place)" alt="" aria-hidden="true")
        span.marker-name {{ place.name }}

      p.location-message(v-if="sessionWaiting || retrying" role="status") {{ syncNotice }}
      p.location-message(v-else-if="locationMessage" role="status" aria-live="polite") {{ locationMessage }}
      .return-banner(v-if="returnPath && activeTab === 'map'" role="status")
        span 加入收藏後，回到日誌繼續補打卡
        button(type="button" @click="goBackToReturnPath") 回到日誌

      button.location-button(
        type="button"
        :aria-label="isLocating ? '正在取得目前位置' : '定位到目前位置'"
        :title="isLocating ? '正在定位…' : '定位到目前位置'"
        :disabled="isLocating"
        @click="locateCurrentPosition"
      )
        svg.location-icon(
          :class="{ locating: isLocating }"
          viewBox="0 0 24 24"
          aria-hidden="true"
          focusable="false"
        )
          path.location-crosshair(d="M12 2v3M12 19v3M2 12h3M19 12h3")
          circle.location-ring(cx="12" cy="12" r="7.5")
          circle.location-center(cx="12" cy="12" r="2")

      template(v-if="!hasSelectedPlace && !mapHost.state.picking")
        section.wishlist-panel(v-if="isWishlistOpen" id="wishlist-panel" aria-label="新店探索")
          button.wishlist-close(type="button" aria-label="關閉新店探索" @click="isWishlistOpen = false") ×
          .wishlist-tabs(role="tablist" aria-label="名單分類")
            button(type="button" role="tab" :class="{ active: wishlistTab === 'explore' }" :aria-selected="wishlistTab === 'explore'" @click="wishlistTab = 'explore'") 新店探索 {{ wishlistTabCounts.explore }}
            button(type="button" role="tab" :class="{ active: wishlistTab === 'recommended' }" :aria-selected="wishlistTab === 'recommended'" @click="wishlistTab = 'recommended'") 推薦 {{ wishlistTabCounts.recommended }}
          label.wishlist-eaten-toggle(v-if="eatenWishlistCount")
            input(v-model="showEatenWishlist" type="checkbox")
            span 顯示已吃過的店
          p.wishlist-empty(v-if="placeExtrasStore.state.syncState === 'error' && !wishlistRows.length") {{ placeExtrasStore.state.error }}
          ol.wishlist-list(v-else-if="visibleWishlistRows.length")
            li(v-for="row in visibleWishlistRows" :key="row.place.id")
              button.wishlist-row(type="button" :class="{ eaten: row.eaten }" @click="selectWishlistPlace(row.place)")
                span.wishlist-avatars(v-if="row.avatars.length" :class="{ pair: row.avatars.length > 1 }" :aria-label="`推薦人：${row.avatars.map(avatar => avatar.name).join('、')}`")
                  MemberAvatar(v-for="avatar in row.avatars" :key="avatar.userId" :user="avatar.user")
                img.wishlist-marker(v-else :src="markerAssetForPlace(row.place)" alt="" aria-hidden="true")
                span.wishlist-text
                  strong {{ row.place.displayName }}
                  span.wishlist-meta
                    span(v-if="row.eaten") 已吃過 ·
                    | {{ row.note }}
                span.wishlist-chevron(aria-hidden="true") ›
          p.wishlist-empty(v-else) {{ placeExtrasStore.state.syncState === 'loading' ? '載入中…' : wishlistTab === 'explore' ? '還沒有想去的新店。打開還沒吃過的收藏店家，按「加入新店探索」。' : '暫無推薦' }}
        section.wishlist-panel(v-if="isUnreadOpen" id="unread-panel" aria-label="新留言")
          button.wishlist-close(type="button" aria-label="關閉新留言清單" @click="isUnreadOpen = false") ×
          h2.unread-title 新留言
          p.wishlist-empty(v-if="!favoriteSessionReady || (unreadLoading && unreadCount === null)" role="status") 正在讀取新留言…
          .wishlist-empty(v-else-if="unreadError" role="alert")
            p {{ unreadError }}
            button(type="button" @click="refreshUnread") 重新載入
          ol.wishlist-list.wishlist-comment-list(v-else-if="unreadRows.length")
            li(v-for="row in unreadRows" :key="row.place_id")
              button.wishlist-row.wishlist-comment-row(type="button" @click="selectUnreadPlace(row)")
                MemberAvatar(:user="row.latest_comment.author")
                span.wishlist-text
                  strong {{ row.name }}
                  span.wishlist-comment-preview {{ row.latest_comment.author.name }} 留言：「{{ row.latest_comment.content }}」
                  span.wishlist-comment-time {{ formatCommentTime(row.latest_comment.created_at) }} · 點擊查看留言
                span.wishlist-comment-side
                  small {{ row.unread_count }} 則未讀
                  span.wishlist-chevron(aria-hidden="true") ›
          p.wishlist-empty(v-else) 目前沒有未讀留言。
        button.ranking-fab.unread-fab(
          type="button"
          :aria-label="(isUnreadOpen ? '關閉新留言' : '開啟新留言') + (unreadCount ? '，' + unreadCount + ' 個地點有未讀留言' : '')"
          :aria-expanded="isUnreadOpen"
          aria-controls="unread-panel"
          title="新留言"
          @click="toggleUnread"
        )
          svg(viewBox="0 0 24 24" aria-hidden="true")
            path(d="M8 19H7l-4 3v-6a5 5 0 0 1-1-3V8a5 5 0 0 1 5-5h10a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5Z")
            path(d="M7 9h10M7 13h6")
          span.unread-badge(v-if="unreadCount" aria-hidden="true") {{ unreadCount > 99 ? '99+' : unreadCount }}
        button.ranking-fab(
          type="button"
          :aria-label="isWishlistOpen ? '關閉新店探索' : '開啟新店探索'"
          :aria-expanded="isWishlistOpen"
          aria-controls="wishlist-panel"
          title="新店探索"
          @click="toggleWishlist"
        )
          svg(viewBox="0 0 24 24" aria-hidden="true" focusable="false")
            //- 指南針：新店探索
            circle(cx="12" cy="12" r="8.5")
            path.ranking-fab-crown(d="m15.5 8.5-2 5-5 2 2-5Z")

      UiSlot(name="eat-go-map-overlay")

      article.favorite-detail-sheet(v-if="selectedFavorite" aria-label="收藏地點詳情")
        header.favorite-detail-header
          .favorite-detail-thumb(aria-hidden="true")
            CoverThumbnail(:place-id="selectedFavorite.id" :fallback="markerAssetForPlace(selectedFavorite)")
          .favorite-detail-title
            span.favorite-detail-kicker ★ 共同收藏
            h2 {{ selectedFavorite.displayName }}
            p {{ selectedFavorite.displayAddress || '地址尚未取得' }}
          .favorite-header-actions
            .favorite-checkin-summary(aria-label="打卡統計")
              span {{ selectedFavorite.check_ins_count || selectedCheckIns.length }} 次
              span {{ selectedFavorite.average_personal_rating !== null && selectedFavorite.average_personal_rating !== undefined ? `平均 ${selectedFavorite.average_personal_rating}` : '尚無評分' }}
            button.favorite-checkin-button(v-if="!isCreatingCheckIn" type="button" @click="beginCheckIn")
              span.checkin-button-icon(aria-hidden="true") ✓
              span 打卡
          button.close-card(type="button" aria-label="關閉地點卡片" @click="closePlaceCard") ×

        //- 新店探索／推薦：已收藏的店才會出現在這張卡片，因此按鈕只在收藏後顯示
        .favorite-mark-bar
          button.favorite-mark-button(
            v-for="kind in visibleMarkKinds"
            :key="kind"
            type="button"
            :class="{ active: hasMyMark(selectedFavorite.id, kind), [kind]: true }"
            :aria-pressed="hasMyMark(selectedFavorite.id, kind)"
            :disabled="Boolean(markSaving)"
            @click="toggleMark(selectedFavorite, kind)"
          )
            template(v-if="kind === 'want'") {{ hasMyMark(selectedFavorite.id, 'want') ? '🧭 在新店探索' : '＋ 加入新店探索' }}
            template(v-else) {{ myRecommendLevel(selectedFavorite.id) ? `👍 ${recommendLevelLabel(myRecommendLevel(selectedFavorite.id))}` : '推薦' }}
          UiSlot(name="eat-go-map-place-actions")
          a.favorite-source-link(v-if="sourceArticles.length === 1" :href="sourceArticles[0].url" target="_blank" rel="noopener noreferrer") 📰 來源文章
          button.favorite-source-link(v-else-if="sourceArticles.length" type="button" :disabled="activitySaving" @click="favoriteDetailTab = 'info'") 📰 來源文章 {{ sourceArticles.length }}
          span.favorite-mark-summary(v-if="markSummary(selectedFavorite.id)") {{ markSummary(selectedFavorite.id) }}
          span.favorite-mark-error(v-if="markMessage" role="alert") {{ markMessage }}
        .recommend-picker-backdrop(v-if="isRecommendPickerOpen" @click.self="isRecommendPickerOpen = false")
          .recommend-picker(role="dialog" aria-modal="true" aria-label="選擇推薦指數")
            strong 推薦指數
            button.recommend-level(
              v-for="option in RECOMMEND_LEVELS"
              :key="option.level"
              type="button"
              :class="[`level-${option.level}`, { active: myRecommendLevel(selectedFavorite.id) === option.level }]"
              @click="chooseRecommendLevel(selectedFavorite, option.level)"
            ) {{ option.label }}
            button.recommend-cancel(v-if="myRecommendLevel(selectedFavorite.id)" type="button" @click="chooseRecommendLevel(selectedFavorite, null)") 取消推薦
            button.recommend-close(type="button" @click="isRecommendPickerOpen = false") 關閉

        nav.favorite-detail-tabs(role="tablist" aria-label="地點內容")
          button(type="button" role="tab" :disabled="activitySaving" :aria-selected="favoriteDetailTab === 'info'" :class="{ active: favoriteDetailTab === 'info' }" @click="favoriteDetailTab = 'info'") 資訊
          button(type="button" role="tab" :disabled="activitySaving" :aria-selected="favoriteDetailTab === 'checkins'" :class="{ active: favoriteDetailTab === 'checkins' }" @click="favoriteDetailTab = 'checkins'") 打卡
          button(type="button" role="tab" :disabled="activitySaving" :aria-selected="favoriteDetailTab === 'comments'" :class="{ active: favoriteDetailTab === 'comments' }" @click="favoriteDetailTab = 'comments'") 留言

        .favorite-detail-panel(v-if="!activityLoading && !activityError && favoriteDetailTab === 'info'")
          PhotoPicker(:key="[selectedFavorite.id, activeMember?.id, activeTab].join('-')" label="地點主圖" :limit="1" kind="place" :target-id="selectedFavorite.id" :verified="favoriteSessionReady")
          .favorite-info-row
            span.detail-icon ◉
            div
              strong 地點資訊
              p {{ selectedFavorite.displayAddress || '尚無地址資料' }}
          .favorite-info-row(v-if="selectedFavorite.phone")
            span.detail-icon ☎
            div
              strong 電話
              p {{ selectedFavorite.phone }}
          .favorite-info-row
            span.detail-icon ▣
            div
              strong 收藏備註
              p {{ selectedFavorite.personalNote || '還沒有留言，之後可以在收藏清單新增自己的備註。' }}
          .favorite-info-row(v-if="sourceArticles.length")
            span.detail-icon ↗
            div
              strong 來源文章
              p(v-for="article in sourceArticles" :key="article.id")
                a.favorite-source-title(:href="article.url" target="_blank" rel="noopener noreferrer") {{ article.title || article.preview_description || article.url }}
          .favorite-info-row
            span.detail-icon #
            div.favorite-theme-block
              strong 主題
              .favorite-theme-chips
                span.favorite-theme-chip(v-for="theme in placeThemes(selectedFavorite.id)" :key="theme.id")
                  | {{ theme.name }}
                  button(type="button" :aria-label="`拿掉主題 ${theme.name}`" :disabled="themeSaving" @click="removeThemeFromPlace(selectedFavorite, theme)") ×
                button.favorite-theme-add(type="button" :aria-expanded="isThemePickerOpen" @click="toggleThemePicker") {{ isThemePickerOpen ? '完成' : '＋ 主題' }}
              .favorite-theme-picker(v-if="isThemePickerOpen")
                .favorite-theme-options(v-if="availableThemes(selectedFavorite.id).length")
                  button(
                    v-for="theme in availableThemes(selectedFavorite.id)"
                    :key="theme.id"
                    type="button"
                    :disabled="themeSaving"
                    @click="addThemeToPlace(selectedFavorite, theme)"
                  ) ＋ {{ theme.name }}
                form.favorite-theme-new(@submit.prevent="createAndAddTheme(selectedFavorite)")
                  input(v-model="newThemeName" type="text" maxlength="20" placeholder="新增主題，例如：火鍋" aria-label="新增主題名稱")
                  button(type="submit" :disabled="themeSaving || !newThemeName.trim()") 新增
              p.favorite-theme-error(v-if="themeMessage" role="alert") {{ themeMessage }}
        p.activity-state(v-if="activityLoading") 正在讀取打卡與留言…
        p.activity-state.error(v-else-if="activityError" role="alert") {{ activityError }}

        .favorite-detail-panel.checkin-panel(v-if="!activityLoading && !activityError && favoriteDetailTab === 'checkins'")
          form.mock-checkin-form(v-if="isCreatingCheckIn" @submit.prevent="saveCheckIn")
            .mock-form-heading
              strong {{ savedCheckIn ? '打卡已儲存' : editingCheckInId ? '編輯打卡' : '新增打卡' }}
              button(type="button" :disabled="activitySaving" @click="finishCheckInForm") {{ savedCheckIn ? '返回清單' : '取消' }}
            fieldset.checkin-fields(v-if="!savedCheckIn" :disabled="activitySaving")
              label.mock-field-label(v-if="!editingCheckInId")
                | 打卡方式
                select(v-model="checkInDraft.mode")
                  option(value="realtime") 現在打卡
                  option(value="backfill") 補登打卡
              .checkin-date-fields(v-if="checkInDraft.mode === 'backfill' || editingCheckInId")
                label.mock-field-label
                  | 造訪日期
                  input(v-model="checkInDraft.visitedDate" type="date" required)
                label.mock-field-label
                  | 造訪時間（可留空）
                  input(v-model="checkInDraft.visitedTime" type="time" step="1")
              label.mock-field-label
                | 時區
                input(v-model="checkInDraft.timezone" type="text" required placeholder="Asia/Taipei")
              .mock-field-label
                span 這次評幾分？
                small.rating-hint 有評分才算吃過；只打卡沒評分的店仍可放在新店探索
                .rating-picker(role="group" aria-label="選擇整數評分")
                  button(
                    v-for="rating in 5"
                    :key="rating"
                    type="button"
                    :aria-label="`${rating} 分`"
                    :aria-pressed="Number(checkInDraft.rating) === rating"
                    :class="{ selected: Number(checkInDraft.rating) >= rating }"
                    @click="checkInDraft.rating = rating"
                  )
                    MemberAvatar(:user="activePartnerUser")
              label.mock-field-label(for="mock-checkin-note") 留下這次的心得
              textarea#mock-checkin-note(v-model="checkInDraft.comment" rows="3" maxlength="2000" placeholder="例如：餐點、氣氛或下次想試的菜色…")
            PhotoPicker(v-if="!editingCheckInId || remainingPhotoSlots" ref="checkInPicker" label="打卡照片" kind="checkIn" :limit="editingCheckInId ? remainingPhotoSlots : 3" :verified="favoriteSessionReady" :locked="activitySaving || !!savedCheckIn")
            p(v-else) 目前無法追加照片，請確認照片數量及打卡權限。
            p(v-if="checkInMessage" role="status") {{ checkInMessage }}
            button.mock-save-button(v-if="!savedCheckIn || (savedCheckIn.id > 0 && checkInPicker?.pending && !checkInPicker?.uncertain)" type="submit" :disabled="activitySaving || checkInPicker?.processing")
              | {{ activitySaving ? (savedCheckIn ? '照片上傳中…' : '儲存中…') : checkInPicker?.processing ? '處理照片中…' : savedCheckIn ? '重試未完成照片' : '儲存打卡' }}
          template(v-else)
            .checkin-record(v-for="checkin in selectedCheckIns" :key="checkin.id")
              .checkin-avatar(aria-hidden="true")
                MemberAvatar(:user="checkin.user")
              .checkin-copy
                .checkin-meta
                  strong {{ checkin.user?.display_name || '使用者' }}
                  time {{ checkin.visited_date }} {{ checkin.visited_time || '' }}
                .checkin-rating(v-if="checkin.personal_rating !== null" :aria-label="`${checkin.personal_rating} 顆星`")
                  RatingAvatar(
                    v-for="ratingIcon in Math.ceil(Number(checkin.personal_rating))"
                    :key="ratingIcon"
                    :user="checkin.user"
                    :half="ratingIcon > Math.floor(Number(checkin.personal_rating))"
                  )
                p {{ checkin.comment || '這次到訪沒有留下文字心得。' }}
                CheckInPhotos(
                  v-if="checkin.photo_count > 0 && favoriteSessionReady"
                  :key="activePartnerUser?.id"
                  :check-in-id="checkin.id"
                  :can-delete="!!activePartnerUser && checkin.user?.id === activePartnerUser.id"
                  @count="checkin.photo_count = $event"
                )
                .record-actions(v-if="activePartnerUser && checkin.user?.id === activePartnerUser.id")
                  button(type="button" @click="beginEditCheckIn(checkin)") 編輯
                  button(type="button" @click="removeCheckIn(checkin)") 刪除
            p.activity-empty(v-if="!selectedCheckIns.length") 還沒有打卡紀錄。

        .favorite-detail-panel.comments-panel(v-if="!activityLoading && !activityError && favoriteDetailTab === 'comments'")
          .comments-preview-content
            .comment-list(ref="commentList" aria-live="polite")
              .comment-row(v-for="comment in selectedComments" :key="comment.id" :data-comment-id="comment.id" :class="{ mine: comment.user?.id === activePartnerUser?.id }")
                .comment-avatar(v-if="comment.user?.id !== activePartnerUser?.id" aria-hidden="true")
                  MemberAvatar(:user="comment.user")
                .comment-content
                  strong(v-if="comment.user?.id !== activePartnerUser?.id") {{ comment.user?.display_name || '使用者' }}
                  p {{ comment.content }}
                  time(:datetime="comment.created_at" :title="comment.created_at") {{ formatCommentTime(comment.created_at) }}
                    span(v-if="comment.user?.id === activePartnerUser?.id && comment.read_at" :title="formatCommentTime(comment.read_at)")  · 已讀
                  .record-actions(v-if="comment.user?.id === activePartnerUser?.id")
                    button(type="button" @click="beginEditComment(comment)") 編輯
                    button(type="button" @click="removeComment(comment)") 刪除
                .comment-avatar(v-if="comment.user?.id === activePartnerUser?.id" aria-hidden="true")
                  MemberAvatar(:user="comment.user")
              p.activity-empty(v-if="!selectedComments.length") 還沒有留言。
            button.read-retry(v-if="readFailed" type="button" @click="retryRead") 已讀狀態未更新，點此重試
            form.comment-composer(@submit.prevent="submitComment")
              input(v-model="commentDraft" type="text" maxlength="2000" :placeholder="editingCommentId ? '修改留言…' : '留言討論這個地點…'" aria-label="輸入地點留言")
              button(type="submit" :disabled="!commentDraft.trim() || activitySaving" :aria-label="editingCommentId ? '更新留言' : '送出留言'") {{ editingCommentId ? '✓' : '➤' }}

      article.place-card(v-else-if="hasSelectedPlace" :class="{ 'poi-action-card': selectedMapPoi }")
        button.close-card(type="button" aria-label="關閉地點卡片" @click="closePlaceCard") ×
        .place-thumb(v-if="!selectedMapPoi" aria-hidden="true")
          img(:src="selectedPlaceMarker" alt="")
        .place-card-content
          .place-heading
            div
              span.place-kicker {{ selectedPlaceKicker }}
              h2 {{ activePlace.name }}
            button.bookmark-button(
              v-if="!selectedMapPoi && !selectedFavorite"
              type="button"
              :class="{ saved: selectedPlaceIsSaved }"
              :aria-label="selectedPlaceIsSaved ? '取消收藏此地點' : '收藏此地點'"
              @click="toggleSearchedPlaceSaved"
            ) {{ selectedPlaceIsSaved ? '◆' : '◇' }}
          p {{ selectedPlaceDetail }}
          .place-actions(:class="{ 'single-action': !showNewFavoriteCategoryPicker }")
            .place-category-picker(v-if="showNewFavoriteCategoryPicker" role="group" aria-label="收藏分類")
              button(
                type="button"
                :class="{ selected: searchedFavoriteCategory === 'food' }"
                :aria-pressed="searchedFavoriteCategory === 'food'"
                @click="searchedFavoriteCategory = 'food'"
              ) 美食
              button(
                type="button"
                :class="{ selected: searchedFavoriteCategory === 'attraction' }"
                :aria-pressed="searchedFavoriteCategory === 'attraction'"
                @click="searchedFavoriteCategory = 'attraction'"
              ) 景點
            button.primary-action(
              type="button"
              :disabled="Boolean(selectedMapPoi && (selectedPlaceIsSaved || isSavingFavorite))"
              @click="handlePlacePrimaryAction"
            ) {{ isSavingFavorite && selectedMapPoi ? '加入中…' : selectedPlaceAction }}

    section.favorites-page(v-if="activeTab === 'favorites'" ref="favoritesPageElement" aria-label="收藏地點列表")
      .favorite-list-tabs(role="tablist" aria-label="收藏範圍")
        button(type="button" role="tab" :aria-selected="favoriteListTab === 'nearby'" :class="{ selected: favoriteListTab === 'nearby' }" @click="favoriteListTab = 'nearby'") 附近收藏
        button(type="button" role="tab" :aria-selected="favoriteListTab === 'all'" :class="{ selected: favoriteListTab === 'all' }" @click="favoriteListTab = 'all'") 所有收藏
        button(type="button" role="tab" :aria-selected="favoriteListTab === 'web'" :class="{ selected: favoriteListTab === 'web' }" @click="favoriteListTab = 'web'") 網路收集
      WebCollection(v-if="favoriteListTab === 'web' && !selectingMember && (sessionWaiting || favoriteSessionReady)" :key="activeMember?.id" :view="webView" :places="allFavorites" :places-ready="favoriteSessionReady && favoriteStore.state.allSyncState === 'ready'" :finder="placeFinder" :finder-ready="placesReady" :category="defaultFavoriteCategory()" @show-place="showLinkedPlace" @reselect="openMemberPicker")
      p.favorites-notice(v-if="favoriteListTab === 'web' && (selectingMember || (!sessionWaiting && !favoriteSessionReady))") {{ selectingMember ? '正在連線…' : '請先選擇使用者以查看網路收集。' }}
      p.favorites-notice(v-if="favoriteListTab !== 'web' && (sessionWaiting || retrying)" role="status") {{ syncNotice }}
      p.favorites-notice(v-else-if="favoriteListTab === 'nearby' && !currentCoordinates") {{ favoriteLocationState === 'loading' ? '正在取得位置，取得後即可從本機收藏篩選附近地點…' : '無法取得位置，請允許定位或改看「所有收藏」。' }}
      p.favorites-notice(v-else-if="favoriteListTab === 'nearby' && favoriteLocationSource === 'cached'") {{ favoriteLocationState === 'loading' ? '正在取得最新位置；先依兩小時內的上次位置顯示附近快取。' : '無法取得最新位置；目前依上次位置顯示附近快取。' }}
      p.favorites-notice(v-else-if="favoriteListTab !== 'web' && favoriteListState === 'ready'") {{ favoriteListTab === 'nearby' ? `目前位置附近 ${selectedRadiusKm()} 公里的收藏` : `全部 ${favoriteListItems.length} 個收藏` }}。共同收藏以後端資料為準。
      p.favorites-notice(v-else-if="favoriteListTab !== 'web' && favoriteCacheReady && favoriteStore.state.cachedItems.length") {{ favoriteListState === 'error' ? '後端暫時無法連線' : '後端仍在回應' }}，目前先顯示這台裝置儲存的收藏；資料可能不是最新，暫時無法編輯。
      p.favorites-notice(v-else-if="favoriteListTab !== 'web' && favoriteListState === 'loading'") 正在載入收藏清單…
      p.favorites-notice(v-else-if="favoriteListTab !== 'web'") 後端暫時無法連線，這台裝置沒有可顯示的收藏快取。
      .favorites-list(v-if="favoriteListTab !== 'web' && visibleFavoriteList.length")
        article.favorite-item(v-for="place in visibleFavoriteList" :key="place.id")
          .favorite-thumb(aria-hidden="true")
            CoverThumbnail(:place-id="place.id" :fallback="favoriteListMarker(place)")
          .favorite-item-content
            span.favorite-kicker {{ place.kind === 'poi' ? 'Google 地圖地標' : '搜尋地點' }}
            template(v-if="editingFavoriteId === place.id")
              .favorite-category-picker(role="group" aria-label="選擇收藏分類")
                button(
                  type="button"
                  :class="{ selected: editFavoriteCategory === 'food' }"
                  :aria-pressed="editFavoriteCategory === 'food'"
                  @click="editFavoriteCategory = 'food'"
                )
                  img(:src="foodMarker" alt="" aria-hidden="true")
                  span 美食
                button(
                  type="button"
                  :class="{ selected: editFavoriteCategory === 'attraction' }"
                  :aria-pressed="editFavoriteCategory === 'attraction'"
                  @click="editFavoriteCategory = 'attraction'"
                )
                  img(:src="spotMarker" alt="" aria-hidden="true")
                  span 景點
              input.favorite-edit-input(v-model="editFavoriteName" type="text" maxlength="255" placeholder="輸入自訂名稱" aria-label="自訂收藏名稱")
              input.favorite-edit-input(v-model="editFavoriteAddress" type="text" maxlength="1000" placeholder="輸入自訂地址或備註" aria-label="自訂收藏地址或備註")
              input.favorite-edit-input(v-model="editFavoritePhone" type="tel" maxlength="255" placeholder="輸入自訂電話" aria-label="自訂收藏電話")
              textarea.favorite-edit-input(v-model="editFavoriteNote" maxlength="5000" placeholder="輸入兩人共用的地點備註" aria-label="共同地點備註")
              p.favorite-edit-hint 分類與這些欄位會寫入後端，Tako 與 Julie 看到相同內容；清空後儲存會移除該值。
              .favorite-edit-actions
                button.favorite-details-button(type="button" @click="saveFavoriteLabels(place)") 儲存
                button.favorite-details-button(type="button" @click="cancelFavoriteEdit") 取消
            template(v-else)
              button.favorite-name-button(type="button" title="點擊編輯收藏名稱" :disabled="favoriteListState !== 'ready'" @click="beginFavoriteEdit(place)") {{ place.displayName }}
              p 收藏分類：{{ place.category === 'attraction' ? '景點' : '美食' }}
              p(v-if="place.displayAddress") {{ place.displayAddress }}
              p(v-else-if="place.coordinates") {{ place.coordinates.lat.toFixed(5) }}, {{ place.coordinates.lng.toFixed(5) }}
              p(v-else) Google Place ID：{{ place.google_place_id }}
              p(v-if="place.phone") 電話：{{ place.phone }}
              p(v-if="place.personalNote") 共同備註：{{ place.personalNote }}
              p.favorite-refresh-error(v-if="place.detailsRefreshError" :title="place.detailsRefreshError") 查詢錯誤：{{ place.detailsRefreshError }}
              button.favorite-details-button(type="button" :disabled="favoriteListState !== 'ready' || !Place || loadingFavoriteIds.has(place.id) || place.detailsRefreshFailures >= 2" @click="refreshFavoriteDetails(place)")
                | {{ loadingFavoriteIds.has(place.id) ? '更新中…' : place.detailsRefreshFailures >= 2 ? '已停止查詢（失敗 2 次）' : '重新查詢地點資料' }}
          button.remove-favorite(type="button" :disabled="favoriteListState !== 'ready'" :aria-label="`移除 ${place.displayName} 收藏`" @click="removeSavedPlace(place.id)") 移除
      .favorite-pagination(v-if="favoriteListTab !== 'web' && favoriteListItems.length > FAVORITE_PAGE_SIZE_OPTIONS[0]")
        .favorite-page-nav(v-if="favoriteListPageCount > 1")
          button(type="button" :disabled="favoritePage <= 1" @click="favoritePage -= 1") 上一頁
          span 第 {{ favoritePage }} / {{ favoriteListPageCount }} 頁
          button(type="button" :disabled="favoritePage >= favoriteListPageCount" @click="favoritePage += 1") 下一頁
        //- 外觀與換頁按鈕一致；透明原生選單疊在上方負責操作，字級 16px 避免 iOS 聚焦放大。
        label.favorite-page-size
          span.favorite-page-size-face(aria-hidden="true") 每頁 {{ favoritePageSize }} 筆 ▾
          select(v-model.number="favoritePageSize" aria-label="每頁顯示筆數")
            option(v-for="size in FAVORITE_PAGE_SIZE_OPTIONS" :key="size" :value="size") 每頁 {{ size }} 筆
      .favorites-empty(v-if="favoriteListTab !== 'web' && !visibleFavoriteList.length && (currentCoordinates || favoriteListTab === 'all') && (favoriteListState === 'ready' || (favoriteCacheReady && favoriteStore.state.cachedItems.length))")
        span.favorites-empty-icon(aria-hidden="true") ♢
        h2 還沒有收藏地點
        p 在地圖上點選地標，再加入收藏，就會出現在這裡。
        button.return-map-button(type="button" @click="openTab('map')") 回到地圖

    BottomNav(:favorite-count="savedPlaceCount")

  aside.prototype-note
    span.prototype-tag VISUAL PROTOTYPE
    h2 先把旅行的期待，放進地圖裡。
    p 使用 Google 地圖底圖；收藏、打卡與留言已串接合作方 API，旅遊日誌目前為展示資料。
    .note-list
      span
        b 01
        | 探索附近美食與景點
      span
        b 02
        | 收藏兩人共同想去的地方
      span
        b 03
        | 從一個地點開始留下旅程
</template>

<style lang="sass">
.map-home
  --egm-green-900: #1c3e3e
  --egm-green-800: #376768
  --egm-green-700: #5b8383
  --egm-green-100: #dcece5
  --egm-coral: #ec6b4f
  --egm-ink: #132727
  --egm-muted: #6f7b78
  min-height: 100dvh
  display: grid
  grid-template-columns: minmax(360px, 500px) minmax(280px, 420px)
  align-items: center
  justify-content: center
  gap: clamp(44px, 7vw, 112px)
  padding: clamp(24px, 4vw, 64px)
  overflow: hidden
  background: radial-gradient(circle at 15% 12%, rgba(236, 107, 79, .13), transparent 30%), radial-gradient(circle at 88% 88%, rgba(91, 131, 131, .17), transparent 31%), #f4efe7
  color: var(--egm-ink)

.app-frame
  width: min(100%, 460px)
  height: min(900px, calc(100dvh - 48px))
  min-height: 680px
  display: grid
  --egm-nav-height: 52px
  --egm-nav-bottom: max(24px, calc(env(safe-area-inset-bottom) + 8px))
  --egm-nav-clearance: calc(var(--egm-nav-height) + var(--egm-nav-bottom) + 10px)
  grid-template-rows: auto minmax(0, 1fr)
  position: relative
  overflow: hidden
  border: 10px solid #162121
  border-radius: 42px
  background: #fffdf9
  box-shadow: 0 36px 80px rgba(34, 49, 49, .24), inset 0 0 0 2px rgba(255,255,255,.18)

.map-header
  position: relative
  z-index: 20
  padding: 10px 14px 14px
  background: #fbfaf8
  color: var(--egm-ink)
  border-bottom: 1px solid #dededb

.map-header-page
  padding-top: 12px
  padding-bottom: 12px

.page-header
  flex-wrap: wrap
  display: flex
  align-items: baseline
  justify-content: space-between
  min-height: 36px

.page-header h1
  margin: 0
  font-size: var(--egm-text-18)
  font-weight: 900

.page-header span
  color: var(--egm-muted)
  font-size: var(--egm-text-12)

.favorite-page-actions
  flex: 0 0 auto
  display: flex
  align-items: center
  gap: 8px
  flex-wrap: nowrap

.favorite-refresh
  min-height: 36px
  padding: 0 12px
  border: 0
  border-radius: 999px
  background: var(--egm-green-100)
  color: var(--egm-green-900)
  font-weight: 800
  cursor: pointer

  &:disabled
    cursor: wait
    opacity: .6


.brand-row,
.search-row
  display: flex
  align-items: center
  gap: 9px

.brand-row
  justify-content: space-between

// 頁首固定一排。放不下時依序收起「附近」、分類小圖與品牌文字，寬度依字級而定。
=compact-header($small, $standard, $large)
  @media (max-width: $standard)
    html:not([data-egm-text-size="small"]) &
      @content
  @media (max-width: $small)
    html[data-egm-text-size="small"] &
      @content
  @media (max-width: $large)
    html[data-egm-text-size="large"] &
      @content

.distance-prefix
  white-space: pre
  +compact-header(376px, 410px, 442px)
    display: none

.mode-chip .filter-chip-icon
  +compact-header(344px, 374px, 402px)
    display: none

.brand-home-button .brand-home-copy
  +compact-header(318px, 350px, 376px)
    display: none

.brand-home-button:has(.brand-home-copy)
  +compact-header(318px, 350px, 376px)
    padding-right: 4px

.brand-home-button
  flex: 0 0 auto
  display: flex
  align-items: center
  gap: 5px
  padding: 4px 9px 4px 4px
  border: 0
  border-radius: 14px
  background: var(--egm-green-800)
  color: #fffdf9
  box-shadow: 0 3px 9px rgba(38, 74, 74, .18)
  cursor: pointer
  transition: transform 160ms ease, box-shadow 160ms ease

.brand-home-button:hover
  transform: translateY(-1px)
  box-shadow: 0 5px 12px rgba(38, 74, 74, .24)

.brand-home-icon
  width: 42px
  height: 42px
  display: block
  border-radius: 10px
  object-fit: contain

.brand-home-label
  display: block
  font-size: var(--egm-text-11)
  font-weight: 900
  line-height: 1
  letter-spacing: -.02em
  white-space: nowrap

.brand-home-copy
  display: grid
  gap: 2px
  text-align: left

.brand-home-version
  display: block
  color: rgba(255, 253, 249, .72)
  font-size: var(--egm-text-08)
  font-weight: 700
  letter-spacing: .04em
  line-height: 1
  white-space: nowrap

.search-row
  margin-top: 10px

.search-avatar
  flex: 0 0 40px
  width: 40px
  height: 40px
  display: block
  padding: 0
  border: 0
  border-radius: 50%
  overflow: hidden
  background: transparent
  cursor: pointer

.search-avatar .member-avatar-image
  display: block
  width: 100%
  height: 100%
  object-fit: contain

.member-picker
  position: fixed
  inset: 0
  width: 100%
  height: 100%
  max-width: none
  max-height: none
  margin: 0
  padding: 0
  border: 0
  background: radial-gradient(ellipse at top, #e4f0eb, #fbfaf8 70%)
  color: var(--egm-ink)

.member-picker[open]
  display: grid
  place-items: center

.member-picker-content
  width: min(100%, 400px)
  padding: 32px 20px
  text-align: center

.member-picker-icon
  width: 96px
  height: 96px
  display: block
  margin: 0 auto 12px
  border-radius: 22px
  box-shadow: 0 14px 34px rgba(25, 51, 51, .16)

.member-picker-brand
  display: block
  color: var(--egm-green-800)
  font-size: var(--egm-text-26)
  font-weight: 900

.member-picker-content h1
  margin: 12px 0 6px
  font-size: var(--egm-text-27)

.member-picker-content p
  margin: 0 0 24px
  color: var(--egm-muted)
  font-size: var(--egm-text-14)

.member-options
  display: grid
  grid-template-columns: repeat(2, minmax(0, 1fr))
  gap: 12px

.member-option
  display: grid
  justify-items: center
  gap: 12px
  padding: 16px 10px
  border: 1px solid #cbded6
  border-radius: 20px
  background: #fff
  color: var(--egm-green-900)
  font-weight: 800
  cursor: pointer

.member-option:hover,
.member-option-current
  background: #e9f2ee
  border-color: var(--egm-green-700)

.member-option .member-avatar-image
  width: 80px
  height: 80px
  object-fit: contain

.member-display-settings
  margin-top: 24px
  text-align: left

.member-display-title
  display: block
  margin-bottom: 10px
  font-size: var(--egm-text-14)
  font-weight: 700

.member-text-options
  display: grid
  grid-template-columns: repeat(3, 1fr)
  gap: 10px

.member-text-options button
  padding: 10px
  border: 1px solid var(--egm-green-700)
  border-radius: 12px
  background: white
  color: var(--egm-green-900)
  cursor: pointer

.member-text-options button.active
  background: #e9f2ee
  font-weight: 800

// 其他模組掛在會員視窗的設定區塊共用樣式。
.member-extra
  margin-top: 24px
  text-align: left

.member-extra-title
  display: block
  margin-bottom: 6px
  font-size: var(--egm-text-14)
  font-weight: 700

.member-picker-content .member-extra-note
  margin: 0 0 10px
  font-size: var(--egm-text-12)
  line-height: 1.6

.member-picker-content .member-extra-url
  margin: 0 0 8px
  padding: 10px
  border-radius: 10px
  background: white
  color: var(--egm-ink)
  font-size: var(--egm-text-11)
  overflow-wrap: anywhere
  user-select: all

.member-extra-actions
  display: flex
  flex-wrap: wrap
  gap: 8px
  margin-bottom: 10px

.member-extra-actions button, .member-extra-actions a
  flex: 1 1 130px
  min-height: 44px
  display: grid
  place-items: center
  padding: 8px 12px
  border: 1px solid var(--egm-green-700)
  border-radius: 12px
  background: white
  color: var(--egm-green-900)
  font-size: var(--egm-text-12)
  font-weight: 700
  text-align: center
  text-decoration: none
  cursor: pointer

.member-extra-actions button:disabled
  opacity: .55

.member-extra-check
  min-height: 44px
  display: flex
  align-items: center
  gap: 9px
  font-size: var(--egm-text-13)

.member-extra-check input
  width: 20px
  height: 20px
  accent-color: var(--egm-green-800)

.member-picker-cancel
  margin-top: 18px
  padding: 8px 16px
  border: 0
  background: transparent
  color: var(--egm-green-900)
  cursor: pointer

.search-box
  height: 40px
  flex: 1
  min-width: 0
  display: flex
  align-items: center
  gap: 8px
  padding: 0 14px
  border-radius: 17px
  background: #e9ebeb

.search-area
  position: relative
  flex: 1
  min-width: 0

.search-area .search-box
  width: 100%

.search-icon
  width: 18px
  height: 18px
  flex: 0 0 18px
  fill: none
  stroke: #606665
  stroke-width: 2.5
  stroke-linecap: round

.search-box input
  flex: 1
  min-width: 0
  border: 0
  outline: 0
  background: transparent
  color: var(--egm-ink)
  font-size: var(--egm-text-14)

.search-box input::placeholder
  color: #858e8b

.search-suggestions
  position: absolute
  z-index: 40
  top: calc(100% + 7px)
  left: 0
  right: 0
  display: grid
  max-height: min(45dvh, 320px)
  overflow-y: auto
  padding: 6px
  border: 1px solid rgba(19, 39, 39, .1)
  border-radius: 15px
  background: #fffdf9
  box-shadow: 0 12px 28px rgba(18, 34, 34, .22)
  color: var(--egm-ink)

.search-suggestion
  display: flex
  align-items: center
  gap: 10px
  min-height: 44px
  padding: 8px 10px
  border: 0
  border-radius: 10px
  background: transparent
  color: inherit
  text-align: left
  font: inherit
  font-size: var(--egm-text-13)
  cursor: pointer

.search-suggestion:hover,
.search-suggestion:focus-visible
  outline: 0
  background: #e8f2ee

.suggestion-icon
  flex: 0 0 auto
  color: var(--egm-green-700)
  font-size: var(--egm-text-18)

.search-feedback
  margin: 0
  padding: 10px
  color: var(--egm-muted)
  font-size: var(--egm-text-12)

.filter-row
  display: grid
  grid-template-columns: repeat(2, max-content)
  gap: clamp(4px, 1.4vw, 8px)

.filter-chip
  min-height: 32px
  display: flex
  align-items: center
  justify-content: center
  gap: 6px
  padding: 0 clamp(7px, 2vw, 13px)
  white-space: nowrap
  border: 1px solid #bfc4c3
  border-radius: 999px
  background: transparent
  color: #343a39
  font-weight: 800
  font-size: var(--egm-text-12)
  cursor: pointer
  transition: transform 160ms ease, background 160ms ease, color 160ms ease

.filter-chip:hover
  transform: translateY(-1px)

.filter-chip.active
  border-color: transparent
  background: #d9e9e2
  color: var(--egm-green-900)

.filter-chip-icon
  width: 22px
  height: 22px
  flex: 0 0 auto
  object-fit: contain

.filter-chip-icon-brand
  border-radius: 6px

.distance-chip
  position: relative
  cursor: pointer

// 原生選單覆蓋在膠囊上且透明，手機點選時開啟系統選擇器，外觀仍維持膠囊樣式
.distance-select
  position: absolute
  inset: 0
  width: 100%
  height: 100%
  opacity: 0
  cursor: pointer
  font-size: var(--egm-text-16)

.distance-chip:focus-within
  outline: 2px solid var(--egm-green-900)
  outline-offset: 2px

.chevron
  width: 7px
  height: 7px
  margin: -3px 2px 0 3px
  border-right: 2px solid currentColor
  border-bottom: 2px solid currentColor
  transform: rotate(45deg)

.map-canvas
  position: relative
  overflow: clip
  background: #e8e2d5

.favorite-detail-sheet
  position: absolute
  z-index: 11
  left: 12px
  right: 12px
  bottom: var(--egm-nav-clearance)
  display: grid
  // 標頭、新店探索／推薦列、分頁、內容
  grid-template-rows: auto auto auto minmax(150px, 1fr)
  max-height: min(61vh, 510px)
  min-height: 320px
  overflow: hidden
  border: 1px solid rgba(255,255,255,.9)
  border-radius: 20px
  background: rgba(255,253,249,.98)
  box-shadow: 0 15px 38px rgba(29, 48, 48,.25)
  backdrop-filter: blur(14px)

.favorite-detail-header
  position: relative
  display: grid
  grid-template-columns: 54px minmax(0, 1fr) auto
  align-items: center
  gap: 10px
  padding: 13px 38px 12px 13px
  border-bottom: 1px solid #ecebe6

.favorite-detail-thumb
  width: 54px
  height: 54px
  display: grid
  place-items: center
  border-radius: 12px
  background: linear-gradient(145deg, #d7e4df, #acbebe)
  color: white
  font-size: var(--egm-text-24)

.favorite-detail-title
  min-width: 0

.favorite-detail-kicker
  color: #7d55c7
  font-size: var(--egm-text-10)
  font-weight: 800

.favorite-detail-title h2
  overflow: hidden
  margin: 2px 0
  font-size: var(--egm-text-16)
  line-height: 1.25
  text-overflow: ellipsis
  white-space: nowrap

.favorite-detail-title p
  overflow: hidden
  margin: 0
  color: #707b77
  font-size: var(--egm-text-10)
  text-overflow: ellipsis
  white-space: nowrap

.favorite-header-actions
  display: grid
  justify-items: end
  gap: 4px

.favorite-checkin-summary
  display: flex
  justify-content: flex-end
  gap: 7px
  padding-right: 2px
  color: #6a7571
  font-size: var(--egm-text-09)
  font-weight: 800
  white-space: nowrap

.favorite-checkin-button
  display: flex
  align-items: center
  justify-self: end
  gap: 6px
  min-width: 64px
  padding: 5px 9px 5px 6px
  border: 1px solid #3d7979
  border-radius: 10px
  background: #f2f7f5
  color: #326262
  font-size: var(--egm-text-11)
  font-weight: 800
  white-space: nowrap
  cursor: pointer

.checkin-button-icon
  width: 22px
  height: 22px
  display: grid
  place-items: center
  border-radius: 50%
  background: #3b7676
  color: white
  font-size: var(--egm-text-12)
  font-weight: 900

.favorite-detail-header .close-card
  top: 5px
  right: 7px

.favorite-detail-tabs
  display: grid
  grid-template-columns: repeat(3, 1fr)
  padding: 0 12px
  border-bottom: 1px solid #e7e8e4

.favorite-detail-tabs button
  min-height: 40px
  border: 0
  border-bottom: 3px solid transparent
  background: transparent
  color: #58635f
  font-size: var(--egm-text-12)
  font-weight: 800
  cursor: pointer

.favorite-detail-tabs button.active
  border-bottom-color: #397070
  color: #305e5e

.favorite-detail-panel
  min-height: 0
  overflow-y: auto
  overscroll-behavior: contain
  scrollbar-gutter: stable
  padding: 12px

.favorite-info-row
  display: grid
  grid-template-columns: 30px minmax(0, 1fr)
  gap: 9px
  padding: 8px 0

.detail-icon
  width: 28px
  height: 28px
  display: grid
  place-items: center
  border-radius: 9px
  background: #e7f2ed
  color: #326262

.favorite-info-row strong
  font-size: var(--egm-text-12)

.favorite-info-row p
  margin: 3px 0 0
  color: #68736f
  font-size: var(--egm-text-11)
  line-height: 1.5

.checkin-photo-placeholder
  padding: 5px 8px
  border-radius: 999px
  background: #f0eee8
  color: #5f6965
  font-size: var(--egm-text-10)
  font-weight: 700

.comments-panel
  display: grid
  grid-template-rows: minmax(0, 1fr) auto
  gap: 10px
  position: relative
  overflow: hidden

.comments-preview-content
  display: grid
  grid-template-rows: minmax(0, 1fr) auto
  gap: 10px
  min-height: 0

.comment-list
  display: flex
  flex-direction: column
  gap: 10px
  min-height: 0
  overflow-y: auto
  overscroll-behavior: contain
  scrollbar-gutter: stable
  padding-right: 3px

.comment-row
  display: flex
  align-items: flex-end
  gap: 8px

.comment-row.mine
  justify-content: flex-end

.comment-avatar,
.checkin-avatar
  width: 31px
  height: 31px
  flex: 0 0 31px
  display: grid
  place-items: center
  border-radius: 50%
  background: #f4dfcc
  overflow: hidden

.comment-avatar img,
.checkin-avatar img
  width: 100%
  height: 100%
  object-fit: contain

.comment-content
  max-width: 78%

.comment-content strong
  display: block
  margin: 0 0 3px 7px
  color: #334242
  font-size: var(--egm-text-10)

.comment-content p
  margin: 0
  padding: 8px 11px
  border-radius: 14px 14px 14px 4px
  background: #ecf1ef
  color: #2e3a3a
  font-size: var(--egm-text-12)
  line-height: 1.45
  overflow-wrap: anywhere

.comment-row.mine .comment-content p
  border-radius: 14px 14px 4px 14px
  background: #ffeadc

.comment-content time
  display: block
  margin: 3px 6px 0
  color: #8b918e
  font-size: var(--egm-text-09)

.comment-row.mine .comment-content time
  text-align: right

.comment-composer
  display: grid
  grid-template-columns: minmax(0, 1fr) 34px
  gap: 7px
  padding-top: 8px
  border-top: 1px solid #ecebe6

.comment-composer input
  min-width: 0
  height: 36px
  padding: 0 11px
  border: 1px solid #ccd2ce
  border-radius: 11px
  background: white
  font: inherit
  font-size: var(--egm-text-11)

.comment-composer button
  border: 0
  border-radius: 10px
  background: #3b7676
  color: white
  font-size: var(--egm-text-16)
  cursor: pointer

.comment-composer button:disabled
  opacity: .45
  cursor: default

.checkin-panel
  display: grid
  align-content: start
  gap: 11px

.checkin-record
  display: grid
  grid-template-columns: 31px minmax(0, 1fr)
  gap: 9px
  padding-bottom: 11px
  border-bottom: 1px solid #ecebe6

.checkin-meta
  display: flex
  align-items: center
  gap: 8px

.checkin-meta strong
  font-size: var(--egm-text-11)

.checkin-meta time
  color: #89918e
  font-size: var(--egm-text-09)

.checkin-rating
  display: flex
  align-items: center
  gap: 2px
  margin-top: 4px
  line-height: 1

.checkin-copy > p
  margin: 4px 0 7px
  color: #4d5955
  font-size: var(--egm-text-11)
  line-height: 1.5

.mock-checkin-form
  display: grid
  gap: 9px
  padding: 11px
  border-radius: 13px
  background: #f6f5f0

.checkin-fields
  display: grid
  min-width: 0
  gap: 9px
  padding: 0
  border: 0
  margin: 0

.mock-form-heading
  display: flex
  justify-content: space-between
  align-items: center

.mock-form-heading strong
  font-size: var(--egm-text-13)

.mock-form-heading button
  border: 0
  background: transparent
  color: #7b8582
  font-size: var(--egm-text-20)
  cursor: pointer

.mock-field-label
  display: grid
  gap: 5px
  color: #455454
  font-size: var(--egm-text-10)
  font-weight: 800

.mock-field-label input,
.mock-field-label select
  min-height: 34px
  padding: 6px 8px
  border: 1px solid #d6dad6
  border-radius: 9px
  background: white
  color: #334242
  font: inherit

.checkin-date-fields
  display: grid
  grid-template-columns: 1fr 1fr
  gap: 8px

.mock-checkin-form > p
  margin: 0

.rating-picker
  display: flex
  gap: 3px

.rating-picker button
  padding: 0 3px
  border: 0
  background: transparent
  cursor: pointer

.rating-picker button img
  width: 28px
  height: 28px
  display: block
  filter: grayscale(1)
  opacity: .3
  transition: filter 140ms ease, opacity 140ms ease, transform 140ms ease

.rating-picker button.selected img
  filter: none
  opacity: 1
  transform: translateY(-1px)

.mock-checkin-form textarea
  resize: vertical
  padding: 9px
  border: 1px solid #d6dad6
  border-radius: 10px
  background: white
  font: inherit
  font-size: var(--egm-text-11)

.mock-photo-row
  display: flex
  justify-content: space-between
  align-items: center
  color: #59645f
  font-size: var(--egm-text-10)

.mock-photo-placeholder
  padding: 8px 10px
  border: 1px dashed #aeb9b4
  border-radius: 9px
  background: white
  color: #73807b

.mock-save-button
  min-height: 36px
  border: 0
  border-radius: 10px
  background: #3b7676
  color: white
  font-size: var(--egm-text-12)
  font-weight: 800
  cursor: pointer

.mock-save-button:disabled
  opacity: .55
  cursor: default

.activity-state,
.activity-empty
  margin: 0
  padding: 10px 14px
  color: #66726e
  font-size: var(--egm-text-11)

.activity-state.error
  color: #a5443a

.record-actions
  display: flex
  justify-content: flex-end
  gap: 5px
  margin-top: 5px

.record-actions button
  padding: 3px 7px
  border: 1px solid #c6d7d0
  border-radius: 999px
  background: white
  color: #4e7474
  font-size: var(--egm-text-09)
  cursor: pointer

.favorites-page
  min-height: 0
  overflow-y: auto
  padding: 14px 14px var(--egm-nav-clearance)
  background: #f7f4ed

// 收藏範圍切換固定在列表頂端；以頁面底色的陰影蓋住上下間隙，避免捲動內容從縫中露出。
.favorite-list-tabs
  position: sticky
  top: 0
  z-index: 5
  display: grid
  grid-template-columns: repeat(3, minmax(0, 1fr))
  gap: 6px
  margin-bottom: 12px
  padding: 5px
  border-radius: 15px
  background: #e6eeeb
  box-shadow: 0 -14px 0 6px #f7f4ed, 0 6px 0 4px #f7f4ed

.favorite-list-tabs button
  padding: 9px 4px
  border: 0
  border-radius: 11px
  background: transparent
  color: #305e5e
  font: inherit
  font-size: var(--egm-text-12)
  font-weight: 800
  cursor: pointer

.favorite-list-tabs button.selected
  background: #fffdf9
  color: #376768
  box-shadow: 0 2px 7px rgba(24, 48, 48, .12)

.favorite-pagination
  display: flex
  align-items: center
  gap: 12px
  margin: 14px 0
  color: #305e5e
  font-size: var(--egm-text-11)

.favorite-page-nav
  display: flex
  align-items: center
  gap: 12px

.favorite-pagination button,
.favorite-page-size-face
  padding: 7px 10px
  border: 1px solid #c7dcd3
  border-radius: 9px
  background: #fffdf9
  color: #376768
  font: inherit
  cursor: pointer

.favorite-pagination button:disabled
  opacity: .45
  cursor: default

.favorite-page-size
  position: relative
  margin-left: auto

.favorite-page-size-face
  display: block

.favorite-page-size select
  position: absolute
  inset: 0
  width: 100%
  height: 100%
  opacity: 0
  // iOS Safari 輸入元件小於 16px 會在聚焦時自動放大頁面
  font-size: var(--egm-text-16)
  cursor: pointer

.favorite-page-size:focus-within .favorite-page-size-face
  outline: 2px solid #376768
  outline-offset: 2px

.favorites-notice
  margin: 0 0 12px
  padding: 10px 12px
  border-radius: 12px
  background: #e5f1ec
  color: #376d6d
  font-size: var(--egm-text-11)
  line-height: 1.6

.favorites-list
  display: grid
  gap: 10px

.favorite-item
  display: grid
  grid-template-columns: 54px minmax(0, 1fr) auto
  align-items: center
  gap: 10px
  padding: 11px
  border: 1px solid rgba(34, 49, 49,.08)
  border-radius: 17px
  background: #fffdf9
  box-shadow: 0 5px 14px rgba(34, 49, 49,.07)

.favorite-thumb
  width: 54px
  height: 54px
  display: grid
  place-items: center
  border-radius: 14px
  background: #f5f1e8
  overflow: hidden

.favorite-thumb img
  width: 100%
  height: 100%
  display: block
  object-fit: contain

.favorite-item-content
  min-width: 0

.favorite-kicker
  color: var(--egm-green-700)
  font-size: var(--egm-text-10)
  font-weight: 900

.favorite-item-content h2
  overflow: hidden
  margin: 3px 0
  color: var(--egm-ink)
  font-size: var(--egm-text-14)
  text-overflow: ellipsis
  white-space: nowrap

.favorite-name-button
  display: block
  max-width: 100%
  overflow: hidden
  margin: 3px 0
  padding: 0
  border: 0
  background: transparent
  color: var(--egm-ink)
  font: inherit
  font-size: var(--egm-text-14)
  font-weight: 900
  text-align: left
  text-overflow: ellipsis
  white-space: nowrap
  cursor: pointer

.favorite-item-content p
  overflow: hidden
  margin: 0
  color: var(--egm-muted)
  font-size: var(--egm-text-10)
  text-overflow: ellipsis
  white-space: nowrap

.favorite-item-content p.favorite-refresh-error
  color: #a94330
  white-space: normal
  overflow-wrap: anywhere

.favorite-details-button
  margin-top: 4px
  padding: 0
  border: 0
  background: transparent
  color: var(--egm-green-700)
  font: inherit
  font-size: var(--egm-text-10)
  font-weight: 800
  cursor: pointer

.favorite-details-button:disabled
  opacity: .5
  cursor: not-allowed

.favorite-edit-input
  display: block
  width: 100%
  min-width: 0
  margin-top: 5px
  padding: 6px 8px
  border: 1px solid #c8d9d2
  border-radius: 8px
  background: white
  color: var(--egm-ink)
  font: inherit
  font-size: var(--egm-text-11)

.favorite-category-picker
  display: grid
  grid-template-columns: 1fr 1fr
  gap: 7px
  margin-top: 5px

.favorite-category-picker button
  min-height: 34px
  display: flex
  align-items: center
  justify-content: center
  gap: 6px
  border: 1px solid #c8d9d2
  border-radius: 9px
  background: white
  color: #64706c
  font: inherit
  font-size: var(--egm-text-11)
  font-weight: 800
  cursor: pointer

.favorite-category-picker img
  width: 24px
  height: 24px
  flex: 0 0 auto
  object-fit: contain

.favorite-category-picker button.selected
  border-color: #376d6d
  background: #e7f1ed
  color: #2d5858
  box-shadow: inset 0 0 0 1px #376d6d

.favorite-edit-hint
  margin: 5px 0 0 !important
  color: var(--egm-muted)
  font-size: var(--egm-text-09) !important
  line-height: 1.4
  white-space: normal !important

.favorite-edit-actions
  display: flex
  gap: 10px

.remove-favorite
  padding: 7px 8px
  border: 0
  border-radius: 9px
  background: #f6e9e3
  color: #a74f3c
  font: inherit
  font-size: var(--egm-text-10)
  font-weight: 800
  cursor: pointer

.favorites-empty
  display: grid
  justify-items: center
  align-content: center
  min-height: 260px
  padding: 20px
  color: var(--egm-muted)
  text-align: center

.favorites-empty-icon
  display: grid
  place-items: center
  width: 56px
  height: 56px
  border-radius: 18px
  background: #e5f1ec
  color: var(--egm-green-700)
  font-size: var(--egm-text-28)

.favorites-empty h2
  margin: 14px 0 6px
  color: var(--egm-ink)
  font-size: var(--egm-text-16)

.favorites-empty p
  max-width: 230px
  margin: 0 0 14px
  font-size: var(--egm-text-12)
  line-height: 1.6

.return-map-button
  padding: 9px 18px
  border: 1px solid var(--egm-green-700)
  border-radius: 999px
  background: white
  color: var(--egm-green-700)
  font: inherit
  font-size: var(--egm-text-12)
  font-weight: 900
  cursor: pointer

.google-map
  position: absolute
  z-index: 0
  inset: 0

.map-status
  position: absolute
  z-index: 10
  left: 50%
  top: 50%
  width: min(82%, 330px)
  display: grid
  gap: 7px
  padding: 15px 17px
  border: 1px solid rgba(255,255,255,.8)
  border-radius: 17px
  background: rgba(255,253,249,.94)
  box-shadow: 0 12px 32px rgba(34, 49, 49,.18)
  color: var(--egm-ink)
  transform: translate(-50%, -50%)
  backdrop-filter: blur(12px)

.map-status strong
  color: var(--egm-green-900)
  font-size: var(--egm-text-14)

.map-status span
  color: var(--egm-muted)
  font-size: var(--egm-text-12)
  line-height: 1.6

.map-grid
  position: absolute
  inset: -80px
  opacity: .92
  background-color: #ebe6db
  background-image: linear-gradient(32deg, transparent 46%, #fffdf7 47%, #fffdf7 52%, transparent 53%), linear-gradient(112deg, transparent 45%, #fffdf7 46%, #fffdf7 51%, transparent 52%), linear-gradient(0deg, transparent 47%, #d9d3c7 48%, #d9d3c7 49%, transparent 50%), linear-gradient(90deg, transparent 47%, #d9d3c7 48%, #d9d3c7 49%, transparent 50%)
  background-size: 112px 96px, 138px 118px, 52px 52px, 52px 52px
  transform: rotate(-5deg) scale(1.08)

.river
  position: absolute
  left: -10%
  top: 42%
  width: 125%
  height: 48px
  transform: rotate(-8deg)
  background: linear-gradient(180deg, #b9e2e6, #8dccd2)
  border-block: 4px solid rgba(255,255,255,.8)

.road
  position: absolute
  height: 15px
  background: rgba(255,255,255,.86)
  border-block: 1px solid #d8cfc0

.road-a
  width: 125%
  left: -12%
  top: 69%
  transform: rotate(13deg)

.road-b
  width: 92%
  left: 13%
  top: 31%
  transform: rotate(-25deg)

.road-c
  width: 82%
  left: 31%
  top: 56%
  transform: rotate(80deg)

.district-label
  position: absolute
  z-index: 2
  color: rgba(36, 57, 57, .7)
  font-size: var(--egm-text-12)
  font-weight: 800
  text-shadow: 0 1px white

.namba-label
  left: 44%
  top: 64%
  display: grid
  text-align: center

.namba-label strong
  font-size: var(--egm-text-25)
  color: rgba(36, 57, 57, .74)

.namba-label span
  font-size: var(--egm-text-12)

.dotonbori-label
  left: 42%
  top: 40%
  transform: rotate(-8deg)
  color: #3e7a7a

.station-label
  left: 15%
  top: 82%
  display: flex
  align-items: center
  gap: 5px

.station-symbol
  width: 19px
  height: 19px
  display: grid
  place-items: center
  border-radius: 5px
  background: #356868
  color: white
  font-size: var(--egm-text-09)

.legend-card
  position: absolute
  z-index: 7
  left: 14px
  top: 14px
  display: flex
  flex-wrap: wrap
  max-width: calc(100% - 28px)
  gap: 5px clamp(6px, 2vw, 12px)
  padding: 8px 11px
  border-radius: 20px
  background: rgba(255,253,249,.92)
  box-shadow: 0 10px 25px rgba(40, 55, 55, .16)
  backdrop-filter: blur(8px)

.legend-card span
  display: flex
  align-items: center
  gap: 3.5px
  color: #58635f
  font-size: var(--egm-text-10)
  font-weight: 700

.legend-pin
  width: 20px
  height: 20px
  object-fit: contain

.map-marker
  position: absolute
  z-index: 5
  display: grid
  justify-items: center
  padding: 0
  border: 0
  background: transparent
  transform: translate(-50%, -50%)
  cursor: pointer

.marker-bubble
  width: 48px
  height: 48px
  display: grid
  place-items: center
  position: relative
  filter: drop-shadow(0 5px 8px rgba(29, 48, 48, .22))

.map-marker.selected
  z-index: 6

.map-marker.selected .marker-bubble
  transform: scale(1.16)

.marker-name
  margin-top: 5px
  padding: 3px 7px
  border-radius: 7px
  background: rgba(255,255,255,.9)
  color: #2a3a3a
  white-space: nowrap
  box-shadow: 0 2px 7px rgba(39, 51, 51,.12)
  font-size: var(--egm-text-10)
  font-weight: 900

.location-button
  position: absolute
  z-index: 8
  right: 15px
  bottom: calc(var(--egm-nav-clearance) + var(--egm-map-inset, 0px) + 12px)
  width: 44px
  height: 44px
  display: grid
  place-items: center
  padding: 0
  border: 0
  border-radius: 14px
  background: #fffdf9
  color: var(--egm-green-700)
  box-shadow: 0 8px 22px rgba(29, 48, 48, .2)
  font-size: var(--egm-text-24)
  cursor: pointer

.marker-bubble img,
.favorite-detail-thumb img
  width: 100%
  height: 100%
  object-fit: contain

.brand-map-marker
  width: 48px
  height: 48px
  display: block
  object-fit: contain
  filter: drop-shadow(0 5px 8px rgba(29, 48, 48, .22))

// 地圖左下快捷按鈕
.ranking-fab
  position: absolute
  z-index: 11
  left: 15px
  bottom: calc(var(--egm-nav-clearance) + var(--egm-map-inset, 0px) + 12px)
  width: 52px
  height: 52px
  display: grid
  place-items: center
  padding: 0
  border: 0
  border-radius: 50%
  background: #e58a69
  box-shadow: 0 10px 24px rgba(229, 138, 105, .42)
  cursor: pointer

.ranking-fab svg
  width: 26px
  height: 26px
  fill: none
  stroke: white
  stroke-width: 2
  stroke-linecap: round
  stroke-linejoin: round

.ranking-fab .ranking-fab-crown
  fill: white

.unread-fab
  bottom: calc(var(--egm-nav-clearance) + var(--egm-map-inset, 0px) + 76px)
  background: #239bc9
  box-shadow: 0 6px 16px rgba(29, 48, 48, .22)

.unread-badge
  position: absolute
  top: -5px
  right: -6px
  box-sizing: border-box
  min-width: 24px
  padding: 0 5px
  border: 2px solid #fffdf9
  border-radius: 99px
  background: #d95332
  color: white
  font-size: 12px
  line-height: 20px
  font-weight: 800

.unread-title
  margin: 0 34px 6px 2px
  color: #316561
  font-size: var(--egm-text-16)

// 兩個面板共用位置，保留切換快捷按鈕的空間。
.wishlist-panel
  position: absolute
  z-index: 11
  left: 12px
  right: 12px
  bottom: calc(var(--egm-nav-clearance) + var(--egm-map-inset, 0px) + 144px)
  box-sizing: border-box
  max-height: min(65vh, 520px, calc(100% - var(--egm-nav-clearance) - var(--egm-map-inset, 0px) - 164px))
  display: flex
  flex-direction: column
  padding: 14px 14px 8px
  border-radius: 18px
  background: rgba(255,253,249,.98)
  box-shadow: 0 15px 38px rgba(29, 48, 48, .25)

.wishlist-close
  position: absolute
  top: 11px
  right: 11px
  width: 28px
  height: 28px
  padding: 0
  border: 0
  background: none
  color: #58635f
  font-size: var(--egm-text-22)
  line-height: 1
  cursor: pointer

// 推薦指數彈窗：覆蓋整張地點卡片，點背景或關閉即收起
.recommend-picker-backdrop
  position: absolute
  z-index: 5
  inset: 0
  display: grid
  place-items: center
  padding: 16px
  background: rgba(19, 39, 39, .35)

.recommend-picker
  width: min(260px, 100%)
  display: grid
  gap: 8px
  padding: 16px
  border-radius: 18px
  background: #fffdf9
  box-shadow: 0 15px 38px rgba(29, 48, 48, .3)
  text-align: center

.recommend-picker strong
  color: var(--egm-green-900)
  font-size: var(--egm-text-15)

.recommend-level
  padding: 11px
  border: 2px solid transparent
  border-radius: 12px
  color: white
  font-size: var(--egm-text-15)
  font-weight: 900
  cursor: pointer

.recommend-level.level-3
  background: #d9573c

.recommend-level.level-2
  background: #e58a69

.recommend-level.level-1
  background: #f0b49b
  color: #6f3b26

.recommend-level.active
  border-color: var(--egm-green-900)
  box-shadow: inset 0 0 0 2px white

.recommend-cancel, .recommend-close
  padding: 8px
  border: 0
  border-radius: 10px
  background: none
  color: #6f7b78
  font-size: var(--egm-text-13)
  font-weight: 700
  cursor: pointer

.recommend-cancel
  color: #c4513c

.favorite-theme-block
  min-width: 0
  flex: 1

.favorite-theme-chips
  display: flex
  flex-wrap: wrap
  gap: 6px
  margin-top: 4px

.favorite-theme-chip
  display: inline-flex
  align-items: center
  gap: 2px
  padding: 3px 4px 3px 10px
  border-radius: 999px
  background: #e3eeea
  color: var(--egm-green-900)
  font-size: var(--egm-text-12)
  font-weight: 800

.favorite-theme-chip button
  width: 20px
  height: 20px
  padding: 0
  border: 0
  border-radius: 50%
  background: none
  color: #58635f
  font-size: var(--egm-text-14)
  line-height: 1
  cursor: pointer

.favorite-theme-add
  padding: 3px 10px
  border: 1px dashed #5b8383
  border-radius: 999px
  background: white
  color: var(--egm-green-800)
  font-size: var(--egm-text-12)
  font-weight: 800
  cursor: pointer

.favorite-theme-picker
  display: grid
  gap: 8px
  margin-top: 8px
  padding: 8px
  border-radius: 12px
  background: #f6f5f0

.favorite-theme-options
  display: flex
  flex-wrap: wrap
  gap: 6px

.favorite-theme-options button
  padding: 4px 10px
  border: 0
  border-radius: 999px
  background: white
  color: var(--egm-green-800)
  font-size: var(--egm-text-12)
  font-weight: 700
  cursor: pointer

.favorite-theme-new
  display: grid
  grid-template-columns: minmax(0, 1fr) auto
  gap: 6px

// 16px 避免 iOS 聚焦時自動放大
.favorite-theme-new input
  min-width: 0
  padding: 6px 10px
  border: 1px solid #d9dcd7
  border-radius: 10px
  font-size: var(--egm-text-16)

.favorite-theme-new button
  padding: 6px 14px
  border: 0
  border-radius: 10px
  background: var(--egm-green-800)
  color: white
  font-weight: 800
  cursor: pointer

.favorite-theme-new button:disabled
  opacity: .5
  cursor: default

.favorite-theme-error
  margin: 6px 0 0
  color: #c4513c
  font-size: var(--egm-text-11)

.rating-hint
  display: block
  margin: 2px 0 4px
  color: #8a6f5c
  font-size: var(--egm-text-10)
  font-weight: 600

.wishlist-tabs
  display: grid
  grid-template-columns: repeat(2, minmax(0, 1fr))
  gap: 4px
  margin-right: 30px
  padding: 3px
  border-radius: 999px
  background: #f3e7dc

.wishlist-tabs button
  min-width: 0
  padding: 6px 2px
  border: 0
  border-radius: 999px
  background: none
  color: #6f5a4b
  font-size: var(--egm-text-12)
  font-weight: 800
  cursor: pointer

.wishlist-tabs button.active
  background: #e58a69
  color: white

.wishlist-eaten-toggle
  display: flex
  align-items: center
  gap: 6px
  margin-top: 8px
  color: #58635f
  font-size: var(--egm-text-12)

.wishlist-list
  flex: 1
  min-height: 0
  margin: 6px -4px 0
  padding: 0
  overflow-y: auto
  list-style: none

.wishlist-list li:nth-child(even) .wishlist-row
  background: #f6f0e7

.wishlist-row
  width: 100%
  display: grid
  grid-template-columns: 38px minmax(0, 1fr) auto
  align-items: center
  gap: 10px
  padding: 9px 6px
  border: 0
  border-radius: 12px
  background: none
  text-align: left
  cursor: pointer

.wishlist-row.eaten
  opacity: .6

.wishlist-marker
  width: 38px
  height: 38px
  object-fit: contain

.wishlist-avatars
  position: relative
  width: 38px
  height: 38px

.wishlist-avatars img
  position: absolute
  top: 0
  left: 0
  width: 38px
  height: 38px
  border: 2px solid #fffdf9
  border-radius: 50%
  background: #f3e7dc
  object-fit: contain

// 兩位推薦人時縮小並錯開疊放
.wishlist-avatars.pair img
  width: 28px
  height: 28px

.wishlist-avatars.pair img:last-child
  top: 10px
  left: 10px

.wishlist-text
  display: grid
  gap: 3px
  min-width: 0

.wishlist-text strong
  overflow: hidden
  color: #2f3734
  font-size: var(--egm-text-14)
  font-weight: 800
  text-overflow: ellipsis
  white-space: nowrap

.wishlist-meta
  display: flex
  flex-wrap: wrap
  gap: 4px
  color: #7b847f
  font-size: var(--egm-text-11)

.wishlist-chevron
  color: #9aa39e
  font-size: var(--egm-text-22)
  line-height: 1

.wishlist-empty
  margin: 12px 0 10px
  color: #7b847f
  font-size: var(--egm-text-12)
  line-height: 1.6

.read-retry
  color: #98412c
  background: transparent
  border: 0
  font-size: var(--egm-text-12)

.wishlist-comment-list
  margin-top: 4px

.wishlist-comment-row
  grid-template-columns: 38px minmax(0, 1fr) auto
  align-items: start

.wishlist-comment-row .member-avatar-image,
.wishlist-comment-body .member-avatar-image
  width: 38px
  height: 38px
  border-radius: 50%
  background: #f3e7dc
  object-fit: contain

.wishlist-comment-preview
  display: -webkit-box
  overflow: hidden
  color: #3f4d48
  font-size: var(--egm-text-12)
  line-height: 1.4
  -webkit-box-orient: vertical
  -webkit-line-clamp: 2

.wishlist-comment-time
  color: #8a8276
  font-size: var(--egm-text-11)

.wishlist-comment-side
  display: grid
  justify-items: center
  gap: 6px

.wishlist-comment-side small
  color: #d76c53
  font-size: var(--egm-text-10)
  font-weight: 800

// 卡片上的新店探索／推薦按鈕列
.favorite-mark-bar
  display: flex
  flex-wrap: wrap
  align-items: center
  gap: 6px 8px
  padding: 9px 13px
  border-bottom: 1px solid #ecebe6

.favorite-mark-button
  padding: 6px 12px
  border: 1px solid #e58a69
  border-radius: 999px
  background: white
  color: #c4613f
  font-size: var(--egm-text-12)
  font-weight: 800
  cursor: pointer

.favorite-source-link
  padding: 6px 12px
  border: 1px solid #b9c9c3
  border-radius: 999px
  background: white
  color: var(--egm-green-800)
  font-size: var(--egm-text-12)
  font-weight: 800
  text-decoration: none
  cursor: pointer

.favorite-source-title
  display: block
  padding: 4px 0
  color: var(--egm-green-800)
  overflow-wrap: anywhere

.favorite-mark-button.want.active
  border-color: transparent
  background: #e58a69
  color: white

.favorite-mark-button.recommend
  border-color: #5b8383
  color: var(--egm-green-800)

.favorite-mark-button.recommend.active
  border-color: transparent
  background: var(--egm-green-800)
  color: white

.favorite-mark-button:disabled
  cursor: wait
  opacity: .7

.favorite-mark-summary
  color: #6f7b78
  font-size: var(--egm-text-11)

.favorite-mark-error
  width: 100%
  color: #c4513c
  font-size: var(--egm-text-11)

.location-button:disabled
  cursor: wait
  opacity: .76

.location-icon
  width: 22px
  height: 22px
  display: block
  fill: none
  stroke: var(--egm-green-700)
  stroke-linecap: round
  stroke-width: 1.8

.location-center
  fill: var(--egm-green-700)
  stroke: none

.location-icon.locating
  animation: locating-pulse 900ms ease-in-out infinite alternate

@keyframes locating-pulse
  from
    opacity: .4
    transform: scale(.82)
  to
    opacity: 1
    transform: scale(1.08)

.return-banner
  position: absolute
  left: 12px
  right: 12px
  bottom: 92px
  z-index: 6
  display: flex
  align-items: center
  justify-content: space-between
  gap: 10px
  padding: 10px 12px
  border-radius: 14px
  background: rgba(55, 103, 104, .95)
  color: white
  font-size: var(--egm-text-13)
  font-weight: 700
  box-shadow: 0 4px 14px rgba(0, 0, 0, .2)

.return-banner button
  flex: none
  padding: 7px 12px
  border: 0
  border-radius: 999px
  background: white
  color: #376768
  font-weight: 800

.location-message
  position: absolute
  // 只顯示狀態，小螢幕蓋到按鈕時仍可點按。
  pointer-events: none
  z-index: 12
  top: 128px
  left: 50%
  width: min(calc(100% - 32px), 340px)
  margin: 0
  padding: 11px 14px
  border: 1px solid rgba(55, 103, 104,.16)
  border-radius: 14px
  background: rgba(255,253,249,.97)
  box-shadow: 0 8px 22px rgba(29, 48, 48,.18)
  color: var(--egm-ink)
  font-size: var(--egm-text-12)
  font-weight: 700
  line-height: 1.5
  text-align: center
  transform: translateX(-50%)

.current-location-dot
  width: 22px
  height: 22px
  display: block
  border: 3px solid white
  border-radius: 50%
  background: #4285f4
  box-shadow: 0 1px 5px rgba(22,52,92,.55), 0 0 0 5px rgba(66,133,244,.2)

.place-card
  position: absolute
  z-index: 10
  left: 13px
  right: 13px
  bottom: var(--egm-nav-clearance)
  display: grid
  grid-template-columns: 92px minmax(0, 1fr)
  gap: 14px
  padding: 14px
  border: 1px solid rgba(255,255,255,.8)
  border-radius: 22px
  background: rgba(255,253,249,.96)
  box-shadow: 0 16px 35px rgba(29, 48, 48, .23)
  backdrop-filter: blur(12px)

.place-card.poi-action-card
  grid-template-columns: minmax(0, 1fr)

.place-actions.single-action
  grid-template-columns: minmax(0, 1fr)

.close-card
  position: absolute
  top: 8px
  right: 10px
  border: 0
  background: transparent
  color: #7b8582
  font-size: var(--egm-text-20)
  cursor: pointer

.place-thumb
  min-height: 112px
  display: grid
  place-items: center
  overflow: hidden
  border-radius: 16px
  position: relative
  background: #f5f1e8

.place-thumb::before,
.place-thumb::after
  display: none

.place-thumb img
  width: 100%
  height: 100%
  display: block
  object-fit: contain

.place-card-content
  min-width: 0
  display: grid

.place-heading
  display: flex
  align-items: flex-start
  gap: 8px
  padding-right: 20px

.place-kicker
  color: var(--egm-coral)
  font-size: var(--egm-text-10)
  font-weight: 900

.place-heading h2
  margin: 3px 0 0
  font-size: var(--egm-text-20)
  line-height: 1.2

.bookmark-button
  margin-left: auto
  width: 30px
  height: 30px
  flex: 0 0 auto
  border: 0
  border-radius: 10px
  background: var(--egm-green-100)
  color: var(--egm-green-700)
  cursor: pointer

.place-card-content p
  margin: 7px 0 10px
  color: var(--egm-muted)
  font-size: var(--egm-text-11)

.favorite-place-details
  display: grid
  gap: 6px
  margin: 8px 0 10px

.favorite-place-details p
  margin: 0

.favorite-place-details .favorite-personal-note
  padding: 8px 10px
  border-radius: 10px
  background: #fff4e5
  color: #75461f
  line-height: 1.5

.favorite-record-summary
  display: flex
  flex-wrap: wrap
  gap: 5px

.favorite-record-summary span
  padding: 4px 7px
  border-radius: 999px
  background: #f3eee7
  color: #7b6d60
  font-size: var(--egm-text-10)
  font-weight: 800

.place-actions
  display: grid
  grid-template-columns: 1fr 1fr
  gap: 8px
  align-self: end

.place-actions button
  min-height: 36px
  border-radius: 12px
  font-weight: 900
  font-size: var(--egm-text-12)
  cursor: pointer

.secondary-action
  border: 1px solid var(--egm-green-700)
  background: white
  color: var(--egm-green-700)

.place-category-picker
  display: grid
  grid-template-columns: 1fr 1fr
  gap: 5px

.place-category-picker button
  border: 1px solid #b9d3c8
  background: white
  color: #64736f

.place-category-picker button.selected
  border-color: var(--egm-green-700)
  background: var(--egm-green-100)
  color: var(--egm-green-800)
  box-shadow: inset 0 0 0 1px var(--egm-green-700)

.primary-action
  border: 1px solid var(--egm-green-700)
  background: var(--egm-green-700)
  color: white

.bottom-nav
  position: absolute
  z-index: 20
  inset-inline: 6%
  bottom: var(--egm-nav-bottom)
  height: var(--egm-nav-height)
  display: grid
  grid-template-columns: repeat(3, minmax(0, 1fr))
  justify-items: center
  padding: 5px 10px
  border-radius: 999px
  background: linear-gradient(105deg, var(--egm-green-800), var(--egm-green-900) 65%)
  box-shadow: 0 6px 18px rgba(18, 34, 34, .28)

.nav-item
  position: relative
  display: grid
  justify-items: center
  align-content: center
  gap: 1px
  width: min(100%, 94px)
  border: 0
  border-radius: 999px
  background: transparent
  color: #fff
  font-size: var(--egm-text-11)
  font-weight: 800
  cursor: pointer

.nav-item.active
  background: #dcebe5
  color: var(--egm-green-900)

.nav-icon
  width: 19px
  height: 19px
  fill: none
  stroke: currentColor
  stroke-width: 2
  stroke-linecap: round
  stroke-linejoin: round

.nav-count
  position: absolute
  top: 3px
  right: calc(50% - 26px)
  min-width: 15px
  padding: 1px 4px
  border-radius: 999px
  background: var(--egm-green-700)
  color: white
  font-size: var(--egm-text-09)
  line-height: 1.4

.prototype-note
  max-width: 390px

.prototype-tag
  display: inline-flex
  padding: 7px 11px
  border: 1px solid rgba(55, 103, 104,.24)
  border-radius: 999px
  color: var(--egm-green-800)
  font-size: var(--egm-text-10)
  font-weight: 900
  letter-spacing: .18em

.prototype-note h2
  max-width: 360px
  margin: 22px 0 16px
  font-size: var(--egm-text-display)
  line-height: 1.08
  letter-spacing: -.045em

.prototype-note p
  margin: 0
  color: #68726f
  font-size: var(--egm-text-15)
  line-height: 1.85

.note-list
  display: grid
  gap: 13px
  margin-top: 34px

.note-list span
  display: flex
  align-items: center
  gap: 14px
  color: #3e5252
  font-size: var(--egm-text-13)
  font-weight: 800

.note-list b
  width: 36px
  height: 36px
  display: grid
  place-items: center
  border-radius: 12px
  background: rgba(55, 103, 104,.1)
  color: var(--egm-green-800)
  font-size: var(--egm-text-10)

@media (max-width: 920px)
  .map-home
    grid-template-columns: minmax(320px, 500px)
    padding: 20px

  .prototype-note
    display: none

@media (max-width: 560px)
  .map-home
    display: block
    padding: 0
    background: var(--eatgomap-header-background)

  .app-frame
    overflow: clip
    width: 100%
    height: 100dvh
    min-height: 0
    border: 0
    border-radius: 0
    box-shadow: none

  .wishlist-panel
    left: 12px
    right: auto
    width: calc(100vw - 24px)

  .map-header
    padding-top: max(10px, env(safe-area-inset-top))
    padding-left: 16px
    padding-right: 16px

  .favorite-detail-sheet
    left: 12px
    right: auto
    width: calc(100vw - 24px)
    box-sizing: border-box
    max-height: min(59dvh, 470px, calc(100% - var(--egm-nav-clearance) - 8px))
    min-height: 0
    grid-template-rows: auto auto auto minmax(0, 1fr)

  .favorite-detail-header
    grid-template-columns: 46px minmax(0, 1fr) auto
    gap: 8px
    padding: 11px 33px 10px 10px

  .favorite-detail-thumb
    width: 46px
    height: 46px

  .favorite-checkin-button
    padding: 7px
    font-size: var(--egm-text-10)

  .favorite-detail-title h2
    font-size: var(--egm-text-14)

  .favorite-detail-title p
    font-size: var(--egm-text-09)

@media (max-height: 730px) and (min-width: 561px)
  .app-frame
    min-height: 650px
    height: calc(100dvh - 30px)

  .map-header
    padding-top: 16px
    padding-bottom: 12px

  .place-card
    grid-template-columns: 76px minmax(0, 1fr)

  .place-thumb
    min-height: 96px



.eatgomap-backup-button
  border: 1px solid #8b5e3c
  border-radius: 999px
  background: #fff
  color: #8b5e3c
</style>
