<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import world from '@/world.js'
import BottomNav from '../../../layout/BottomNav.vue'
import manRatingIcon from '../assets/man-icon.svg'
import womanRatingIcon from '../assets/woman-icon.svg'
import foodMarker from '../assets/markers/food.svg'
import foodDoneMarker from '../assets/markers/food-done.svg'
import spotMarker from '../assets/markers/spot.svg'
import spotDoneMarker from '../assets/markers/spot-done.svg'
import { buildRegionRanking, formatDistance, rankingDistricts, ratingIconUnits, ratingLeadersByPlace } from '../regionRanking.js'
import { buildVoteRanking, myVotesFor, votesUsedBy } from '../voteRanking.js'

// 收藏與登入資料由 map-home 經 Container 註冊；本模組不假設其存在，缺席時顯示無法使用。
const FAVORITE_STORE = 'eatGoMapFavoriteStore'
const MEMBER_STORE = 'eatGoMapMemberStore'
const EXTRAS_STORE = 'eatGoMapPlaceExtrasStore'
const favoriteStore = world.hasStore(FAVORITE_STORE) ? world.store(FAVORITE_STORE) : null
const memberStore = world.hasStore(MEMBER_STORE) ? world.store(MEMBER_STORE) : null
const extrasStore = world.hasStore(EXTRAS_STORE) ? world.store(EXTRAS_STORE) : null

const router = useRouter()
const CATEGORY_LABELS = { all: '全部', food: '美食', attraction: '景點' }
const SORT_LABELS = { rating: '依評分由高到低', distance: '依距離由近到遠' }
const category = ref('all')
const district = ref('all')
const sort = ref('rating')
const center = ref(null)
const leaders = ref(new Map())
const activeTab = ref('rating')

const isLoggedIn = computed(() => Boolean(memberStore?.state.memberId))
const listState = computed(() => favoriteStore?.state.allSyncState || 'unavailable')

function isSpotCategory(value) {
  return value === 'attraction' || value === 'travel' || value === 'poi'
}

// 完整收藏未回應前，先用本機上次成功同步的快照；後端回應後改用正式清單。
const places = computed(() => {
  if (!favoriteStore) return []
  const state = favoriteStore.state
  const source = state.allSyncState === 'ready' ? state.allItems : state.cachedItems
  return source.map(item => {
    const details = item.google_details || {}
    return {
      ...item,
      displayName: item.custom_name || details.name || '已收藏地點',
      displayAddress: item.custom_address || details.address || ''
    }
  })
})
// 主題篩選：只列出實際有店使用的主題；主題資料來自 Worker（經 Container 的 eatGoMapPlaceExtrasStore）
const themeFilter = ref('all')
const usedThemes = computed(() => {
  if (!extrasStore) return []
  const used = new Set(Object.values(extrasStore.state.items).flatMap(item => item.themes || []))
  return extrasStore.state.themes.filter(theme => used.has(theme.id))
})
watch(usedThemes, themes => {
  if (themeFilter.value !== 'all' && !themes.some(theme => theme.id === themeFilter.value)) themeFilter.value = 'all'
})
const categoryPlaces = computed(() => places.value
  .filter(place => category.value === 'all' ||
    (category.value === 'attraction' ? isSpotCategory(place.category) : !isSpotCategory(place.category)))
  .filter(place => themeFilter.value === 'all' ||
    (extrasStore?.state.items[String(place.id)]?.themes || []).includes(themeFilter.value)))
const districtOptions = computed(() => rankingDistricts(categoryPlaces.value))
const rows = computed(() => buildRegionRanking(categoryPlaces.value, { center: center.value, sort: sort.value, district: district.value }))
const showingSnapshot = computed(() => listState.value !== 'ready' && places.value.length > 0)

watch(districtOptions, options => {
  if (district.value !== 'all' && !options.includes(district.value)) district.value = 'all'
})

