<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import world from '@/world.js'
import UiSlot from '@/components/UiSlot.vue'
import { memberFor } from '../../../components/members.js'
import { countdown, formatRange } from '../meetupTime.js'
import { groupByPlace, placeFrom, placeLabel, positionOf } from '../meetupPlace.js'
import { seenKey } from '../seenStore.js'
import { markerContent, markerLabel } from '../meetupMarker.js'
import AttachPlace from './AttachPlace.vue'
import MeetupCard from './MeetupCard.vue'
import PlacePicker from './PlacePicker.vue'
import MeetupDetail from './MeetupDetail.vue'
import MeetupForm from './MeetupForm.vue'
import MeetupList from './MeetupList.vue'

const OVERLAY = 'meetups'
const REFRESH_MS = 60000
const CARD_HEIGHT = 74
const store = world.store('eatGoMapMeetupStore')
const seen = world.store('eatGoMapMeetupSeenStore')
const host = world.hasStore('eatGoMapMapHostStore') ? world.store('eatGoMapMapHostStore') : null
const members = world.hasStore('eatGoMapMemberStore') ? world.store('eatGoMapMemberStore') : null
const notices = world.hasStore('eatGoMapNotificationStore') ? world.store('eatGoMapNotificationStore') : null
const route = useRoute()
const router = useRouter()

const clock = ref(Date.now())
const now = computed(() => clock.value + store.state.clockOffset)
const screen = ref('list')
const editing = ref(null)
const origin = ref('list')
const tab = ref('upcoming')
const form = ref(null)
const sheet = ref(null)
const notice = ref('')
const missing = ref(false)
const picking = ref(null)
const plannedPlace = ref(null)
const peek = ref(null)
const spotId = ref('')
let timer
let noticeTimer

const signedIn = computed(() => Boolean(members?.state.memberId) && !host?.state.switching)
const isOpen = computed(() => host?.state.overlay === OVERLAY)
const upcoming = computed(() => store.state.items.filter(item => item.archive_at > now.value))
const nearest = computed(() => upcoming.value[0] || null)
// 點開看過的聚會不再佔用地圖下方，按鈕上的場數則保留到聚會結束。
const showCard = computed(() => {
  if (!signedIn.value || store.state.status !== 'ready' || !nearest.value) return false
  return !seen.state.keys.includes(seenKey(store.state.viewer, nearest.value))
})
// 清單、收藏卡與地圖標記共用同一份聚會資料。
const groups = computed(() => signedIn.value && store.state.status === 'ready' ? groupByPlace(upcoming.value) : [])
const spotItems = computed(() => groups.value.find(group => group.id === spotId.value)?.items || [])
const favorites = computed(() => host?.places() || [])
const detailFavorite = computed(() => favorites.value.find(place => place.favoriteId === store.state.detail?.place?.favorite_id) || null)
const detailCover = computed(() => {
  const id = detailFavorite.value?.favoriteId
  return id && world.hasStore('eatGoMapFavoriteStore') ? world.store('eatGoMapFavoriteStore').state.covers?.[id]?.thumbnail_url || '' : ''
})
const memberName = id => memberFor({ id })?.label || '成員'

function refresh() {
  if (document.hidden || !signedIn.value || route.path !== '/') return
  clock.value = Date.now()
  // 等待重新選會員時，不反覆送出請求。
  if (store.state.status === 'reselect' && !isOpen.value) return
  void store.load()
}

