<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import world from '@/world.js'
import { journalRepository } from '../journalRepository.js'
import { checkInTimestamp, groupCheckInsByLocalDate, selectedRoutePoints } from '../journalTime.js'
import { cleanDisplay, cleanRouteAnchors, displayOf, emptyRouteAnchors, inList, onMap, orderRoute } from '../journalRoute.js'
import { createSupplementCheckIn, demoPlaces, fullFavoritePlaces, midpointTime, searchPlaces } from '../supplement.js'
import { createTrip, getTrip, getTripCandidates, updateTrip } from '../tripsApi.js'
import FootprintMap from '../components/FootprintMap.vue'
import JourneyMap from '../components/JourneyMap.vue'
import BottomNav from '../../../layout/BottomNav.vue'
import manIcon from '../assets/man-icon.svg'
import womanIcon from '../assets/woman-icon.svg'

const repositoryCheckIns = journalRepository.listCheckIns()
const journalStore = world.store('eatGoMapTravelJournalStore')
const router = useRouter()
function favoritePlaceMap() {
  if (!world.hasStore('eatGoMapFavoriteStore')) return new Map()
  return new Map(fullFavoritePlaces(world.store('eatGoMapFavoriteStore').state).map(item => [String(item.id), item]))
}
function normalizeCheckIn(item = {}) {
  const favorite = favoritePlaceMap().get(String(item.place?.id))
  const details = favorite?.google_details || {}
  const coordinates = details.coordinates || {}
  return {
    ...item,
    photos: Array.isArray(item.photos) ? item.photos : [],
    comment: item.comment || '',
    place: {
      ...item.place,
      name: item.place?.name || item.place?.custom_name || details.name || '未命名地點',
      address: item.place?.address || item.place?.custom_address || details.address || '',
      latitude: Number.isFinite(Number(item.place?.latitude)) ? Number(item.place.latitude) : Number(coordinates.lat),
      longitude: Number.isFinite(Number(item.place?.longitude)) ? Number(item.place.longitude) : Number(coordinates.lng)
    }
  }
}
function tripDisplay(checkIns = []) {
  return Object.fromEntries(checkIns.map(item => {
    const mode = item.show_in_journal === false ? 'hidden' : (item.show_on_route === false ? 'list' : 'all')
    return [item.id, mode]
  }).filter(([, mode]) => mode !== 'all'))
}
function tripToJournal(trip = {}) {
  const checkIns = (trip.check_ins || []).map(normalizeCheckIn)
  return {
    ...trip,
    start_at: `${trip.start_date}T00:00`,
    end_at: `${trip.end_date}T23:59`,
    check_ins: checkIns,
    check_in_ids: checkIns.map(item => item.id),
    check_in_display: tripDisplay(checkIns),
    route_anchors: emptyRouteAnchors()
  }
}
const journals = computed(() => journalStore.state.journals.map(tripToJournal))
// 正式資料以 Trips API 回傳的 Check-ins 為主；展示打卡只供補打卡地點與作者 fallback。
const remoteCheckIns = computed(() => journals.value.flatMap(journal => journal.check_ins || []))
const allCheckIns = computed(() => [...remoteCheckIns.value, ...journalStore.state.supplements])
const checkInById = computed(() => new Map(allCheckIns.value.map(item => [item.id, item])))
const view = ref('list')
const title = ref('')
const startAt = ref('2026-12-05')
const endAt = ref('2026-12-06')
const error = ref('')
const candidates = ref([])
// 每筆打卡的顯示設定：all 地圖與清單、list 只在清單、hidden 都不顯示（只出現在編輯清單）。
const display = ref({})
const currentJournal = ref(null)
const focusedCheckIn = ref(null)
const activeDate = ref('all')
const mapFocusId = ref(null)
const content = ref(null)
const detailScroll = ref(null)
// 在地圖點選編號時，清單捲到該筆打卡並標示；與 mapFocusId 分開，避免地圖因此重繪而關閉資訊框。
const pickedId = ref(null)
// 足跡起訖：全程與各日的起點、終點；未指定時依打卡時間連線。
const anchors = ref(emptyRouteAnchors())
const anchorScope = ref('all')

// ── 顯示格式（打卡時間一律依其當地日期與時間呈現） ──
const avatarFor = user => (user?.avatar_code === 'julie' ? womanIcon : manIcon)
const monthDay = date => (date ? date.slice(5).replace('-', '/') : '')
const fullDate = date => (date ? date.replaceAll('-', '/') : '')
const hasLocation = item => Number.isFinite(item?.place?.latitude) && Number.isFinite(item?.place?.longitude)
const timeLabel = item => item.visited_time || '未記錄時間'
function rangeLabel(journal) {
  const start = journal.start_at.slice(0, 10)
  const end = journal.end_at.slice(0, 10)
  return start.slice(0, 4) === end.slice(0, 4) ? `${fullDate(start)} – ${monthDay(end)}` : `${fullDate(start)} – ${fullDate(end)}`
}
function sortByTime(items) {
  return [...items].sort((a, b) => checkInTimestamp(a) - checkInTimestamp(b) || String(a.id).localeCompare(String(b.id)))
}
// 起訖標示顏色：手動指定為深色，自動為淡色。
const BADGE_COLORS = { start: { manual: '#376768', auto: '#7ab8b8' }, end: { manual: '#334141', auto: '#97a29f' } }
// 足跡點：只畫有位置的打卡，依起訖設定排序，附上地點名稱與時間作者（點選標記時顯示），頭尾的起點／終點加上標示。
function pointsOf(items, routeAnchors = null) {
  const route = orderRoute(items.filter(hasLocation), routeAnchors)
  const byId = new Map(items.map(item => [item.id, item]))
  return selectedRoutePoints(route.items, route.items.map(item => item.id)).map(point => {
    const item = byId.get(point.id)
    const role = point.id === route.startId ? 'start' : point.id === route.endId ? 'end' : null
    const manual = role === 'start' ? route.startManual : route.endManual
    const badge = role ? (role === 'start' ? '起' : '終') : null
    return { ...point, badge, badgeColor: role ? BADGE_COLORS[role][manual ? 'manual' : 'auto'] : null, title: item.place.name, subtitle: `${monthDay(item.visited_date)} ${timeLabel(item)} · ${item.user.display_name}` }
  })
}

// ── 列表 ──
const journalCards = computed(() => journals.value.map(journal => {
  const items = journal.check_in_ids.map(id => checkInById.value.get(id)).filter(Boolean)
  return { journal, count: inList(items, journal.check_in_display).length, points: pointsOf(onMap(items, journal.check_in_display), journal.route_anchors) }
}))

// ── 建立 ──
const rangeValid = computed(() => {
  return /^\d{4}-\d{2}-\d{2}$/.test(startAt.value) && /^\d{4}-\d{2}-\d{2}$/.test(endAt.value) && endAt.value >= startAt.value
})