function markerFor(place) {
  const done = Number(place.check_ins_count) > 0
  if (isSpotCategory(place.category)) return done ? spotDoneMarker : spotMarker
  return done ? foodDoneMarker : foodMarker
}

function ratingIconForAvatarCode(avatarCode) {
  return avatarCode === 'julie' ? womanRatingIcon : manRatingIcon
}

function leadersFor(place) {
  return leaders.value.get(String(place.id)) || []
}

// 評分以頭像顆數呈現，最小單位半顆；同分時兩人輪流，先評分者為第一顆。
function ratingIcons(row) {
  const placeLeaders = leadersFor(row.item)
  const units = ratingIconUnits(row.rating)
  const whole = Math.floor(units)
  return Array.from({ length: Math.ceil(units) }, (_, index) => ({
    icon: ratingIconForAvatarCode(placeLeaders[index % placeLeaders.length].avatar_code),
    half: index >= whole
  }))
}

// 票選榜：記名、即時、長期存在；加入排行限打過卡的店，票數上限由後端設定表決定。
const myUserId = computed(() => Number(memberStore?.state.partnerUser?.id) || null)
const extrasItems = computed(() => extrasStore?.state.items || {})
const voting = computed(() => extrasStore?.state.voting || { votes_per_user: 20, max_votes_per_place: 5 })
const voteRows = computed(() => buildVoteRanking(categoryPlaces.value, extrasItems.value))
const votesUsed = computed(() => votesUsedBy(extrasItems.value, myUserId.value))
const votesLeft = computed(() => Math.max(0, voting.value.votes_per_user - votesUsed.value))
const isPickingPlaces = ref(false)
const voteBusyId = ref(null)
const voteMessage = ref('')
const rankCandidates = computed(() => categoryPlaces.value
  .filter(place => Number(place.check_ins_count) > 0 && !extrasItems.value[String(place.id)]?.ranking?.ranked)
  .sort((a, b) => a.displayName.localeCompare(b.displayName, 'zh-Hant')))

function userName(userId) {
  return extrasStore?.state.users[String(userId)]?.display_name ||
    (userId === myUserId.value ? memberStore?.state.partnerUser?.display_name : '') || '成員'
}
function votersText(row) {
  return row.votes.map(entry => `${userName(entry.user_id)} ${entry.votes}`).join('・')
}
function myVotes(place) {
  return myVotesFor(extrasItems.value[String(place.id)], myUserId.value)
}
async function runVoteAction(placeId, action) {
  if (voteBusyId.value) return
  voteBusyId.value = placeId
  voteMessage.value = ''
  try {
    await action()
  } catch (error) {
    voteMessage.value = error?.message || '操作失敗，請稍後再試。'
  } finally {
    voteBusyId.value = null
  }
}
function changeMyVotes(place, delta) {
  const next = myVotes(place) + delta
  if (next < 0 || next > voting.value.max_votes_per_place) return
  void runVoteAction(place.id, () => extrasStore.setVotes(place.id, next))
}
function addToRanking(place) {
  void runVoteAction(place.id, async () => {
    await extrasStore.setRanked(place.id, true)
    isPickingPlaces.value = false
  })
}
function removeFromRanking(place) {
  void runVoteAction(place.id, () => extrasStore.setRanked(place.id, false))
}
function selectTab(tab) {
  activeTab.value = tab
  if (tab === 'vote' && extrasStore) void extrasStore.hydrate()
}

// 點選店家回到地圖並開啟該店卡片；地圖頁以 place 參數接收。
function openOnMap(place) {
  router.push({ path: '/', query: { place: String(place.id) } })
}

function locate() {
  if (!navigator.geolocation || !window.isSecureContext) return
  navigator.geolocation.getCurrentPosition(position => {
    center.value = { lat: position.coords.latitude, lng: position.coords.longitude }
  }, () => {}, { enableHighAccuracy: false, maximumAge: 5 * 60 * 1000, timeout: 10000 })
}