function open(next = 'list', item = null) {
  host?.openOverlay(OVERLAY)
  // 面板可能因點選地點而收起，未存的表單要接著填，不直接蓋掉。
  if (screen.value === 'form' && form.value && (next === 'list' || !form.value.confirmLeave())) return
  peek.value = null
  notice.value = ''
  if (next === 'detail') showDetail(item, 'map')
  else if (['attach', 'spot'].includes(next)) screen.value = next
  else {
    screen.value = 'list'
    tab.value = 'upcoming'
  }
  void store.load()
}
function close() {
  if (screen.value === 'form' && form.value && !form.value.confirmLeave()) return
  screen.value = 'list'
  host?.closeOverlay(OVERLAY)
}
function toggle() {
  if (isOpen.value) close()
  else open()
}
async function showDetail(item, from = 'list') {
  origin.value = from
  missing.value = false
  store.showDetail(item)
  seen.mark(store.state.viewer, item)
  screen.value = 'detail'
  peek.value = item.status === 'active' ? null : item
  void focusOn(item)
  try { await store.refreshDetail(item.id, true) } catch { missing.value = true }
}
// 讓聚會地點落在面板上方看得到的位置。
async function focusOn(item) {
  const position = positionOf(item.place)
  if (!position || !host.state.mapReady) return
  await nextTick()
  host.focus(position, sheet.value?.offsetHeight || 0)
}
function locate(item) {
  host.closeOverlay(OVERLAY)
  screen.value = 'list'
  peek.value = item.status === 'active' ? null : item
  host.focus(positionOf(item.place), 0)
}
function openFavorite(id) {
  screen.value = 'list'
  host.closeOverlay(OVERLAY)
  host.openPlace(id)
}
function picked(place) {
  picking.value = null
  form.value.setPlace(place)
}
// 行事曆連結、推播與站內通知共用。先取得最新內容，再決定開啟詳情或說明原因。
async function openById(id, from = 'map') {
  if (screen.value === 'form' && form.value && !form.value.confirmLeave()) {
    host.openOverlay(OVERLAY)
    return
  }
  try {
    const item = await store.refreshDetail(id)
    if (!item) throw new Error()
    open('detail', item)
    origin.value = from
  } catch (error) {
    if (error.code === 'STALE_SESSION' || store.state.status !== 'ready') return
    if (!isOpen.value) open('list')
    announce(error.code === 'MEETUP_NOT_FOUND' ? '無法開啟這場聚會' : '暫時無法開啟這場聚會，請稍後再試')
  }
}
// 網址帶有聚會編號時，等登入完成才開啟並移除參數。
const linkedId = ref(0)
function openLinked() {
  if (!linkedId.value || !signedIn.value) return
  if (store.state.status === 'ready') {
    const id = linkedId.value
    linkedId.value = 0
    const { meetup: _meetup, ...query } = route.query
    void router.replace({ path: route.path, query, hash: route.hash })
    void openById(id)
  } else if (['reselect', 'error'].includes(store.state.status) && !isOpen.value) host.openOverlay(OVERLAY)
}
function startForm(item = null, place = null) {
  plannedPlace.value = place
  notice.value = ''
  editing.value = item
  screen.value = 'form'
}
function leaveForm() {
  if (editing.value) {
    store.showDetail(editing.value)
    screen.value = 'detail'
  } else screen.value = 'list'
}
function saved(item, message) {
  origin.value = 'list'
  tab.value = 'upcoming'
  store.showDetail(item)
  screen.value = 'detail'
  void focusOn(item)
  announce(message)
}
function closed(item, message) {
  store.showDetail(item)
  screen.value = 'detail'
  announce(message)
}
function backFromDetail() {
  if (origin.value === 'map') close()
  else if (origin.value === 'notices') screen.value = 'notices'
  else if (origin.value === 'spot' && spotItems.value.length) screen.value = 'spot'
  else screen.value = 'list'
}
function announce(message) {
  notice.value = message
  window.clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => { notice.value = '' }, 4000)
}

// 會員或登入紀錄改變時，先清掉前一位的畫面再重新讀取。
watch([() => members?.state.memberId, () => host?.state.sessionVersion, signedIn], (_current, previous) => {
  store.reset()
  // 開啟頁面時保留上次徽章，只有換人或重新登入才清除。
  if (previous?.length) notices?.reset()
  screen.value = 'list'
  editing.value = null
  peek.value = null
  picking.value = null
  refresh()
}, { immediate: true })
watch(() => store.state.loadedAt, () => {
  if (store.state.status === 'ready') void notices?.activate(store.state.viewer)
})
watch(() => route.query.meetup, value => {
  const id = Number(value)
  if (Number.isSafeInteger(id) && id > 0) linkedId.value = id
}, { immediate: true })
watch([linkedId, () => store.state.status, signedIn], openLinked, { immediate: true })
watch(() => route.path, refresh)
watch([groups, peek], ([list, past]) => {
  const points = list.map(({ id, position, items }) => ({
    id, position, title: `聚會：${placeLabel(items[0].place)}`, key: Object.values(markerLabel(items)).join(), content: () => markerContent(items)
  }))
  // 歷史地點只在查看期間顯示，不成為常駐標記。
  if (past && positionOf(past.place)) {
    points.push({ id: 'past', position: positionOf(past.place), title: `歷史聚會：${placeLabel(past.place)}`, key: String(past.id), content: () => markerContent([past], true) })
  }
  host?.setMarkers(OVERLAY, points, selectMarker)
}, { immediate: true })
function selectMarker(id) {
  if (host.state.picking) return
  if (id === 'past') {
    if (peek.value) open('detail', peek.value)
    return
  }
  const group = groups.value.find(entry => entry.id === id)
  if (!group) return
  spotId.value = id
  if (group.items.length === 1) open('detail', group.items[0])
  else open('spot')
}
watch(() => store.state.plan, plan => {
  if (!plan) return
  plannedPlace.value = placeFrom(plan)
  store.planAt(null)
  open('attach')
})
// 選點期間面板被其他操作收起時，一併結束選點並保留表單。
watch(isOpen, visible => {
  if (!visible) picking.value = null
})
watch(showCard, visible => host?.setBottomInset(visible ? CARD_HEIGHT : 0), { immediate: true })
// 聚會跨過歸檔時間時重新讀取，由伺服器決定是否轉入歷史。
watch(() => upcoming.value.length, (count, previous) => {
  if (count < previous && count < store.state.items.length) {
    store.expireHistory()
    refresh()
  }
})
watch([isOpen, screen], ([visible]) => { if (visible) sheet.value?.focus({ preventScroll: true }) }, { flush: 'post' })