// ── 調整與檢視 ──
// 日誌包含區間內全部打卡，各自以 display 決定在地圖與清單的顯示。
const mapCheckIns = computed(() => onMap(candidates.value, display.value).filter(hasLocation))
const listCheckIns = computed(() => inList(candidates.value, display.value))
const candidateGroups = computed(() => Object.entries(groupCheckInsByLocalDate(candidates.value)).sort(([a], [b]) => a.localeCompare(b)))
const mapGroups = computed(() => groupCheckInsByLocalDate(mapCheckIns.value))
const mapDates = computed(() => Object.keys(mapGroups.value).sort())
const anchorDates = computed(() => (anchorScope.value === 'all' ? mapDates.value : [anchorScope.value]))
// 起訖只能選畫在地圖上的打卡；全程起點限第一天、全程終點限最後一天。
const startOptions = computed(() => sortByTime(mapGroups.value[anchorDates.value[0]] || []))
const endOptions = computed(() => sortByTime(mapGroups.value[anchorDates.value.at(-1)] || []))
// 選單的預設選項顯示自動會選到哪一筆。
function autoAnchor(role) {
  const days = { ...anchors.value.days }
  if (anchorScope.value === 'all') {
    const route = orderRoute(mapCheckIns.value, { ...anchors.value, [role]: null })
    const id = role === 'start' ? route.startId : route.endId
    return checkInById.value.get(id) || null
  }
  days[anchorScope.value] = { start: null, end: null, ...days[anchorScope.value], [role]: null }
  const route = orderRoute(mapGroups.value[anchorScope.value] || [], { start: null, end: null, days })
  return checkInById.value.get(role === 'start' ? route.startId : route.endId) || null
}
const autoStartLabel = computed(() => autoLabel(autoAnchor('start')))
const autoEndLabel = computed(() => autoLabel(autoAnchor('end')))
function autoLabel(item) {
  return item ? `自動：${optionLabel(item)}` : '自動：無（需有打卡時間）'
}
// 顯示設定：點擊依 綠（都顯示）→ 黃（只在清單）→ 灰（都不顯示）循環。
const DISPLAY_LABELS = { all: '地圖與清單都顯示', list: '只顯示在清單', hidden: '地圖與清單都不顯示' }
// 圓點旁的短說明。
const DISPLAY_SHORT = { all: '顯示', list: '地圖不顯示', hidden: '皆不顯示' }
function cycleDisplay(id) {
  const next = { all: 'list', list: 'hidden', hidden: 'all' }[displayOf(display.value, id)]
  const updated = { ...display.value }
  if (next === 'all') delete updated[id]
  else updated[id] = next
  display.value = updated
}
const displayCounts = computed(() => candidates.value.reduce((counts, item) => {
  counts[displayOf(display.value, item.id)] += 1
  return counts
}, { all: 0, list: 0, hidden: 0 }))
function anchorSlot() {
  return anchorScope.value === 'all' ? anchors.value : (anchors.value.days[anchorScope.value] || {})
}
function anchorModel(role, options) {
  return computed({
    get: () => (options.value.some(item => item.id === anchorSlot()[role]) ? anchorSlot()[role] : ''),
    set(value) {
      const id = value || null
      const next = { ...anchors.value, days: { ...anchors.value.days } }
      if (anchorScope.value === 'all') next[role] = id
      else next.days[anchorScope.value] = { start: null, end: null, ...next.days[anchorScope.value], [role]: id }
      anchors.value = next
    }
  })
}
const anchorStart = anchorModel('start', startOptions)
const anchorEnd = anchorModel('end', endOptions)
const optionLabel = item => `${monthDay(item.visited_date)} ${timeLabel(item)}　${item.place.name}（${item.user.display_name}）`
const adjustPoints = computed(() => pointsOf(anchorScope.value === 'all' ? mapCheckIns.value : (mapGroups.value[anchorScope.value] || []), anchors.value))
// 檢視頁：清單顯示 all 與 list，地圖只畫 all。
const dateGroups = computed(() => groupCheckInsByLocalDate(listCheckIns.value))
const dateTabs = computed(() => Object.keys(dateGroups.value).sort())
const visibleCheckIns = computed(() => activeDate.value === 'all' ? listCheckIns.value : (dateGroups.value[activeDate.value] || []))
const visibleGroups = computed(() => Object.entries(groupCheckInsByLocalDate(visibleCheckIns.value)).sort(([a], [b]) => a.localeCompare(b)))
const visiblePoints = computed(() => pointsOf(onMap(visibleCheckIns.value, display.value), anchors.value))
const detailRange = computed(() => (currentJournal.value ? rangeLabel(currentJournal.value) : ''))

async function createDraft() {
  error.value = ''
  if (!title.value.trim()) return void (error.value = '請填寫日誌標題。')
  if (!rangeValid.value) return void (error.value = '請確認開始與結束時間。')
  try {
    const trip = await createTrip({ title: title.value.trim(), description: null, start_date: startAt.value, end_date: endAt.value })
    if (!trip?.id) throw new Error('建立 Trip 後沒有取得有效 ID')
    const response = await getTripCandidates(trip.id)
    candidates.value = [...response.current, ...response.candidates].map(normalizeCheckIn)
    display.value = tripDisplay(response.current)
    anchors.value = emptyRouteAnchors()
    anchorScope.value = 'all'
    currentJournal.value = tripToJournal({ ...trip, check_ins: response.current })
    journalStore.saveJournal(trip)
    view.value = 'adjust'
  } catch (cause) {
    error.value = cause?.message || '旅遊日誌建立失敗。'
  }
}

async function openJournal(journal) {
  error.value = ''
  try {
    const trip = await getTrip(journal.id)
    const normalized = tripToJournal(trip)
    currentJournal.value = normalized
    title.value = normalized.title
    startAt.value = normalized.start_date
    endAt.value = normalized.end_date
    candidates.value = normalized.check_ins
    display.value = normalized.check_in_display
    anchors.value = emptyRouteAnchors()
    anchorScope.value = 'all'
    activeDate.value = 'all'
    mapFocusId.value = null
    pickedId.value = null
    view.value = 'detail'
  } catch (cause) {
    error.value = cause?.message || '旅遊日誌載入失敗。'
  }
}

function startNew() {
  currentJournal.value = null
  title.value = ''
  startAt.value = new Date().toISOString().slice(0, 10)
  endAt.value = startAt.value
  error.value = ''
  activeDate.value = 'all'
  view.value = 'create'
}

// 依目前的編輯狀態組出要儲存的日誌物件；「完成調整」與資料格式檢視共用，確保看到的就是會存的。
function buildJournal() {
  // 樣本日誌保留原本的區間字串；新建日誌以裝置時區偏移記錄輸入的當地時間。
  return {
    id: currentJournal.value?.id || null,
    title: title.value.trim(),
    description: currentJournal.value?.description ?? null,
    start_date: startAt.value,
    end_date: endAt.value,
    start_at: `${startAt.value}T00:00`,
    end_at: `${endAt.value}T23:59`,
    check_in_ids: sortByTime(candidates.value).map(item => item.id),
    check_in_display: cleanDisplay(display.value, candidates.value),
    route_anchors: cleanRouteAnchors(anchors.value, mapCheckIns.value),
    created_at: currentJournal.value?.created_at || new Date().toISOString()
  }
}