async function loadRanking() {
  if (!favoriteStore || !isLoggedIn.value) return
  if (extrasStore) void extrasStore.hydrate()
  if (!favoriteStore.state.cachedItems.length) await favoriteStore.loadCached().catch(() => {})
  if (favoriteStore.state.allSyncState !== 'ready') await favoriteStore.hydrateAll()
  try {
    leaders.value = ratingLeadersByPlace(await favoriteStore.listAllCheckIns())
  } catch {
    // 打卡讀取失敗時退回星號顯示，不影響榜單
  }
}

onMounted(() => {
  locate()
  void loadRanking()
})
</script>

<template lang="pug">
main.ranking-page
  header.ranking-page-header
    span.ranking-brand(aria-label="EatGoMap")
      img(src="/eatgomap-icon.svg" alt="" aria-hidden="true")
      strong EatGoMap
    h1 排行榜
  .ranking-content
    .ranking-tabs(role="tablist" aria-label="排行類型")
      button(type="button" role="tab" :class="{ active: activeTab === 'rating' }" :aria-selected="activeTab === 'rating'" @click="selectTab('rating')") 評分榜
      button(type="button" role="tab" :class="{ active: activeTab === 'vote' }" :aria-selected="activeTab === 'vote'" @click="selectTab('vote')") 票選榜
    template(v-if="!favoriteStore")
      p.ranking-notice 收藏功能目前無法使用，暫時無法顯示排行。
    template(v-else-if="!isLoggedIn")
      p.ranking-notice 請先到地圖頁選擇使用者登入，才能查看共同收藏的排行。
      button.ranking-go-map(type="button" @click="router.push('/')") 前往地圖
    template(v-else)
      .ranking-filters
        .ranking-chips(role="group" aria-label="篩選分類")
          button(
            v-for="(label, key) in CATEGORY_LABELS"
            :key="key"
            type="button"
            :class="{ active: category === key }"
            :aria-pressed="category === key"
            @click="category = key"
          ) {{ label }}
        label.ranking-sort(v-if="activeTab === 'rating'")
          span.ranking-sort-face(aria-hidden="true") {{ SORT_LABELS[sort] }} ↓
          select(v-model="sort" aria-label="排序方式")
            option(v-for="(label, key) in SORT_LABELS" :key="key" :value="key" :disabled="key === 'distance' && !center") {{ label }}
      .ranking-chips.ranking-themes(v-if="usedThemes.length" role="group" aria-label="篩選主題")
        button(
          type="button"
          :class="{ active: themeFilter === 'all' }"
          :aria-pressed="themeFilter === 'all'"
          @click="themeFilter = 'all'"
        ) 全部主題
        button(
          v-for="theme in usedThemes"
          :key="theme.id"
          type="button"
          :class="{ active: themeFilter === theme.id }"
          :aria-pressed="themeFilter === theme.id"
          @click="themeFilter = theme.id"
        ) # {{ theme.name }}
      .ranking-chips.ranking-districts(v-if="activeTab === 'rating' && districtOptions.length > 1" role="group" aria-label="篩選行政區")
        button(
          v-for="option in ['all', ...districtOptions]"
          :key="option"
          type="button"
          :class="{ active: district === option }"
          :aria-pressed="district === option"
          @click="district = option"
        ) {{ option === 'all' ? '全部地區' : option }}
      template(v-if="activeTab === 'vote'")
        template(v-if="!extrasStore")
          p.ranking-notice 票選功能目前無法使用。
        template(v-else)
          .vote-budget
            span 剩餘 #[strong {{ votesLeft }}] / {{ voting.votes_per_user }} 票
            span 單間最多 {{ voting.max_votes_per_place }} 票
          button.vote-import(type="button" :aria-expanded="isPickingPlaces" @click="isPickingPlaces = !isPickingPlaces")
            | {{ isPickingPlaces ? '收起店家清單' : '＋ 從已打卡店家加入' }}
          ul.vote-candidates(v-if="isPickingPlaces")
            li(v-for="place in rankCandidates" :key="place.id")
              button(type="button" :disabled="voteBusyId === place.id" @click="addToRanking(place)")
                img(:src="markerFor(place)" alt="" aria-hidden="true")
                span {{ place.displayName }}
                span.vote-candidate-add 加入
            li.vote-candidates-empty(v-if="!rankCandidates.length") 已打卡的店都在排行裡了。
          p.vote-message(v-if="voteMessage" role="alert") {{ voteMessage }}
          p.ranking-summary {{ voteRows.length }} 間店在排行 · 記名投票，即時反映兩人的選擇
          ol.vote-list(v-if="voteRows.length")
            li(v-for="row in voteRows" :key="row.item.id")
              .vote-row
                span.ranking-rank {{ row.rank }}
                button.vote-place(type="button" @click="openOnMap(row.item)")
                  img.ranking-marker(:src="markerFor(row.item)" alt="" aria-hidden="true")
                  span.ranking-text
                    strong {{ row.item.displayName }}
                    span.ranking-meta
                      span.vote-total {{ row.total }} 票
                      span(v-if="row.votes.length") {{ votersText(row) }}
                .vote-stepper(:aria-label="`我投給 ${row.item.displayName} 的票數`")
                  button(type="button" aria-label="減少一票" :disabled="voteBusyId === row.item.id || myVotes(row.item) === 0" @click="changeMyVotes(row.item, -1)") −
                  span {{ myVotes(row.item) }}
                  button(type="button" aria-label="增加一票" :disabled="voteBusyId === row.item.id || myVotes(row.item) >= voting.max_votes_per_place || votesLeft === 0" @click="changeMyVotes(row.item, 1)") ＋
                button.vote-remove(v-if="row.total === 0" type="button" :aria-label="`將 ${row.item.displayName} 移出排行`" :disabled="voteBusyId === row.item.id" @click="removeFromRanking(row.item)") ×
          p.ranking-notice(v-else-if="extrasStore.state.syncState === 'loading'") 載入中…
          p.ranking-notice(v-else) 還沒有店在排行。按「從已打卡店家加入」開始。
      template(v-else)
        p.ranking-summary
          | {{ rows.length }} 間收藏
          span(v-if="showingSnapshot")  · 先顯示這台裝置上次的資料
          span(v-else-if="listState === 'loading'")  · 載入中…
          span(v-else-if="listState === 'error'")  · 後端暫時無法連線
        ol.ranking-list(v-if="rows.length")
          li(v-for="(row, index) in rows" :key="row.item.id")
            button.ranking-row(type="button" @click="openOnMap(row.item)")
              span.ranking-rank {{ index + 1 }}
              img.ranking-marker(:src="markerFor(row.item)" alt="" aria-hidden="true")
              span.ranking-text
                strong {{ row.item.displayName }}
                span.ranking-meta
                  span.ranking-score(v-if="row.rating !== null")
                    span.ranking-leaders(
                      v-if="leadersFor(row.item).length"
                      :aria-label="`給分最高：${leadersFor(row.item).map(user => user.display_name).join('、')}`"
                    )
                      span.rating-character(
                        v-for="(ratingIcon, iconIndex) in ratingIcons(row)"
                        :key="iconIndex"
                        :class="{ half: ratingIcon.half }"
                        aria-hidden="true"
                      )
                        img.rating-character-empty(:src="ratingIcon.icon" alt="")
                        span.rating-character-fill
                          img(:src="ratingIcon.icon" alt="")
                    span.ranking-star(v-else aria-hidden="true") ★
                    | {{ row.rating.toFixed(1) }}
                  span.ranking-score.empty(v-else) 尚無評分
                  span(v-if="row.meters !== null") {{ formatDistance(row.meters) }}
              span.ranking-chevron(aria-hidden="true") ›
        p.ranking-notice(v-else-if="listState !== 'loading'") 目前沒有符合的收藏。
  BottomNav