onMounted(() => {
  notices?.setOpener('meetup', id => {
    if (signedIn.value && store.state.status === 'ready') void openById(id, screen.value === 'notices' ? 'notices' : 'map')
    else linkedId.value = id
  })
  timer = window.setInterval(refresh, REFRESH_MS)
  document.addEventListener('visibilitychange', refresh)
  window.addEventListener('online', refresh)
})
onUnmounted(() => {
  host?.setMarkers(OVERLAY, [])
  notices?.setOpener('meetup', null)
  window.clearInterval(timer)
  window.clearTimeout(noticeTimer)
  document.removeEventListener('visibilitychange', refresh)
  window.removeEventListener('online', refresh)
})
</script>

<template lang="pug">
.meetup-overlay(v-if="signedIn && host")
  template(v-if="!isOpen && !host.state.placeOpen")
    button.meetup-fab(type="button" :aria-label="`開啟聚會${upcoming.length ? '，' + upcoming.length + ' 場即將到來' : ''}`" @click="toggle")
      svg(viewBox="0 0 24 24" aria-hidden="true")
        rect(x="3.5" y="5" width="17" height="15.5" rx="3")
        path(d="M8 3v4M16 3v4M3.5 10h17")
        path(d="M12 18s-3-1.8-3-3.6a1.5 1.5 0 0 1 3-.4 1.5 1.5 0 0 1 3 .4c0 1.8-3 3.6-3 3.6Z")
      span 聚會
      span.meetup-badge(v-if="upcoming.length" aria-hidden="true") {{ upcoming.length > 99 ? '99+' : upcoming.length }}
    button.meetup-next(v-if="showCard && !host.state.panelOpen" type="button" @click="open('detail', nearest)")
      span.meetup-next-text
        strong {{ nearest.purpose || '即將到來的聚會' }}
        span {{ formatRange(nearest.start_at, null, nearest.timezone, now) }} · {{ placeLabel(nearest.place) }}
      span.meetup-countdown {{ countdown(nearest, now) }}
      span(aria-hidden="true") ›

  PlacePicker(v-if="isOpen && picking" :host="host" :initial="picking.place" @choose="picked" @cancel="picking = null")
  .meetup-backdrop(v-if="isOpen && !picking" @click="close")
  section.meetup-sheet(v-if="isOpen || screen === 'form'" v-show="isOpen && !picking" :class="{ 'with-map': screen === 'detail' && positionOf(store.state.detail?.place) }" ref="sheet" role="dialog" aria-label="聚會" tabindex="-1" @keydown.esc.stop="close")
    p.meetup-notice(v-if="notice" role="status") {{ notice }}
    .meetup-state(v-if="store.state.status === 'reselect'")
      button.meetup-close(type="button" aria-label="關閉聚會" @click="close") ×
      h2 需要重新選擇會員
      p {{ store.state.error }}
      button.meetup-primary(type="button" @click="host.reselectMember()") 重新登入 {{ memberFor(null, members.state.memberId)?.label }}
    MeetupForm(
      v-else-if="screen === 'form'"
      ref="form"
      :key="editing?.id || 'new'"
      :store="store" :item="editing" :place="plannedPlace" :places="favorites" :load-places="host.loadPlaces" :map-ready="host.state.mapReady" :now="now"
      @leave="leaveForm" @saved="saved" @closed="closed" @pick="picking = { place: $event }"
    )
    MeetupDetail(
      v-else-if="screen === 'detail' && store.state.detail"
      :store="store" :item="store.state.detail" :now="now" :missing="missing" :member-name="memberName"
      :map-ready="host.state.mapReady" :favorite="detailFavorite" :cover="detailCover"
      @back="backFromDetail" @close="close" @edit="startForm" @announce="announce" @locate="locate" @favorite="openFavorite"
    )
    AttachPlace(
      v-else-if="screen === 'attach' && plannedPlace"
      :store="store" :place="plannedPlace" :upcoming="upcoming" :now="now"
      @create="startForm(null, plannedPlace)" @edit="startForm($event, plannedPlace)" @saved="saved" @close="close"
    )
    template(v-else-if="screen === 'spot' && spotItems.length")
      header.meetup-head
        h2 {{ placeLabel(spotItems[0].place) }}
        button.meetup-close(type="button" aria-label="關閉聚會" @click="close") ×
      .meetup-body
        MeetupCard(v-for="item in spotItems" :key="item.id" :item="item" :now="now" @open="showDetail($event, 'spot')" @edit="startForm")
    template(v-else-if="screen === 'notices' && notices")
      header.meetup-head
        button.meetup-back(type="button" aria-label="返回聚會清單" @click="screen = 'list'") ‹
        h2 通知
        button.meetup-close(type="button" aria-label="關閉聚會" @click="close") ×
      .meetup-body
        UiSlot(name="eat-go-map-notification-list")
    MeetupList(
      v-else
      v-model:tab="tab"
      :store="store" :upcoming="upcoming" :now="now" :notices="notices"
      @notices="screen = 'notices'" @create="startForm()" @edit="startForm" @open="showDetail" @close="close"
    )