async function finish() {
  if (!title.value.trim()) return void (error.value = '請填寫日誌標題。')
  if (!currentJournal.value?.id) return void (error.value = '缺少 Trip ID，無法儲存。')
  error.value = ''
  try {
    const check_ins = candidates.value.map(item => {
      const mode = displayOf(display.value, item.id)
      return { id: item.id, show_in_journal: mode !== 'hidden', show_on_route: mode === 'all' }
    })
    const trip = await updateTrip(currentJournal.value.id, {
      title: title.value.trim(),
      description: currentJournal.value.description ?? null,
      start_date: startAt.value,
      end_date: endAt.value,
      check_ins
    })
    const saved = trip || await getTrip(currentJournal.value.id)
    journalStore.saveJournal(saved)
    const normalized = tripToJournal(saved)
    currentJournal.value = normalized
    candidates.value = normalized.check_ins
    display.value = normalized.check_in_display
    activeDate.value = 'all'
    mapFocusId.value = null
    pickedId.value = null
    view.value = 'detail'
  } catch (cause) {
    error.value = cause?.message || '旅遊日誌儲存失敗。'
  }
}

function openCheckIn(item) {
  focusedCheckIn.value = item
  view.value = 'checkin'
}

// 回到檢視頁並聚焦地圖標記，清單同步捲到該筆打卡。
async function focusOnMap() {
  activeDate.value = 'all'
  mapFocusId.value = focusedCheckIn.value?.id || null
  view.value = 'detail'
  await nextTick()
  pickedId.value = null
  if (mapFocusId.value) scrollToCheckIn(mapFocusId.value, 'auto')
}

function scrollToCheckIn(id, behavior = 'smooth') {
  detailScroll.value?.querySelector(`[data-checkin-id="${id}"]`)?.scrollIntoView({ block: 'center', behavior })
}

function pickFromMap(id) {
  pickedId.value = id
  if (id) scrollToCheckIn(id)
}

// ── 資料格式檢視：顯示日誌實際儲存的物件，供與後端討論資料表規劃 ──
const dataTab = ref('journal')
const copied = ref(false)
// 展示照片是內嵌 SVG，字串很長；顯示時以說明取代，實際資料仍是 URL 字串。
const shortenPhoto = (key, value) => (key === 'url' && typeof value === 'string' && value.startsWith('data:') ? '（展示用內嵌 SVG，真實資料為照片 URL）' : value)
// 開啟時以目前編輯狀態拍下快照：按「完成調整」會存的就是這個物件（含尚未儲存的勾選與起訖）。
const previewJournal = ref(null)
const dataJson = computed(() => {
  if (!previewJournal.value) return ''
  if (dataTab.value === 'journal') return JSON.stringify(previewJournal.value, null, 2)
  const items = previewJournal.value.check_in_ids.map(id => checkInById.value.get(id)).filter(Boolean)
  return JSON.stringify(items, shortenPhoto, 2)
})
const journalFields = [
  ['id', '日誌識別碼；展示資料以 mock- 開頭，新建日誌目前由前端暫時產生，正式應由後端產生'],
  ['mock', '展示資料標記，正式資料不會有'],
  ['title', '日誌標題'],
  ['start_at／end_at', '旅程區間，ISO 8601 含時區偏移，結束時間含該分鐘'],
  ['check_in_ids', '日誌區間內的打卡 id，依打卡時間排序；打卡本身不複製進日誌'],
  ['check_in_display', '各打卡的顯示設定，只記非預設值：list 只在清單、hidden 地圖與清單都不顯示；未列出即地圖與清單都顯示'],
  ['route_anchors', '足跡起訖：start／end 為全程，days 以當地日期為鍵存各日 start／end；null 為自動（取有時間的最早／最晚打卡），打卡 id 為手動指定'],
  ['created_at', '建立時間，ISO 8601']
]
async function openData() {
  previewJournal.value = buildJournal()
  dataTab.value = 'journal'
  copied.value = false
  view.value = 'data'
  await nextTick()
  content.value?.scrollTo({ top: 0 })
}
async function copyData() {
  try {
    await navigator.clipboard.writeText(dataJson.value)
    copied.value = true
  } catch {
    copied.value = false
  }
}

// ── 補打卡：在同一天兩筆打卡之間補上一筆 ──
// 地點先從完整收藏搜尋（經 Container 取得收藏 Store，進入日誌時同步全部收藏），找不到時到地圖新增收藏後回來。
const FAVORITE_STORE = 'eatGoMapFavoriteStore'
const MEMBER_STORE = 'eatGoMapMemberStore'
const supplement = ref(null)
const knownUsers = computed(() => [...new Map(allCheckIns.value.map(item => [item.user.id, item.user])).values()])
const favoritesLoaded = computed(() => world.hasStore(FAVORITE_STORE) && fullFavoritePlaces(world.store(FAVORITE_STORE).state).length > 0)
function searchablePlaces() {
  const favorites = world.hasStore(FAVORITE_STORE)
    ? fullFavoritePlaces(world.store(FAVORITE_STORE).state)
    : []
  return [...favorites, ...demoPlaces(repositoryCheckIns)]
}
function defaultAuthor(prev) {
  const avatar = world.hasStore(MEMBER_STORE) ? world.store(MEMBER_STORE).state.partnerUser?.avatar_code : null
  return knownUsers.value.find(user => user.avatar_code === avatar) || prev.user
}
function openSupplement(prev, next) {
  supplement.value = {
    afterId: prev.id,
    date: prev.visited_date,
    timezone: prev.timezone,
    time: midpointTime(prev, next),
    userId: defaultAuthor(prev).id,
    keyword: '',
    results: [],
    searched: false,
    message: ''
  }
}
function runSupplementSearch() {
  const current = supplement.value
  current.results = searchPlaces(current.keyword, searchablePlaces())
  current.searched = true
  return current.results
}
// 按確認：有符合的地點就列出來選；都沒有就到地圖新增收藏。
function confirmSupplementSearch() {
  const current = supplement.value
  current.message = ''
  if (!current.keyword.trim()) return void (current.message = '請輸入地點關鍵字。')
  if (!runSupplementSearch().length) goAddFavorite()
}
function pickSupplementPlace(place) {
  const current = supplement.value
  const user = knownUsers.value.find(item => item.id === current.userId)
  const checkIn = createSupplementCheckIn({ place, user, date: current.date, time: current.time, timezone: current.timezone })
  journalStore.addSupplement(checkIn)
  candidates.value = sortByTime([...candidates.value, checkIn])
  supplement.value = null
}
// 到地圖新增收藏：先暫存編輯狀態，地圖頁以 q 帶入關鍵字、return 帶回日誌。
// 地圖路由由其他模組提供，不存在時不跳轉（INV-04）。
function goAddFavorite() {
  const current = supplement.value
  if (!router.resolve('/').matched.length) return void (current.message = '地圖功能未啟用，無法新增收藏。')
  journalStore.saveEditSession({
    journalId: currentJournal.value?.id || null,
    title: title.value, startAt: startAt.value, endAt: endAt.value,
    candidateIds: candidates.value.map(item => item.id),
    display: display.value, anchors: anchors.value, anchorScope: anchorScope.value,
    supplement: { ...current, results: [], searched: false, message: '' }
  })
  router.push({ path: '/', query: { q: current.keyword.trim(), return: '/journal' } })
}
// 從地圖回來：還原編輯狀態，並以原關鍵字重新搜尋（新加入的收藏會出現在結果中）。
onMounted(async () => {
  const session = journalStore.takeEditSession()
  if (session) {
    currentJournal.value = journals.value.find(item => item.id === session.journalId) || null
    title.value = session.title
    startAt.value = session.startAt
    endAt.value = session.endAt
    candidates.value = sortByTime(session.candidateIds.map(id => checkInById.value.get(id)).filter(Boolean))
    display.value = session.display
    anchors.value = session.anchors
    anchorScope.value = session.anchorScope
    supplement.value = session.supplement
    view.value = 'adjust'
  }

  if (world.hasStore(FAVORITE_STORE)) {
    const favoriteStore = world.store(FAVORITE_STORE)
    await favoriteStore.loadCached()
    await favoriteStore.hydrateAll()
  }

  try {
    await journalStore.hydrate()
  } catch (cause) {
    error.value = cause?.message || '旅遊日誌載入失敗。'
  }

  if (session?.supplement?.keyword) {
    runSupplementSearch()
    if (!supplement.value.results.length) supplement.value.message = '還沒找到這個地點，可以再到地圖新增收藏，或換個關鍵字。'
  }
})