//- 桌機版右側說明，與地圖、日誌頁相同的雙欄版面；窄螢幕隱藏
aside.ranking-prototype-note
  span.ranking-prototype-tag VISUAL PROTOTYPE
  h2 吃過的店，排出我們的榜單。
  p 評分榜依兩人打卡的平均評分排序；票選榜將提供記名投票，即時反映兩人的選擇。
  .ranking-note-list
    span
      b 01
      | 依評分或距離排序收藏
    span
      b 02
      | 用分類與行政區篩選
    span
      b 03
      | 點選店家回到地圖查看
</template>

<style lang="sass">
.eat-go-map-shell:has(.ranking-page)
  display: grid
  grid-template-columns: minmax(360px, 500px) minmax(280px, 420px)
  align-items: center
  justify-content: center
  gap: clamp(44px, 7vw, 112px)
  padding: clamp(24px, 4vw, 64px)
  overflow: hidden
  background: radial-gradient(circle at 15% 12%, rgba(236, 107, 79, .13), transparent 30%), radial-gradient(circle at 88% 88%, rgba(91, 131, 131, .17), transparent 31%), #f4efe7

.ranking-page
  position: relative
  width: min(100%, 460px)
  height: min(900px, calc(100dvh - 48px))
  min-height: 680px
  overflow: hidden
  border: 10px solid #162121
  border-radius: 42px
  background: #fffdf9
  color: #132727
  box-shadow: 0 36px 80px rgba(34, 49, 49, .24), inset 0 0 0 2px rgba(255,255,255,.18)