</template>

<style lang="sass">
.meetup-overlay
  --meetup-purple: #b765b4
  --meetup-purple-dark: #8b3f88
  --meetup-pink: #fbeaf6
  --meetup-line: #e6e0d6
  --meetup-sand: #fbf1dc
  --meetup-danger: #c23b2c
  color: var(--egm-ink)

.meetup-fab
  position: absolute
  // 高於地圖狀態提示，地圖載入失敗時仍可開啟聚會。
  z-index: 11
  right: 15px
  bottom: calc(var(--egm-nav-clearance) + var(--egm-map-inset, 0px) + 68px)
  min-height: 46px
  display: flex
  align-items: center
  gap: 6px
  padding: 0 15px 0 12px
  border: 0
  border-radius: 999px
  background: var(--meetup-purple)
  color: white
  font-size: var(--egm-text-13)
  font-weight: 800
  box-shadow: 0 6px 16px rgba(29, 48, 48, .24)
  cursor: pointer

.meetup-fab svg
  width: 24px
  height: 24px
  fill: none
  stroke: currentColor
  stroke-width: 1.8
  stroke-linecap: round
  stroke-linejoin: round

.meetup-badge
  position: absolute
  top: -7px
  right: -5px
  min-width: 24px
  padding: 0 5px
  border: 2px solid #fffdf9
  border-radius: 99px
  background: #d95332
  font-size: 12px
  line-height: 20px
  text-align: center

.meetup-next
  position: absolute
  z-index: 8
  left: 12px
  right: 12px
  bottom: var(--egm-nav-clearance)
  height: 66px
  display: flex
  align-items: center
  gap: 8px
  padding: 8px 12px
  border: 1px solid #edcfe8
  border-radius: 16px
  background: rgba(255, 245, 252, .97)
  color: var(--egm-ink)
  text-align: left
  box-shadow: 0 6px 18px rgba(29, 48, 48, .16)
  cursor: pointer

.meetup-next-text
  flex: 1
  min-width: 0
  display: grid
  gap: 2px

.meetup-next-text strong, .meetup-next-text span
  overflow: hidden
  text-overflow: ellipsis
  white-space: nowrap

.meetup-next-text strong
  font-size: var(--egm-text-13)

.meetup-next-text span
  color: var(--egm-muted)
  font-size: var(--egm-text-11)

.meetup-countdown
  flex: none
  padding: 3px 9px
  border-radius: 99px
  background: #fde3dc
  color: #b23c25
  font-size: var(--egm-text-11)
  font-weight: 800
  white-space: nowrap