async function refreshTrips() {
  error.value = ''
  try {
    await journalStore.hydrate()
  } catch (cause) {
    error.value = cause?.message || '旅遊日誌載入失敗。'
  }
}

async function removeCurrentTrip() {
  if (!currentJournal.value?.id || !window.confirm(`確定刪除「${currentJournal.value.title}」？原始打卡不會被刪除。`)) return
  try {
    await journalStore.removeJournal(currentJournal.value.id)
    currentJournal.value = null
    view.value = 'list'
  } catch (cause) {
    error.value = cause?.message || '旅遊日誌刪除失敗。'
  }
}

function goBack() {
  if (view.value === 'checkin') return void (view.value = 'detail')
  if (view.value === 'data') return void (view.value = 'adjust')
  if (view.value === 'adjust' && !currentJournal.value) return void (view.value = 'create')
  // 未按「完成調整」就返回時，放棄本次勾選與起訖變更。
  if (view.value === 'adjust') return openJournal(currentJournal.value)
  view.value = currentJournal.value && view.value === 'adjust' ? 'detail' : 'list'
}

const headerTitle = computed(() => ({
  list: 'EatGoMap', create: '建立旅遊日誌', adjust: '編輯打卡清單',
  detail: currentJournal.value?.title || '旅遊日誌', checkin: '打卡詳情', data: '日誌資料格式'
}[view.value]))
</script>