.ranking-page-header
  display: flex
  align-items: center
  gap: 12px
  min-height: 56px
  padding: 12px 16px
  border-bottom: 1px solid #dededb
  background: #fbfaf8

.ranking-page-header h1
  margin: 0
  color: #1c3e3e
  font-size: var(--egm-text-18)
  font-weight: 900

.ranking-brand
  display: flex
  align-items: center
  gap: 5px
  padding: 4px 9px 4px 4px
  border-radius: 14px
  background: #376768
  color: #fffdf9
  box-shadow: 0 3px 9px rgba(38, 74, 74, .18)

.ranking-brand img
  width: 34px
  height: 34px
  display: block
  border-radius: 9px
  object-fit: contain

.ranking-brand strong
  font-size: var(--egm-text-11)

.ranking-content
  height: calc(100% - 56px)
  overflow-y: auto
  padding: 14px 14px 110px
  display: grid
  grid-auto-rows: max-content
  align-content: start
  gap: 10px

.ranking-tabs
  display: grid
  grid-template-columns: 1fr 1fr
  padding: 4px
  border-radius: 999px
  background: #e3eeea

.ranking-tabs button
  padding: 8px 0
  border: 0
  border-radius: 999px
  background: none
  color: #376768
  font-size: var(--egm-text-14)
  font-weight: 800

.ranking-tabs button.active
  background: #1c3e3e
  color: white

.ranking-tabs button:disabled
  color: #93a8a4
  cursor: not-allowed

.ranking-filters
  display: flex
  align-items: center
  justify-content: space-between
  gap: 8px

.ranking-chips
  display: flex
  flex-wrap: wrap
  gap: 6px

.ranking-chips button
  padding: 5px 11px
  border: 0
  border-radius: 999px
  background: #f3e7dc
  color: #6f5a4b
  font-size: var(--egm-text-12)
  font-weight: 700
  cursor: pointer

.ranking-chips button.active
  background: #e58a69
  color: white

.ranking-themes button
  background: #e3eeea
  color: #376768

.ranking-themes button.active
  background: #376768
  color: white

.ranking-sort
  position: relative
  flex: none

.ranking-sort-face
  display: block
  padding: 4px 9px
  border: 1px solid #e4ddd3
  border-radius: 999px
  background: white
  color: #58635f
  font-size: var(--egm-text-11)
  font-weight: 700