.meetup-backdrop
  position: absolute
  z-index: 13
  inset: 0
  background: rgba(19, 39, 39, .32)

.meetup-sheet
  position: absolute
  z-index: 14
  left: 0
  right: 0
  bottom: 0
  max-height: calc(100% - 12px)
  display: flex
  flex-direction: column
  overflow: hidden
  border-radius: 24px 24px 0 0
  background: #fffdf9
  box-shadow: 0 -10px 34px rgba(29, 48, 48, .2)
  outline: none

.meetup-sheet.with-map
  max-height: min(calc(100% - 12px), max(calc(100% - 170px), 430px))

.meetup-pin
  display: grid
  justify-items: center
  cursor: pointer

.meetup-pin-label
  max-width: 150px
  display: grid
  margin-bottom: 3px
  padding: 4px 10px
  border: 1px solid #edcfe8
  border-radius: 10px
  background: rgba(255, 240, 251, .97)
  color: #132727
  font-size: 12px
  line-height: 1.35
  text-align: center
  box-shadow: 0 2px 8px rgba(29, 48, 48, .16)

.meetup-pin-label span
  overflow: hidden
  text-overflow: ellipsis
  white-space: nowrap

.meetup-pin-body
  fill: #b765b4
  stroke: white
  stroke-width: 2

.meetup-pin.past .meetup-pin-body
  fill: #8a8f8c

.meetup-pin-line
  fill: none
  stroke: white
  stroke-width: 1.8
  stroke-linecap: round
  stroke-linejoin: round

.meetup-pin-heart
  fill: white

.meetup-notice
  flex: none
  align-self: center
  margin: 12px 16px 0
  padding: 8px 14px
  border-radius: 99px
  background: var(--egm-green-900)
  color: white
  font-size: var(--egm-text-12)
  font-weight: 700

// 清單、詳情與表單共用：固定標題列、可捲動內容，底部保留導覽列空間。
.meetup-head
  flex: none
  display: flex
  align-items: center
  gap: 10px
  padding: 16px 16px 10px

.meetup-head h2
  flex: 1
  min-width: 0
  margin: 0
  font-size: var(--egm-text-18)
  font-weight: 900
  overflow-wrap: anywhere

.meetup-body
  flex: 1 1 auto
  min-height: 0
  overflow-y: auto
  overscroll-behavior: contain
  padding: 4px 16px calc(var(--egm-nav-clearance) + 14px)

.meetup-close, .meetup-back
  flex: none
  width: 40px
  height: 40px
  display: grid
  place-items: center
  padding: 0
  border: 0
  border-radius: 50%
  background: #f1eee7
  color: var(--egm-ink)
  font-size: var(--egm-text-20)
  line-height: 1
  cursor: pointer

.meetup-primary, .meetup-secondary, .meetup-danger
  min-height: 46px
  padding: 8px 16px
  border-radius: 14px
  font-size: var(--egm-text-13)
  font-weight: 800
  cursor: pointer

.meetup-primary
  border: 0
  background: var(--egm-coral)
  color: white

.meetup-secondary
  border: 1px solid #cfd6d1
  background: white
  color: var(--egm-green-900)

.meetup-danger
  border: 1px solid #efb9b1
  background: #fff1ee
  color: var(--meetup-danger)

.meetup-danger.solid
  border-color: var(--meetup-danger)
  background: var(--meetup-danger)
  color: white

.meetup-overlay button:disabled
  opacity: .55
  cursor: default

.meetup-overlay :is(button, input, textarea, select):focus-visible
  outline: 2px solid var(--egm-green-900)
  outline-offset: 2px

.meetup-error
  margin: 0 0 12px
  padding: 10px 12px
  border-radius: 12px
  background: #fdeae5
  color: #9d2f1e
  font-size: var(--egm-text-12)
  font-weight: 700
  line-height: 1.5

.meetup-state
  position: relative
  display: grid
  gap: 12px
  padding: 26px 20px calc(var(--egm-nav-clearance) + 20px)
  text-align: center

.meetup-state h2
  margin: 0
  padding: 0 44px
  font-size: var(--egm-text-18)

.meetup-state p
  margin: 0
  color: var(--egm-muted)
  font-size: var(--egm-text-13)
  line-height: 1.6

.meetup-state .meetup-close
  position: absolute
  top: 14px
  right: 14px
</style>