<template lang="pug">
main.journal-page
  header.journal-header(:class="{ 'journal-header-bar': view !== 'list' }")
    button.back(type="button" v-if="view !== 'list'" @click="goBack" aria-label="返回上一頁")
      svg(viewBox="0 0 24 24" aria-hidden="true")
        path(d="M15 5l-7 7 7 7")
    span.journal-brand-logo(v-if="view === 'list'" aria-label="EatGoMap")
      img(src="/eatgomap-icon.svg" alt="" aria-hidden="true")
      strong EatGoMap
    strong(v-else) {{ headerTitle }}
    button.edit-journal(v-if="view === 'detail'" type="button" @click="anchorScope = 'all'; view = 'adjust'" aria-label="編輯打卡清單")
      svg(viewBox="0 0 24 24" aria-hidden="true")
        path(d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4")
    span.demo-badge(v-else) Trips API

  .journal-content(ref="content" :class="{ 'journal-content--split': view === 'detail' }")
    //- 01 日誌首頁
    template(v-if="view === 'list'")
      .journal-hero
        img.journal-hero-icon(src="/eatgomap-icon.svg" alt="" aria-hidden="true")
        div
          h1 旅遊日誌
          p 一起記錄旅程足跡，產生屬於我們的旅遊地圖。
      button.primary(type="button" @click="startNew") ＋ 產生旅遊地圖
      .section-row
        h2 我的旅遊日誌
        button.reset-demo(type="button" @click="refreshTrips") 重新整理
      p.hint(v-if="journalStore.state.syncState === 'loading'") 正在讀取旅遊日誌…
      p.error(v-if="error" role="alert") {{ error }}
      p.hint(v-if="!journalCards.length") 目前沒有日誌，建立一篇開始整理足跡。
      button.journal-card(v-for="card in journalCards" :key="card.journal.id" type="button" @click="openJournal(card.journal)")
        .card-map
          FootprintMap(:points="card.points" compact :label="`${card.journal.title}的足跡縮圖`")
        .card-body
          strong {{ card.journal.title }}
          span.meta
            svg(viewBox="0 0 24 24" aria-hidden="true")
              rect(x="4" y="5" width="16" height="15" rx="2")
              path(d="M4 10h16M9 3v4M15 3v4")
            | {{ rangeLabel(card.journal) }}
          span.meta
            svg(viewBox="0 0 24 24" aria-hidden="true")
              path(d="M19 10c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0z")
              circle(cx="12" cy="10" r="2.4")
            | {{ card.count }} 個打卡點
        span.chevron(aria-hidden="true") ›
      p.demo-note 旅遊日誌由遠端 Trips API 共同保存，Tako 與 Julie 都能查看與編輯。

    //- 02 建立旅遊日誌
    template(v-else-if="view === 'create'")
      label.field 日誌標題
        input(v-model="title" placeholder="例如：台北週末散步")
      label.field 開始日期
        input(v-model="startAt" type="date")
      label.field 結束日期
        input(v-model="endAt" type="date")
      p.info-note
        span(aria-hidden="true") ⓘ
        | 建立基本資料後，會從遠端載入日期範圍內兩人的候選打卡。
      p.error(v-if="error" role="alert") {{ error }}
      button.primary(type="button" @click="createDraft") 產生草稿

    //- 03 調整打卡清單
    template(v-else-if="view === 'adjust'")
      p.info-note
        span(aria-hidden="true") ⓘ
        | 點每筆右邊的圓點切換顯示方式，隨時可以改回。
      p.display-legend
        span
          i.all
          | 綠：顯示
        span
          i.list
          | 黃：地圖不顯示（只在清單）
        span
          i.hidden
          | 灰：皆不顯示
      p.hint(v-if="!candidates.length") 這段時間沒有展示打卡紀錄。
      p.error(v-if="error" role="alert") {{ error }}
      .route-preview.small(v-if="adjustPoints.length" aria-label="已選足跡預覽")
        FootprintMap(:points="adjustPoints" label="已選打卡的足跡")
      section.route-anchors(v-if="mapDates.length" aria-label="足跡起點與終點")
        .date-tabs(role="tablist" aria-label="起訖範圍")
          button(type="button" role="tab" :aria-selected="anchorScope === 'all'" :class="{ active: anchorScope === 'all' }" @click="anchorScope = 'all'") 全程
          button(v-for="date in mapDates" :key="date" type="button" role="tab" :aria-selected="anchorScope === date" :class="{ active: anchorScope === date }" @click="anchorScope = date") {{ monthDay(date) }}
        label.anchor-field
          span.anchor-tag.start 起
          span {{ anchorScope === 'all' ? '全程起點' : '當天起點' }}
          select(v-model="anchorStart")
            option(value="") {{ autoStartLabel }}
            option(v-for="item in startOptions" :key="item.id" :value="item.id") {{ optionLabel(item) }}
        label.anchor-field
          span.anchor-tag.end 終
          span {{ anchorScope === 'all' ? '全程終點' : '當天終點' }}
          select(v-model="anchorEnd")
            option(value="") {{ autoEndLabel }}
            option(v-for="item in endOptions" :key="item.id" :value="item.id") {{ optionLabel(item) }}
        p.hint {{ anchorScope === 'all' ? '全程起點從第一天、終點從最後一天選擇，優先於當天設定。' : '只影響這一天的連線順序；其餘打卡依時間排列。' }}
      section.day-group(v-for="[date, items] in candidateGroups" :key="date")
        h3.day-title
          svg(viewBox="0 0 24 24" aria-hidden="true")
            rect(x="4" y="5" width="16" height="15" rx="2")
            path(d="M4 10h16M9 3v4M15 3v4")
          | {{ monthDay(date) }}
          small （共 {{ items.length }} 個打卡）
        template(v-for="(item, index) in items" :key="item.id")
          .checkin-row(:class="`display-${displayOf(display, item.id)}`")
            img.thumb(v-if="item.photos.length" :src="item.photos[0].url" :alt="item.photos[0].alt")
            span.thumb.thumb-empty(v-else aria-hidden="true") {{ item.place.name.slice(0, 1) }}
            span.row-body
              strong
                span.time {{ timeLabel(item) }}
                | {{ item.place.name }}
              span.author
                img(:src="avatarFor(item.user)" alt="")
                | {{ item.user.display_name }}
                em(v-if="!hasLocation(item)") 無位置
            button.display-toggle(type="button" :class="displayOf(display, item.id)" @click="cycleDisplay(item.id)" :aria-label="`${item.place.name}：${DISPLAY_LABELS[displayOf(display, item.id)]}，點擊切換`" :title="DISPLAY_LABELS[displayOf(display, item.id)]")
              span.dot(aria-hidden="true")
              span.text(aria-hidden="true") {{ DISPLAY_SHORT[displayOf(display, item.id)] }}
          //- 同一天兩筆打卡之間的補打卡按鈕；展開時在此顯示補打卡面板。
          .supplement-slot(v-if="index < items.length - 1")
            button.supplement-add(v-if="supplement?.afterId !== item.id" type="button" :aria-label="`在 ${item.place.name} 與 ${items[index + 1].place.name} 之間補打卡`" title="補打卡" @click="openSupplement(item, items[index + 1])")
              span(aria-hidden="true") +
            form.supplement-panel(v-else @submit.prevent="confirmSupplementSearch" aria-label="補打卡")
              .supplement-head
                strong 補打卡 · {{ monthDay(supplement.date) }}
                button.supplement-close(type="button" aria-label="取消補打卡" @click="supplement = null") ×
              .supplement-fields
                label
                  span 時間
                  input(type="time" v-model="supplement.time" required)
                label
                  span 打卡者
                  select(v-model="supplement.userId")
                    option(v-for="user in knownUsers" :key="user.id" :value="user.id") {{ user.display_name }}
              .supplement-search
                input(type="search" v-model="supplement.keyword" placeholder="搜尋收藏的地點" aria-label="補打卡地點關鍵字" enterkeyhint="search")
                button(type="submit") 確認
              p.hint(v-if="!favoritesLoaded") 完整收藏尚未載入，目前只能搜尋展示地點。
              p.error(v-if="supplement.message" role="alert") {{ supplement.message }}
              ul.supplement-results(v-if="supplement.results.length")
                li(v-for="place in supplement.results" :key="place.key")
                  button(type="button" @click="pickSupplementPlace(place)")
                    strong {{ place.name }}
                    small {{ place.source === 'favorite' ? '收藏' : '展示' }}{{ place.address ? ` · ${place.address}` : '' }}{{ Number.isFinite(place.latitude) ? '' : ' · 無位置' }}
              button.supplement-map(v-if="supplement.searched" type="button" @click="goAddFavorite") 都不是，到地圖新增收藏
      p.hint 都顯示 {{ displayCounts.all }} 筆（{{ mapCheckIns.length }} 筆有位置畫在地圖）、只在清單 {{ displayCounts.list }} 筆、不顯示 {{ displayCounts.hidden }} 筆。
      .adjust-actions
        button.secondary(type="button" @click="openData") { } 資料格式
        button.primary(type="button" @click="finish") 完成調整

    //- 04 檢視旅遊日誌
    template(v-else-if="view === 'detail'")
      //- 上方日期區間、地圖與日期分頁固定；下方打卡清單獨立捲動。
      .detail-fixed
        p.range-line
          svg(viewBox="0 0 24 24" aria-hidden="true")
            rect(x="4" y="5" width="16" height="15" rx="2")
            path(d="M4 10h16M9 3v4M15 3v4")
          | {{ detailRange }}
        .route-preview.live(v-if="visiblePoints.length" aria-label="足跡地圖")
          JourneyMap(:points="visiblePoints" :focus-id="mapFocusId" label="依打卡時間連接的足跡" @select="pickFromMap")
        .date-tabs(aria-label="打卡日期")
          button(type="button" :class="{ active: activeDate === 'all' }" @click="activeDate = 'all'; mapFocusId = null; pickedId = null") 全部
          button(v-for="date in dateTabs" :key="date" type="button" :class="{ active: activeDate === date }" @click="activeDate = date; mapFocusId = null; pickedId = null") {{ monthDay(date) }}
      .detail-scroll(ref="detailScroll")
        p.hint(v-if="!visibleCheckIns.length") 目前沒有選取的打卡點。
        p.hint(v-else-if="!visiblePoints.length") 這些打卡點都沒有位置，無法顯示足跡。
        section.day-group(v-for="[date, items] in visibleGroups" :key="date")
          h3.day-title
            svg(viewBox="0 0 24 24" aria-hidden="true")
              rect(x="4" y="5" width="16" height="15" rx="2")
              path(d="M4 10h16M9 3v4M15 3v4")
            | {{ monthDay(date) }}
            small （共 {{ items.length }} 個打卡）
          ol.timeline
            li(v-for="item in items" :key="item.id")
              button.timeline-card(type="button" :class="{ focused: mapFocusId === item.id || pickedId === item.id }" :data-checkin-id="item.id" @click="openCheckIn(item)")
                span.row-body
                  strong
                    span.time {{ timeLabel(item) }}
                    | {{ item.place.name }}
                  span.author
                    img(:src="avatarFor(item.user)" alt="")
                    | {{ item.user.display_name }}
                    em(v-if="!hasLocation(item)") 無位置
                  span.comment {{ item.comment }}
                img.thumb.large(v-if="item.photos.length" :src="item.photos[0].url" :alt="item.photos[0].alt")
        button.secondary.trip-delete(type="button" @click="removeCurrentTrip") 刪除這篇旅遊日誌
        p.demo-note 刪除日誌只會 soft delete Trip，不會刪除原始打卡。

    //- 05 查看打卡詳情
    //- 資料格式：檢視此篇日誌實際儲存的物件
    template(v-else-if="view === 'data'")
      p.info-note
        span(aria-hidden="true") ⓘ
        | 這是現在按下「完成調整」會存下的日誌物件，包含尚未儲存的勾選與起訖。日誌只存打卡 id，打卡內容由打卡資料提供。
      .date-tabs(role="tablist" aria-label="資料種類")
        button(type="button" role="tab" :aria-selected="dataTab === 'journal'" :class="{ active: dataTab === 'journal' }" @click="dataTab = 'journal'; copied = false") 日誌（儲存內容）
        button(type="button" role="tab" :aria-selected="dataTab === 'checkins'" :class="{ active: dataTab === 'checkins' }" @click="dataTab = 'checkins'; copied = false") 引用的打卡
      dl.field-notes(v-if="dataTab === 'journal'")
        template(v-for="[name, note] in journalFields" :key="name")
          dt {{ name }}
          dd {{ note }}
      p.hint(v-else) 打卡由打卡功能建立，日誌只引用；以下為此篇引用的 {{ previewJournal?.check_in_ids.length || 0 }} 筆打卡，供比對欄位。
      pre.data-json {{ dataJson }}
      button.secondary(type="button" @click="copyData") {{ copied ? '已複製' : '複製 JSON' }}

    template(v-else-if="view === 'checkin'")
      h1.place-title
        svg(viewBox="0 0 24 24" aria-hidden="true")
          path(d="M19 10c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0z" fill="#f0705a")
          circle(cx="12" cy="10" r="2.6" fill="white")
        | {{ focusedCheckIn.place.name }}
      p.detail-line
        svg(viewBox="0 0 24 24" aria-hidden="true")
          rect(x="4" y="5" width="16" height="15" rx="2")
          path(d="M4 10h16M9 3v4M15 3v4")
        | {{ fullDate(focusedCheckIn.visited_date) }}　{{ timeLabel(focusedCheckIn) }}
      p.detail-line
        img.avatar(:src="avatarFor(focusedCheckIn.user)" alt="")
        | {{ focusedCheckIn.user.display_name }} 打卡
      .stars(v-if="focusedCheckIn.personal_rating" :aria-label="`${focusedCheckIn.personal_rating} 顆星`")
        span(v-for="n in 5" :key="n" :class="{ on: n <= focusedCheckIn.personal_rating }") ★
      p.hint(v-else) 未評分
      .photo-grid(v-if="focusedCheckIn.photos.length" :class="{ single: focusedCheckIn.photos.length === 1 }")
        img(v-for="item in focusedCheckIn.photos" :key="item.id" :src="item.url" :alt="item.alt")
      .photo-placeholder(v-else) 沒有照片
      h2.comment-title
        svg(viewBox="0 0 24 24" aria-hidden="true")
          path(d="M4 5h16v11H9l-5 4z")
        | 心得
      p.comment-box {{ focusedCheckIn.comment || '沒有留下心得' }}
      button.secondary(type="button" @click="focusOnMap") 查看地圖
  BottomNav
aside.journal-prototype-note
  span.journal-prototype-tag VISUAL PROTOTYPE
  h2 一起把旅程，整理成日誌。
  p 先用展示資料走通建立、調整與查看足跡的流程，再依實際使用感受逐步調整。足跡使用 Google 地圖；照片為示意插畫。
  .journal-note-list
    span
      b 01
      | 選擇一段旅程時間
    span
      b 02
      | 整理兩人的打卡紀錄
    span
      b 03
      | 檢視共享旅遊足跡
</template>

<style lang="sass">
.eat-go-map-shell:has(.journal-page)
  display: grid
  grid-template-columns: minmax(360px, 500px) minmax(280px, 420px)
  align-items: center
  justify-content: center
  gap: clamp(44px, 7vw, 112px)
  padding: clamp(24px, 4vw, 64px)
  overflow: hidden
  background: radial-gradient(circle at 15% 12%, rgba(236, 107, 79, .13), transparent 30%), radial-gradient(circle at 88% 88%, rgba(91, 131, 131, .17), transparent 31%), #f4efe7

.journal-page
  height: min(900px, calc(100dvh - 48px))
  min-height: 680px
  background: #fffdf9
  color: #132727
  position: relative
  width: min(100%, 460px)
  margin: 0
  border: 10px solid #162121
  border-radius: 42px
  overflow: hidden
  box-shadow: 0 36px 80px rgba(34, 49, 49, .24), inset 0 0 0 2px rgba(255,255,255,.18)

.journal-header
  display: flex
  align-items: center
  justify-content: space-between
  min-height: 56px
  padding: 12px 16px
  border-bottom: 1px solid #dededb
  background: #fbfaf8
  color: #376768

.journal-header .back
  border: 0
  background: transparent
  color: #376768

.journal-content
  max-width: 600px
  margin: auto
  height: calc(100% - 56px)
  overflow-y: auto
  padding: 18px 16px 100px
  display: grid
  // 內容超出可捲動高度時，避免 overflow 非 visible 的列（足跡圖、日期分頁）被壓縮為 0。
  grid-auto-rows: max-content
  align-content: start
  gap: 14px


.journal-content h1, .journal-content h2, .journal-content h3, .journal-content p
  margin: 0

.journal-content h1
  font-size: var(--egm-text-23)
  line-height: 1.25

.journal-content h2
  font-size: var(--egm-text-17)

.journal-content p
  color: #6f7b78
  font-size: var(--egm-text-13)
  line-height: 1.6

.journal-content svg
  flex: none

.journal-content button
  cursor: pointer
  font: inherit

.journal-content .primary, .journal-content .secondary
  padding: 14px
  border-radius: 12px
  font-size: var(--egm-text-15)
  font-weight: 800

.journal-content .primary
  border: 0
  background: #376768
  color: white
  box-shadow: 0 8px 18px rgba(55, 103, 104, .22)

.journal-content .secondary
  display: flex
  justify-content: center
  border: 1.5px solid #376768
  background: white
  color: #376768

.journal-header-bar
  background: #376768
  color: white
  border-bottom: 0

.journal-header-bar .back, .journal-header .edit-journal
  display: grid
  place-items: center
  width: 34px
  height: 34px
  padding: 0
  border: 0
  background: transparent
  color: inherit
  cursor: pointer

.journal-header svg
  width: 22px
  height: 22px
  fill: none
  stroke: currentColor
  stroke-width: 2.2
  stroke-linecap: round
  stroke-linejoin: round

.journal-header strong
  font-size: var(--egm-text-17)

.journal-brand-logo
  display: flex
  align-items: center
  gap: 5px
  padding: 4px 9px 4px 4px
  border-radius: 14px
  background: #376768
  color: #fffdf9
  box-shadow: 0 3px 9px rgba(38, 74, 74, .18)

.journal-brand-logo img
  width: 34px
  height: 34px
  display: block
  border-radius: 9px
  object-fit: contain

.journal-brand-logo strong
  font-size: var(--egm-text-11)

.demo-badge
  padding: 4px 9px
  border-radius: 999px
  background: rgba(240, 112, 90, .14)
  color: #c4513c
  font-size: var(--egm-text-11)
  font-weight: 800

.journal-header-bar .demo-badge
  background: rgba(255, 255, 255, .18)
  color: white

.journal-hero
  display: flex
  align-items: center
  gap: 12px
  padding-top: 6px

.journal-hero-icon
  width: 120px
  height: 120px
  flex: none
  display: block
  border-radius: 13px
  object-fit: contain

.journal-hero h1
  font-size: var(--egm-text-26)
  color: #193333

.section-row
  display: flex
  align-items: center
  justify-content: space-between
  margin-top: 4px

.reset-demo
  border: 1px solid #b7d3c7
  border-radius: 999px
  padding: 5px 10px
  background: white
  color: #376768
  font-size: var(--egm-text-12)

.journal-card
  display: grid
  grid-template-columns: 112px 1fr auto
  align-items: center
  gap: 12px
  width: 100%
  padding: 10px
  border: 1px solid #dfe8e4
  border-radius: 16px
  background: white
  color: inherit
  text-align: left
  box-shadow: 0 6px 16px rgba(34, 49, 49, .06)

.card-map
  width: 112px
  height: 60px
  overflow: hidden
  border-radius: 11px

.card-body
  display: grid
  gap: 5px

.card-body strong
  font-size: var(--egm-text-16)

.meta, .range-line, .detail-line, .day-title
  display: flex
  align-items: center
  gap: 6px
  color: #4e5e5e
  font-size: var(--egm-text-12-5)

.meta svg, .range-line svg, .detail-line svg, .day-title svg, .comment-title svg
  width: 15px
  height: 15px
  fill: none
  stroke: #376768
  stroke-width: 2
  stroke-linejoin: round

.chevron
  color: #9aa7a3
  font-size: var(--egm-text-22)

.field
  display: grid
  gap: 6px
  font-size: var(--egm-text-14)
  font-weight: 800

.field-label
  font-size: var(--egm-text-14)
  font-weight: 800

.journal-content input:not([type="checkbox"])
  width: 100%
  padding: 12px
  border: 1px solid #ceddd7
  border-radius: 10px
  background: white
  font: inherit
  font-weight: 500

.info-note
  display: flex
  gap: 6px
  padding: 9px 12px
  border-radius: 10px
  background: #e5f1ec
  color: #2d5a5a !important

.hint, .demo-note
  font-size: var(--egm-text-12-5)

.demo-note
  text-align: center
  color: #98a3a0 !important

.route-preview
  flex: none
  height: 180px
  min-height: 180px
  overflow: hidden
  border-radius: 16px
  box-shadow: inset 0 0 0 1px #dbe7e2

.route-preview.live
  height: 240px
  min-height: 240px

.route-preview.small
  height: 140px
  min-height: 140px

.adjust-actions
  display: grid
  grid-template-columns: auto 1fr
  gap: 8px

.field-notes
  display: grid
  grid-template-columns: max-content 1fr
  gap: 6px 10px
  margin: 0
  padding: 12px
  border: 1px solid #dbe7e2
  border-radius: 14px
  background: white
  font-size: var(--egm-text-12-5)

.field-notes dt
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace
  font-weight: 700
  color: #376768

.field-notes dd
  margin: 0
  color: #475757

.data-json
  margin: 0
  padding: 12px
  max-height: 52vh
  overflow: auto
  border-radius: 14px
  background: #112121
  color: #dbebe4
  font: 12px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace
  white-space: pre
  user-select: text

.route-anchors
  display: grid
  gap: 10px
  padding: 12px
  border: 1px solid #dbe7e2
  border-radius: 16px
  background: white

.anchor-field
  display: grid
  grid-template-columns: auto auto 1fr
  align-items: center
  gap: 8px
  font-size: var(--egm-text-13)
  font-weight: 700
  color: #2c4d4d

.anchor-field select
  min-width: 0
  padding: 8px 10px
  border: 1px solid #cfe0d9
  border-radius: 9px
  background: #fbfdfc
  color: #1b2d2e
  font: inherit
  font-weight: 600

.anchor-tag
  display: grid
  place-items: center
  width: 24px
  height: 24px
  border-radius: 7px
  color: white
  font-size: var(--egm-text-12)

.anchor-tag.start
  background: #376768

.anchor-tag.end
  background: #334141

.day-group
  display: grid
  gap: 8px

.day-title
  font-size: var(--egm-text-14)
  font-weight: 800
  color: #1b2d2e

.day-title small
  color: #7b8784
  font-weight: 600

.checkin-row
  display: grid
  grid-template-columns: 56px 1fr auto
  align-items: center
  gap: 10px
  padding: 8px 10px
  border: 1px solid #e0eae6
  border-radius: 14px
  background: white

.checkin-row.display-hidden
  background: #f3f7f5

.checkin-row.display-hidden .thumb, .checkin-row.display-hidden .row-body
  opacity: .45

// 顯示切換：綠＝地圖與清單、黃＝只在清單、灰＝都不顯示。外圈放大點擊範圍。
.display-toggle
  display: grid
  justify-items: center
  align-content: center
  gap: 3px
  min-width: 64px
  min-height: 44px
  padding: 2px 0
  border: 0
  background: transparent

.display-toggle .dot
  width: 22px
  height: 22px
  border-radius: 50%
  border: 3px solid white
  box-shadow: 0 0 0 1.5px currentColor
  background: currentColor

.display-toggle .text
  font-size: var(--egm-text-11)
  font-weight: 800
  line-height: 1.2
  white-space: nowrap

.display-toggle.all
  color: #1f9d6b

.display-toggle.list
  color: #c48d00

.display-toggle.hidden
  color: #a3aaa8

.supplement-slot
  display: grid
  justify-items: center
  margin: -4px 0

.supplement-add
  display: grid
  place-items: center
  width: 28px
  height: 28px
  padding: 0
  border: 1.5px dashed #98c6c6
  border-radius: 50%
  background: #f5faf8
  color: #376768
  font-size: var(--egm-text-18)
  font-weight: 800
  line-height: 1

.supplement-panel
  justify-self: stretch
  display: grid
  gap: 10px
  margin: 4px 0
  padding: 12px
  border: 1.5px solid #376768
  border-radius: 14px
  background: #f5faf8

.supplement-head
  display: flex
  align-items: center
  justify-content: space-between
  color: #376768

.supplement-close
  width: 28px
  height: 28px
  border: 0
  background: transparent
  color: #4e5e5e
  font-size: var(--egm-text-20)

// 兩欄以 minmax(0, 1fr) 允許縮小：iOS 的時間輸入框有固有最小寬度，用 1fr 會撐破版面。
.supplement-fields
  display: grid
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)
  gap: 8px