// 原生選單透明覆蓋在膠囊上，手機點選開啟系統選擇器；16px 避免 iOS 自動放大
.ranking-sort select
  position: absolute
  inset: 0
  width: 100%
  opacity: 0
  font-size: var(--egm-text-16)
  cursor: pointer

.ranking-summary, .ranking-notice
  margin: 0
  color: #7b847f
  font-size: var(--egm-text-12)

.ranking-notice
  padding: 18px 4px
  font-size: var(--egm-text-13)
  line-height: 1.6

.ranking-go-map
  justify-self: start
  padding: 8px 16px
  border: 0
  border-radius: 999px
  background: #376768
  color: white
  font-weight: 800

.ranking-list
  margin: 0 -4px
  padding: 0
  list-style: none

// 單雙列以淡米色區隔，取代分隔線
.ranking-list li:nth-child(even) .ranking-row
  background: #f6f0e7

.ranking-row
  width: 100%
  display: grid
  grid-template-columns: 22px 38px minmax(0, 1fr) auto
  align-items: center
  gap: 8px
  padding: 9px 6px
  border: 0
  border-radius: 12px
  background: none
  text-align: left
  cursor: pointer

.ranking-rank
  color: #9aa39e
  font-size: var(--egm-text-13)
  font-weight: 900
  text-align: center

.ranking-list li:nth-child(-n+3) .ranking-rank
  color: #e58a69

.ranking-marker
  width: 38px
  height: 38px
  object-fit: contain

.ranking-text
  display: grid
  gap: 3px
  min-width: 0

.ranking-text strong
  overflow: hidden
  color: #2f3734
  font-size: var(--egm-text-14)
  font-weight: 800
  text-overflow: ellipsis
  white-space: nowrap

.ranking-meta
  display: flex
  flex-wrap: wrap
  align-items: center
  gap: 2px 8px
  color: #7b847f
  font-size: var(--egm-text-11)

.ranking-score
  color: #4c4237
  font-weight: 800

.ranking-score:not(.empty)
  display: inline-flex
  align-items: center
  gap: 4px

.ranking-score.empty
  color: #9aa39e
  font-weight: 600

.ranking-star
  color: #e6a23c

.ranking-leaders
  display: inline-flex
  gap: 2px

.ranking-leaders .rating-character
  position: relative
  width: 26px
  height: 26px
  flex: 0 0 26px

.ranking-leaders .rating-character img
  width: 26px
  height: 26px
  object-fit: contain

.ranking-leaders .rating-character-empty
  filter: grayscale(1)
  opacity: .3

.ranking-leaders .rating-character-fill
  position: absolute
  inset: 0
  overflow: hidden

.ranking-leaders .rating-character.half .rating-character-fill
  width: 50%

.ranking-leaders .rating-character-fill img
  max-width: none

.ranking-chevron
  color: #9aa39e
  font-size: var(--egm-text-22)
  line-height: 1

// 票選榜
.vote-budget
  display: flex
  align-items: center
  justify-content: space-between
  gap: 8px
  padding: 10px 14px
  border-radius: 14px
  background: #e3eeea
  color: #376768
  font-size: var(--egm-text-13)
  font-weight: 800

.vote-budget strong
  color: #e58a69
  font-size: var(--egm-text-18)

.vote-import
  padding: 10px
  border: 1.5px solid #e58a69
  border-radius: 12px
  background: #fff7f2
  color: #c4613f
  font-size: var(--egm-text-14)
  font-weight: 800
  cursor: pointer

.vote-candidates
  display: grid
  gap: 4px
  max-height: 240px
  margin: 0
  padding: 6px
  overflow-y: auto
  border-radius: 12px
  background: #f6f0e7
  list-style: none

.vote-candidates button
  width: 100%
  display: grid
  grid-template-columns: 30px minmax(0, 1fr) auto
  align-items: center
  gap: 8px
  padding: 6px
  border: 0
  border-radius: 10px
  background: white
  text-align: left
  cursor: pointer

.vote-candidates img
  width: 30px
  height: 30px
  object-fit: contain

.vote-candidates span
  overflow: hidden
  color: #2f3734
  font-size: var(--egm-text-13)
  font-weight: 700
  text-overflow: ellipsis
  white-space: nowrap

.vote-candidates .vote-candidate-add
  color: #e58a69
  font-size: var(--egm-text-12)

.vote-candidates-empty
  padding: 8px
  color: #7b847f
  font-size: var(--egm-text-12)

.vote-message
  margin: 0
  color: #c4513c
  font-size: var(--egm-text-12)

.vote-list
  margin: 0 -4px
  padding: 0
  list-style: none

.vote-list li:nth-child(even) .vote-row
  background: #f6f0e7

.vote-list li:nth-child(-n+3) .ranking-rank
  color: #e58a69

.vote-row
  display: grid
  grid-template-columns: 22px minmax(0, 1fr) auto auto
  align-items: center
  gap: 6px
  padding: 8px 6px
  border-radius: 12px

.vote-place
  display: grid
  grid-template-columns: 38px minmax(0, 1fr)
  align-items: center
  gap: 8px
  min-width: 0
  padding: 0
  border: 0
  background: none
  text-align: left
  cursor: pointer

.vote-total
  color: #c4613f
  font-weight: 800

.vote-stepper
  display: flex
  align-items: center
  gap: 4px

.vote-stepper span
  min-width: 18px
  color: #2f3734
  font-size: var(--egm-text-14)
  font-weight: 800
  text-align: center

.vote-stepper button
  width: 28px
  height: 28px
  padding: 0
  border: 0
  border-radius: 50%
  background: #e58a69
  color: white
  font-size: var(--egm-text-16)
  font-weight: 800
  line-height: 1
  cursor: pointer

.vote-stepper button:first-child
  background: #eee6dc
  color: #6f5a4b

.vote-stepper button:disabled
  opacity: .35
  cursor: default

.vote-remove
  width: 24px
  height: 24px
  padding: 0
  border: 0
  background: none
  color: #9aa39e
  font-size: var(--egm-text-18)
  cursor: pointer

.ranking-prototype-note
  max-width: 390px

.ranking-prototype-tag
  display: inline-flex
  padding: 7px 11px
  border: 1px solid rgba(55, 103, 104,.24)
  border-radius: 999px
  color: #376768
  font-size: var(--egm-text-10)
  font-weight: 900
  letter-spacing: .18em

.ranking-prototype-note h2
  max-width: 360px
  margin: 22px 0 16px
  font-size: var(--egm-text-display)
  line-height: 1.08
  letter-spacing: -.045em

.ranking-prototype-note p
  margin: 0
  color: #68726f
  font-size: var(--egm-text-15)
  line-height: 1.85

.ranking-note-list
  display: grid
  gap: 13px
  margin-top: 34px

.ranking-note-list span
  display: flex
  align-items: center
  gap: 14px
  color: #3e5252
  font-size: var(--egm-text-13)
  font-weight: 800

.ranking-note-list b
  width: 36px
  height: 36px
  display: grid
  place-items: center
  border-radius: 12px
  background: rgba(55, 103, 104,.1)
  color: #376768
  font-size: var(--egm-text-10)

@media (max-width: 920px)
  .eat-go-map-shell:has(.ranking-page)
    grid-template-columns: minmax(320px, 500px)
    padding: 20px

  .ranking-prototype-note
    display: none

@media (max-width: 560px)
  .eat-go-map-shell:has(.ranking-page)
    display: block
    padding: 0
    background: #fffdf9

  .ranking-page
    width: 100%
    height: 100dvh
    min-height: 0
    border: 0
    border-radius: 0
    box-shadow: none
</style>