.supplement-fields label
  display: grid
  gap: 4px
  min-width: 0
  font-size: var(--egm-text-12)
  font-weight: 700
  color: #4e5e5e

// 字級 16px 避免 iOS 聚焦輸入框時自動放大畫面。
.supplement-fields input, .supplement-fields select, .supplement-search input
  box-sizing: border-box
  width: 100%
  min-width: 0
  height: 40px
  margin: 0
  padding: 0 10px
  border: 1px solid #cfe0d9
  border-radius: 9px
  background: white
  color: #1b2d2e
  font-family: inherit
  font-size: var(--egm-text-16)
  font-weight: 600
  line-height: 1.2
  -webkit-appearance: none
  appearance: none

.supplement-fields input[type="time"]
  display: flex
  align-items: center
  text-align: left

.supplement-fields input[type="time"]::-webkit-date-and-time-value
  text-align: left

.supplement-fields select
  padding-right: 28px
  background: white url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M7 10l5 5 5-5' fill='none' stroke='%234f5d59' stroke-width='2'/%3E%3C/svg%3E") no-repeat right 8px center / 16px

// 很窄的螢幕改成上下排列。
@media (max-width: 340px)
  .supplement-fields
    grid-template-columns: minmax(0, 1fr)

.supplement-search
  display: grid
  grid-template-columns: minmax(0, 1fr) auto
  gap: 8px

.supplement-search button
  padding: 8px 14px
  border: 0
  border-radius: 9px
  background: #376768
  color: white
  font-weight: 800

.supplement-results
  display: grid
  gap: 6px
  margin: 0
  padding: 0
  list-style: none

.supplement-results button
  display: grid
  gap: 2px
  width: 100%
  padding: 8px 10px
  border: 1px solid #dbe7e2
  border-radius: 10px
  background: white
  color: #1b2d2e
  text-align: left

.supplement-results small
  color: #6b7875

.supplement-map
  padding: 8px
  border: 1px dashed #98c6c6
  border-radius: 10px
  background: transparent
  color: #376768
  font-weight: 700

.display-legend
  display: flex
  flex-wrap: wrap
  gap: 4px 12px
  font-size: var(--egm-text-12)
  color: #4e5e5e

.display-legend i
  display: inline-block
  width: 10px
  height: 10px
  margin-right: 4px
  border-radius: 50%
  vertical-align: -1px

.display-legend .all
  background: #1f9d6b

.display-legend .list
  background: #e3a812

.display-legend .hidden
  background: #a3aaa8

.thumb
  width: 56px
  height: 44px
  object-fit: cover
  border-radius: 9px

.thumb.large
  width: 76px
  height: 60px

.thumb-empty
  display: grid
  place-items: center
  background: #e3efea
  color: #376768
  font-weight: 800

.row-body
  display: grid
  gap: 4px
  min-width: 0

.row-body strong
  display: flex
  gap: 8px
  font-size: var(--egm-text-14-5)

.row-body .time
  color: #376768

.author
  display: flex
  align-items: center
  gap: 5px
  color: #5e6b68
  font-size: var(--egm-text-12)

.author img, .detail-line .avatar
  width: 20px
  height: 20px
  border-radius: 50%
  background: #eef4f2

.author em
  margin-left: 4px
  padding: 1px 6px
  border-radius: 999px
  background: #f3ece4
  color: #9a6b45
  font-size: var(--egm-text-11)
  font-style: normal

.date-tabs
  display: flex
  gap: 6px
  overflow-x: auto

.date-tabs button
  flex: 1 0 auto
  min-width: 64px
  border: 1px solid #cfe0d9
  border-radius: 9px
  padding: 8px 12px
  background: white
  color: #2c4d4d
  font-weight: 700

.date-tabs button.active
  border-color: #376768
  background: #376768
  color: white

.timeline
  display: grid
  gap: 10px
  margin: 0
  padding: 0 0 0 16px
  list-style: none
  border-left: 2px solid #cfe3db

.timeline li
  position: relative

.timeline li::before
  content: ''
  position: absolute
  left: -23px
  top: 16px
  width: 10px
  height: 10px
  border: 2px solid #376768
  border-radius: 50%
  background: white

.timeline-card
  display: grid
  grid-template-columns: 1fr auto
  gap: 10px
  width: 100%
  padding: 10px 12px
  border: 1px solid #e0eae6
  border-radius: 14px
  background: white
  color: inherit
  text-align: left

.timeline-card.focused
  border-color: #376768
  background: #e7f2ed

.comment
  color: #56625f
  font-size: var(--egm-text-12-5)
  line-height: 1.5
  display: -webkit-box
  -webkit-line-clamp: 2
  -webkit-box-orient: vertical
  overflow: hidden

.place-title
  display: flex
  align-items: center
  gap: 6px

.place-title svg
  width: 26px
  height: 26px

.stars
  display: flex
  gap: 3px
  font-size: var(--egm-text-24)
  color: #d9dedc

.stars .on
  color: #f5b82e

.photo-grid
  display: grid
  grid-template-columns: 1fr 1fr
  gap: 8px

.photo-grid.single
  grid-template-columns: 1fr

.photo-grid img
  width: 100%
  aspect-ratio: 4 / 3
  object-fit: cover
  border-radius: 12px

.photo-placeholder
  min-height: 90px
  display: grid
  place-items: center
  border-radius: 14px
  background: #eef3f1
  color: #7b8784
  font-size: var(--egm-text-13)

.comment-title
  display: flex
  align-items: center
  gap: 6px

.comment-box
  padding: 12px 14px
  border: 1px solid #e0eae6
  border-radius: 12px
  background: #fbfaf7
  color: #2a3838 !important
  font-size: var(--egm-text-14) !important

.journal-content--split
  display: flex
  flex-direction: column
  overflow: hidden
  padding-bottom: 0

.detail-fixed
  flex: none
  display: grid
  gap: 12px
  padding-bottom: 12px
  border-bottom: 1px solid #e3ebe8

.detail-scroll
  flex: 1
  min-height: 0
  overflow-y: auto
  display: grid
  grid-auto-rows: max-content
  align-content: start
  gap: 14px
  margin: 0 -16px
  padding: 14px 16px 100px
  // 底部導覽浮在清單上方，置中捲動時扣掉被遮住的區域
  scroll-padding: 14px 0 100px

.journal-content .error
  color: #b32828

.journal-prototype-note
  max-width: 390px

.journal-prototype-tag
  display: inline-flex
  padding: 7px 11px
  border: 1px solid rgba(55, 103, 104,.24)
  border-radius: 999px
  color: #376768
  font-size: var(--egm-text-10)
  font-weight: 900
  letter-spacing: .18em

.journal-prototype-note h2
  max-width: 360px
  margin: 22px 0 16px
  font-size: var(--egm-text-display)
  line-height: 1.08
  letter-spacing: -.045em

.journal-prototype-note p
  margin: 0
  color: #68726f
  font-size: var(--egm-text-15)
  line-height: 1.85

.journal-note-list
  display: grid
  gap: 13px
  margin-top: 34px

.journal-note-list span
  display: flex
  align-items: center
  gap: 14px
  color: #3e5252
  font-size: var(--egm-text-13)
  font-weight: 800

.journal-note-list b
  width: 36px
  height: 36px
  display: grid
  place-items: center
  border-radius: 12px
  background: rgba(55, 103, 104,.1)
  color: #376768
  font-size: var(--egm-text-10)


// 矮螢幕（如 iPhone SE）縮小地圖，保留清單可閱讀的高度。
@media (max-height: 760px)
  .route-preview.live
    height: 180px
    min-height: 180px

@media (max-width: 920px)
  .eat-go-map-shell:has(.journal-page)
    grid-template-columns: minmax(320px, 500px)
    padding: 20px

  .journal-prototype-note
    display: none

@media (max-width: 560px)
  .eat-go-map-shell:has(.journal-page)
    display: block
    padding: 0
    background: #fffdf9

  .journal-page
    width: 100%
    height: 100dvh
    min-height: 0
    margin: 0
    border: 0
    border-radius: 0
    box-shadow: none
</style>
