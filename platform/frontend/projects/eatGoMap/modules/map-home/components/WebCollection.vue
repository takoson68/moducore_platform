<script setup>
import { computed, onMounted, onUnmounted, ref, toRefs, watch } from 'vue'
import world from '@/world.js'
import { getPartnerToken } from '../api/partnerApi.js'
import MemberAvatar from '../../../components/MemberAvatar.vue'
import { eatGoMapMembers, memberFor } from '../../../components/members.js'
import PlaceFinder from './PlaceFinder.vue'
import foodIcon from '../assets/markers/food.svg'

const store = world.store('eatGoMapWebLinkStore')
const props = defineProps({
  // 篩選條件由地圖頁保管，前往地圖再回來時沿用。
  view: { type: Object, required: true },
  places: { type: Array, required: true },
  placesReady: Boolean,
  finder: { type: Object, required: true },
  finderReady: Boolean,
  category: { type: String, default: 'food' }
})
const emit = defineEmits(['reselect', 'show-place'])
const initialToken = getPartnerToken()
const changed = ref(false)
const writable = computed(() => !changed.value && store.state.status === 'ready')

function checkSession() {
  if (initialToken === getPartnerToken()) return
  changed.value = true
  closeEditor()
  findingId.value = null
  url.value = ''
  window.clearTimeout(timer)
}
const url = ref('')
const tagPickerOpen = ref(false)
const tagInput = ref('')
const { selectedCreator, dateOrder, selectedTag, selectedLevel } = toRefs(props.view)
const creatorCounts = computed(() => {
  const counts = new Map()
  for (const item of store.state.items) {
    const id = Number(item.created_by)
    counts.set(id, (counts.get(id) || 0) + 1)
  }
  return counts
})
const visibleItems = computed(() => selectedCreator.value === ''
  ? store.state.items
  : store.state.items.filter(item => Number(item.created_by) === selectedCreator.value))
const intentMenuId = ref(null)
const savingIntentId = ref(null)
const editing = ref(null)
const draft = ref(null)
const error = ref('')
const busy = ref(false)
const hiddenImages = ref(new Set())
const levels = [{ value: 4, label: '觀望' }, { value: 1, label: '想吃' }, { value: 2, label: '超想吃' }, { value: 3, label: '一定要吃' }]
const levelName = value => levels.find(level => level.value === value)?.label || '觀望'

const tagCounts = computed(() => {
  const counts = new Map()
  for (const item of store.state.items) for (const tag of item.tags || []) counts.set(tag, (counts.get(tag) || 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hant'))
})
const orderedItems = computed(() => {
  const priority = item => Number(Boolean(selectedTag.value && (item.tags || []).includes(selectedTag.value)))
    + Number(Boolean(selectedLevel.value && item.intent_level === Number(selectedLevel.value)))
  return visibleItems.value.map(item => ({ ...item, creator: memberFor({ id: item.created_by }) })).sort((a, b) => {
    const priorityDifference = priority(b) - priority(a)
    if (priorityDifference) return priorityDifference
    const difference = (a.created_at || '').localeCompare(b.created_at || '') || Number(a.id) - Number(b.id)
    return dateOrder.value === 'oldest' ? difference : -difference
  })
})
const suggested = computed(() => {
  if (!draft.value) return []
  const words = ((draft.value.previewTitle || draft.value.title) + ' ' + draft.value.url).toLocaleLowerCase()
  return tagCounts.value.map(([tag]) => tag).filter(tag => !draft.value.tags.includes(tag) && words.includes(tag.toLocaleLowerCase())).slice(0, 6)
})

// 先顯示清單，再逐筆補舊資料缺圖。離開分頁後不再發出下一筆。
let closed = false
let timer
let failures = 0
function resume() {
  window.clearTimeout(timer)
  if (!changed.value && !document.hidden && ['idle', 'error'].includes(store.state.status)) void refresh()
}
watch(() => store.state.status, status => {
  window.clearTimeout(timer)
  if (status === 'ready') failures = 0
  if (status === 'denied') { closeEditor(); url.value = '' }
  if (status === 'error' && !document.hidden) {
    timer = window.setTimeout(resume, [3000, 10000, 30000, 60000][Math.min(failures++, 3)])
  }
})
onUnmounted(() => {
  closed = true
  window.clearTimeout(timer)
  window.removeEventListener('storage', checkSession)
  window.removeEventListener('online', resume)
  document.removeEventListener('visibilitychange', resume)
})
onMounted(() => {
  window.addEventListener('storage', checkSession)
  window.addEventListener('online', resume)
  document.addEventListener('visibilitychange', resume)
  void store.loadCached()
  // 只依網路收集自己的 API 結果開放操作。
  void refresh()
})
async function refresh() {
  await store.load()
  if (writable.value) await fillPreviews()
}
async function fillPreviews() {
  for (const item of store.state.items) {
    if (closed || document.hidden || !writable.value) return
    if (!item.needs_preview || item.preview_image_url || editing.value === item.id) continue
    try { await store.refreshPreview(item.id, true) } catch { break }
  }
}

function normalizePaste(event) {
  const parts = event.target.value.trim().split(/\s+(?=https?:\/\/)/i)
  if (parts.length > 1 && new Set(parts).size === 1) event.target.value = url.value = parts[0]
}

async function saveUrl() {
  if (!writable.value || !url.value.trim() || busy.value) return
  busy.value = true
  error.value = ''
  try {
    await store.create({ url: url.value.trim(), title: '', note: '', intent_level: 4, tags: [] })
    url.value = ''
  } catch (cause) { error.value = cause.message }
  finally { busy.value = false }
}

const placesById = computed(() => new Map(props.places.map(place => [place.id, place])))
// 找不到的收藏視為已刪除，不顯示；清單尚未讀完時另外提示。
function linkedPlaces(item) {
  return (item.places || []).map(row => placesById.value.get(row.place_id)).filter(Boolean)
    .map(place => ({ id: place.id, name: place.displayName }))
}
const waitingPlaces = item => !props.placesReady && (item.places || []).some(row => !placesById.value.has(row.place_id))
const expandedId = ref(null)
const findingId = ref(null)
const finding = computed(() => store.state.items.find(item => item.id === findingId.value))
function findPlace(item) {
  intentMenuId.value = null
  closeEditor()
  findingId.value = item.id
}

function closeEditor() {
  draft.value = null
  editing.value = null
  tagInput.value = ''
  tagPickerOpen.value = false
}

function edit(item) {
  intentMenuId.value = null
  closeEditor()
  editing.value = item.id
  draft.value = { pending: false, previewMessage: '', id: item.id, url: item.url, title: item.manual_title ?? item.title, previewTitle: item.preview_title, initialImage: item.preview_image_url ?? '', note: item.note, preview_image_url: item.preview_image_url ?? '', intent_level: item.intent_level, tags: [...item.tags] }
  error.value = ''
}

async function selectIntent(item, value) {
  intentMenuId.value = null
  if (item.intent_level === value || savingIntentId.value) return
  savingIntentId.value = item.id
  error.value = ''
  try { await store.setIntent(item.id, value) }
  catch (cause) { error.value = cause.message }
  finally { savingIntentId.value = null }
}

async function refreshPreview() {
  const current = draft.value
  if (!current || current.pending || busy.value) return
  current.pending = true
  current.previewMessage = ''
  error.value = ''
  try {
    const previous = store.state.items.find(item => item.id === current.id)
    const found = await store.refreshPreview(draft.value.id)
    if (draft.value !== current) return
    const updated = store.state.items.find(item => item.id === current.id)
    if (updated) {
      if (found) hiddenImages.value.delete(current.id)
      if (draft.value.preview_image_url === previous?.preview_image_url) draft.value.preview_image_url = updated.preview_image_url ?? ''
      draft.value.previewTitle = updated.preview_title
    }
    current.previewMessage = found ? '已取得預覽圖。' : '來源網站未提供可擷取的預覽圖，可貼上圖片網址。'
  } catch (cause) {
    if (draft.value === current) error.value = cause.message
  } finally {
    current.pending = false
  }
}

function addTag(value = tagInput.value) {
  const tag = value.trim().replace(/^#+/, '')
  if (tag && tag.length <= 24 && draft.value.tags.length < 12 && !draft.value.tags.some(item => item.toLocaleLowerCase() === tag.toLocaleLowerCase())) draft.value.tags.push(tag)
  tagInput.value = ''
}

async function saveEdit() {
  const current = draft.value
  if (!current || current.pending || busy.value) return
  if (tagInput.value.trim()) addTag()
  current.pending = true
  current.previewMessage = ''
  error.value = ''
  try {
    await store.update(draft.value.id, { title: draft.value.title, note: draft.value.note, preview_image_url: draft.value.preview_image_url === draft.value.initialImage ? undefined : draft.value.preview_image_url, intent_level: draft.value.intent_level, tags: draft.value.tags })
    if (draft.value === current) closeEditor()
  } catch (cause) {
    if (draft.value === current) error.value = cause.message
  } finally {
    current.pending = false
  }
}

async function remove(item) {
  if (!window.confirm('確定移除這筆網路收集？兩位使用者都會看不到。')) return
  try { await store.remove(item.id) } catch (cause) { error.value = cause.message }
}
</script>

<template lang="pug">
p.web-error(v-if="changed" role="alert") 登入身分已變更，請重新整理頁面。
.web-collection(v-else @click="intentMenuId = null" @keydown.esc="intentMenuId = null; tagPickerOpen = false")
  .web-toolbar
    form.web-add(@submit.prevent="saveUrl")
      svg.web-add-icon(viewBox="0 0 24 24" aria-hidden="true")
        path(d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1.2 1.2M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1.2-1.2")
      input(v-model="url" type="url" @input="normalizePaste" required maxlength="2048" placeholder="貼上網址或文章連結…" aria-label="網路收集網址")
      button(type="submit" :disabled="busy || !writable") {{ busy ? '新增中…' : '＋ 新增' }}
    p.web-error(v-if="error" role="alert") {{ error }}
    .web-filters(aria-label="網路收集篩選與排列條件")
      select(v-model="selectedCreator" aria-label="分享者")
        option(value="") 全部 ({{ store.state.items.length }})
        option(v-for="member in eatGoMapMembers" :key="member.id" :value="member.userId") {{ member.label }} ({{ creatorCounts.get(member.userId) || 0 }})
      select(v-model="dateOrder" aria-label="日期排序")
        option(value="newest") 日期：最新
        option(value="oldest") 日期：最舊
      select(v-model="selectedTag" aria-label="標籤優先排列")
        option(value="") 標籤：不限
        option(v-for="[tag] in tagCounts" :key="tag" :value="tag") \#{{ tag }}
      select(v-model="selectedLevel" aria-label="想吃等級優先排列")
        option(value="") 等級：不限
        option(v-for="level in levels" :key="level.value" :value="String(level.value)") {{ level.label }}
  small.web-sync(v-if="!writable && store.state.savedAt" role="status") 上次同步 {{ new Date(store.state.savedAt).toLocaleString('zh-TW') }}
  p.web-empty(v-else-if="!store.state.items.length && ['idle', 'loading'].includes(store.state.status)") 正在載入網路收集…
  p.web-error(v-if="store.state.status === 'reselect'" role="status")
    span {{ store.state.error }}
    button.web-retry(type="button" @click="$emit('reselect')") 選擇會員
  p.web-error(v-else-if="['error', 'denied'].includes(store.state.status)" role="alert")
    span {{ store.state.error }}
    button.web-retry(type="button" @click="store.load()") 重試
  p.web-empty(v-else-if="writable && !store.state.items.length") 還沒有網路收集，貼上第一個連結吧。
  p.web-empty(v-else-if="writable && !visibleItems.length") 這位分享者還沒有收集連結。
  .web-list
    article.web-card(v-for="item in orderedItems" :key="item.id" :class="{ editing: editing === item.id }")
      .web-creator(role="img" :aria-label="(item.creator?.label || '會員') + ' 分享'")
        MemberAvatar(:user="{ id: item.created_by }")
      .web-card-media
        img.web-thumb(v-if="item.preview_image_url && !hiddenImages.has(item.id)" :src="item.preview_image_url" alt="" loading="lazy" referrerpolicy="no-referrer" @error="hiddenImages.add(item.id)")
        .web-thumb.placeholder(v-else aria-hidden="true")
          img(:src="foodIcon" alt="")
        .web-intent-picker(:class="{ open: intentMenuId === item.id }" @click.stop)
          button.web-level(type="button" :class="'level-' + item.intent_level" :aria-label="'調整狀態，目前' + levelName(item.intent_level)" :aria-expanded="intentMenuId === item.id" :disabled="!writable || savingIntentId === item.id" @click="intentMenuId = intentMenuId === item.id ? null : item.id")
            | {{ levelName(item.intent_level) }}
            span.web-caret(aria-hidden="true") ▾
          .web-intent-menu(v-if="writable && intentMenuId === item.id" role="menu" aria-label="選擇狀態")
            button(v-for="level in levels" :key="level.value" type="button" role="menuitemradio" :aria-checked="item.intent_level === level.value" :class="'level-' + level.value" @click="selectIntent(item, level.value)") {{ level.label }}
      .web-card-main
        button.web-more(:disabled="!writable" type="button" :aria-label="'編輯或移除 ' + (item.title || item.url)" @click="edit(item)") ⋯
        a.web-title(:href="item.url" target="_blank" rel="noopener noreferrer") {{ item.title || item.preview_description || item.source_label || item.url }}
        span.web-url {{ item.url }}
        p.web-note(:class="{ summary: !item.note }") {{ item.note || (item.title && item.preview_description) || '' }}
      .web-card-footer
        .web-card-tags
          span(v-for="tag in item.tags" :key="tag") \#{{ tag }}
          button(type="button" :disabled="!writable" @click="edit(item)") ＋ 標籤
        button.web-find(type="button" :disabled="!writable" @click="findPlace(item)") 📍 {{ linkedPlaces(item).length ? '再加一家' : '加入地圖' }}
      .web-card-places(v-if="linkedPlaces(item).length || waitingPlaces(item)")
        span(v-if="waitingPlaces(item)") 已加入，正在讀取店名…
        button(v-else-if="linkedPlaces(item).length === 1" type="button" :aria-label="'在地圖上看 ' + linkedPlaces(item)[0].name" @click="emit('show-place', linkedPlaces(item)[0].id)") 已加入：{{ linkedPlaces(item)[0].name }} ›
        template(v-else)
          button(type="button" :aria-expanded="expandedId === item.id" @click="expandedId = expandedId === item.id ? null : item.id") 已加入 {{ linkedPlaces(item).length }} 家 {{ expandedId === item.id ? '▴' : '▾' }}
          template(v-if="expandedId === item.id")
            button(v-for="place in linkedPlaces(item)" :key="place.id" type="button" :aria-label="'在地圖上看 ' + place.name" @click="emit('show-place', place.id)") {{ place.name }} ›
  PlaceFinder(v-if="writable && finding" :key="finding.id" :item="finding" :linked="linkedPlaces(finding)" :places="places" :places-ready="placesReady" :finder="finder" :finder-ready="finderReady" :category="category" @close="findingId = null" @show="emit('show-place', $event)")
  .web-sheet-backdrop(v-if="writable && draft" @click="closeEditor()")
  section.web-sheet(:key="draft.id" v-if="writable && draft" aria-label="編輯項目與標籤")
    span.web-sheet-grabber(aria-hidden="true")
    header
      strong 編輯項目與標籤
      button(type="button" aria-label="關閉" @click="closeEditor()") ×
    p(v-if="draft.previewTitle") 網站標題：{{ draft.previewTitle }}
    label 備用標題
      input(v-model="draft.title" maxlength="255" placeholder="網站沒有標題時顯示")
    label 備註
      input(v-model="draft.note" maxlength="1000")
    label 預覽圖片網址
      input(v-model="draft.preview_image_url" type="url" maxlength="2048" placeholder="網站無法擷取時可貼上 HTTPS 圖片網址")
    button(type="button" :disabled="busy || draft.pending" @click="refreshPreview") 重新擷取預覽
    p(v-if="draft.previewMessage" role="status") {{ draft.previewMessage }}
    .web-edit-tags
      button(v-for="tag in draft.tags" :key="tag" type="button" @click="draft.tags = draft.tags.filter(item => item !== tag)") \#{{ tag }} ×
    .web-tag-entry
      button.web-pick-tags(type="button" :disabled="!tagCounts.length" @click="tagPickerOpen = true") 選取既有標籤
      .web-new-tag
        input(v-model="tagInput" maxlength="24" placeholder="輸入新的標籤" aria-label="新增標籤" @keydown.enter.prevent="addTag()")
        button(type="button" :disabled="!tagInput.trim()" @click="addTag()") ＋ 新增
    p.web-sheet-label(v-if="suggested.length") 智慧推薦標籤
    .web-suggestions
      button(v-for="tag in suggested" :key="tag" type="button" @click="addTag(tag)") \#{{ tag }}
    .web-sheet-actions
      button(type="button" @click="remove(draft); closeEditor()") 移除項目
      button(type="button" :disabled="busy || draft.pending" @click="saveEdit") 完成儲存
  .web-tag-picker-backdrop(v-if="draft && tagPickerOpen" @click="tagPickerOpen = false")
  section.web-tag-picker(v-if="draft && tagPickerOpen" role="dialog" aria-modal="true" aria-label="選取既有標籤")
    header
      strong 選取既有標籤
      button(type="button" aria-label="關閉標籤選擇" @click="tagPickerOpen = false") ×
    p 依使用次數排序，點選可加入標籤。
    .web-tag-options
      button(v-for="[tag, count] in tagCounts" :key="tag" type="button" :disabled="draft.tags.some(item => item.toLocaleLowerCase() === tag.toLocaleLowerCase()) || draft.tags.length >= 12" @click="addTag(tag)") \#{{ tag }} · {{ count }} 次
    button.web-tag-picker-done(type="button" @click="tagPickerOpen = false") 完成
</template>

<style lang="sass">
// 網路收集：以容器寬度排版，長網址與操作鈕不撐出水平捲軸。
.web-collection
  --wc-ink: #173b39
  --wc-muted: #6b7f79
  --wc-faint: #93a39e
  --wc-line: #ebe8df
  --wc-card: #fffefa
  --wc-accent: #ff6b4e
  --wc-soft: #eef4f1
  box-sizing: border-box
  width: 100%
  min-width: 0
  padding: 0 14px 110px
  margin-top: -8px
  color: var(--wc-ink)

.web-collection :is(button, input, select)
  box-sizing: border-box
  font: inherit

.web-collection button
  cursor: pointer

.web-collection button:disabled
  cursor: default

.web-collection :is(button, input, select, a):focus-visible
  outline: 2px solid #376768
  outline-offset: 2px

// 意願四態色彩：同一組變數給徽章與選單共用
.web-collection .level-4
  --lv: #4f706a
  --lv-bg: #e5eeea
.web-collection .level-1
  --lv: #a26e05
  --lv-bg: #fbefd2
.web-collection .level-2
  --lv: #d0542a
  --lv-bg: #ffe5d9
.web-collection .level-3
  --lv: #c4323a
  --lv-bg: #fde0e0

// 新增列
.web-toolbar
  position: sticky
  top: 54px
  z-index: 4
  margin: 0 -14px 4px
  padding: 4px 14px
  background: linear-gradient(#f7f4ed 82%, #f7f4ed00)

.web-add
  display: flex
  align-items: center
  gap: 6px
  min-width: 0
  padding: 5px 5px 5px 14px
  border: 1px solid #dbdfd7
  border-radius: 999px
  background: #fff
  box-shadow: 0 4px 14px #17403b12
  transition: border-color .15s, box-shadow .15s

.web-add:focus-within
  border-color: #79a097
  box-shadow: 0 0 0 3px #79a09726, 0 4px 14px #17403b12

.web-add-icon
  flex: 0 0 18px
  width: 18px
  height: 18px
  fill: none
  stroke: #7d958e
  stroke-width: 2
  stroke-linecap: round

.web-add input
  flex: 1
  min-width: 0
  height: 40px
  padding: 0 4px
  border: 0
  background: transparent
  color: var(--wc-ink)

.web-add input:focus-visible
  outline: none

.web-add input::placeholder
  color: var(--wc-faint)

.web-add button
  flex: 0 0 auto
  height: 40px
  padding: 0 18px
  border: 0
  border-radius: 999px
  background: var(--wc-accent)
  color: #fff
  font-weight: 800
  white-space: nowrap
  box-shadow: 0 4px 10px #ff6b4e40

.web-add button:disabled
  opacity: .6

.web-filters
  container-type: inline-size
  display: grid
  grid-template-columns: repeat(4, minmax(0, 1fr))
  gap: 4px
  margin-top: 8px

.web-filters select
  min-width: 0
  height: 34px
  padding: 0 14px 0 4px
  appearance: none
  border: 1px solid #d6e2db
  border-radius: 10px
  background: #fffefa url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%234f706a'/%3E%3C/svg%3E") no-repeat right 3px center
  color: #4f706a
  font-size: min(var(--egm-text-11), 3.7cqi)
  font-weight: 700

.web-retry
  margin-left: 8px
  color: inherit
  text-decoration: underline
  background: transparent
  border: 0

.web-error
  margin: 8px 2px 0
  padding: 8px 12px
  border-radius: 10px
  background: #fdeceb
  color: #aa3932
  font-size: var(--egm-text-12)

.web-sync
  display: block
  margin: 6px 2px
  color: var(--wc-muted)
  font-size: var(--egm-text-12)

.web-empty
  margin: 8px 0
  padding: 28px 16px
  border: 1.5px dashed #d8dcd3
  border-radius: 18px
  color: var(--wc-muted)
  font-size: var(--egm-text-13)
  text-align: center

// 小卡
.web-list
  isolation: isolate
  padding: 14px 0 0 5px
  display: grid
  grid-template-columns: minmax(0, 1fr)
  gap: 16px
  min-width: 0

.web-card
  position: relative
  box-sizing: border-box
  display: grid
  grid-template-columns: 98px minmax(0, 1fr)
  gap: 10px 13px
  width: 100%
  min-width: 0
  padding: 13px
  border: 1px solid var(--wc-line)
  border-radius: 20px
  background: var(--wc-card)
  box-shadow: 0 1px 2px #17403b0d, 0 10px 24px -14px #17403b40
  transition: border-color .15s, box-shadow .15s

.web-card.editing
  border-color: #e9b95c
  box-shadow: 0 0 0 3px #e9b95c33

.web-card-media
  grid-column: 1
  grid-row: 1
  display: flex
  flex-direction: column
  align-items: stretch
  gap: 7px
  min-width: 0

.web-thumb
  align-self: center
  width: calc(100% - 10px)
  aspect-ratio: 1
  border-radius: 14px
  object-fit: cover
  background: #e8efec

.web-thumb.placeholder
  display: grid
  place-items: center
  background: linear-gradient(135deg, #f8ece2, #f4ead8)

// 無預覽圖時以 Project 美食圖示佔位
.web-thumb.placeholder img
  width: 58%
  height: 58%
  object-fit: contain
  filter: drop-shadow(0 3px 4px #c9714f33)

.web-card-main
  grid-column: 2
  position: relative
  display: flex
  flex-direction: column
  min-width: 0

.web-intent-picker
  position: relative
  width: 100%

.web-intent-picker.open
  z-index: 12

.web-level
  display: inline-flex
  align-items: center
  justify-content: center
  gap: 3px
  width: 100%
  height: 28px
  padding: 0 4px
  border: 0
  border-radius: 999px
  background: var(--lv-bg)
  color: var(--lv)
  font-size: var(--egm-text-11)
  font-weight: 800
  white-space: nowrap

.web-level::before, .web-intent-menu button::before
  content: ''
  flex: 0 0 7px
  width: 7px
  height: 7px
  border-radius: 50%
  background: var(--lv)

.web-level:disabled
  opacity: .6

.web-caret
  font-size: .72em
  opacity: .7

.web-intent-menu
  position: absolute
  top: calc(100% + 6px)
  left: 0
  display: grid
  gap: 2px
  min-width: 136px
  padding: 6px
  border: 1px solid #dde5df
  border-radius: 14px
  background: #fffefa
  box-shadow: 0 10px 28px #143d3840

.web-intent-menu button
  display: flex
  align-items: center
  gap: 8px
  padding: 8px 10px
  border: 0
  border-radius: 9px
  background: transparent
  color: var(--wc-ink)
  font-size: var(--egm-text-13)
  text-align: left
  white-space: nowrap

.web-intent-menu button:hover, .web-intent-menu button[aria-checked="true"]
  background: var(--lv-bg)
  color: var(--lv)
  font-weight: 800

.web-more
  position: absolute
  top: 0
  right: 0
  width: 30px
  height: 30px
  border: 1px solid #f3d2c4
  border-radius: 10px
  background: #fff0e8
  color: #b9664c
  font-size: 20px
  line-height: 1

.web-more:hover
  border-color: #e8ad96
  background: #ffe4d7

.web-title
  display: -webkit-box
  overflow: hidden
  margin: 0 30px 3px 0
  color: #193432
  font-size: var(--egm-text-15)
  font-weight: 800
  line-height: 1.4
  overflow-wrap: anywhere
  text-decoration: none
  -webkit-box-orient: vertical
  -webkit-line-clamp: 2

.web-title:hover
  text-decoration: underline

.web-note.summary
  display: -webkit-box
  -webkit-line-clamp: 3
  -webkit-box-orient: vertical
  overflow: hidden

.web-note
  flex: 1
  min-width: 0
  min-height: 34px
  margin: 7px 0 0
  padding: 6px 9px
  border-radius: 9px
  background: #f0f5f1
  color: var(--wc-muted)
  font-size: var(--egm-text-12)
  line-height: 1.45
  overflow-wrap: anywhere

.web-url
  display: block
  overflow: hidden
  color: var(--wc-faint)
  font-size: var(--egm-text-11)
  text-overflow: ellipsis
  white-space: nowrap

.web-card-footer
  grid-column: 1 / -1
  display: flex
  align-items: flex-end
  gap: 8px
  padding-top: 10px
  border-top: 1px dashed #e6e3da

.web-creator
  // 20px 圓角的弧線中點距外緣約 6px，扣除卡片邊框 1px。
  position: absolute
  top: 5px
  left: 5px
  transform: translate(-50%, -50%)
  z-index: 13
  width: 30px
  box-shadow: 0 0 0 2px var(--wc-card), 0 2px 5px #173b3933
  height: 30px
  border-radius: 50%
  overflow: hidden
  background: var(--wc-soft)
  img
    width: 100%
    height: 100%
    object-fit: cover

.web-card-tags
  flex: 1
  display: flex
  flex-wrap: wrap
  gap: 6px
  min-width: 0

.web-card-tags span, .web-card-tags button
  padding: 4px 10px
  border-radius: 999px
  font-size: var(--egm-text-12)
  font-weight: 700
  white-space: nowrap

.web-card-tags span
  max-width: 100%
  box-sizing: border-box
  white-space: normal
  overflow-wrap: anywhere
  background: var(--wc-soft)
  color: #35675f

.web-card-tags button
  border: 1px dashed #c3d3cc
  background: transparent
  color: #5b7a72

.web-card-tags button:hover
  border-style: solid
  background: var(--wc-soft)

.web-find
  flex: 0 0 auto
  min-height: 34px
  padding: 0 12px
  border: 0
  border-radius: 999px
  background: #28504e
  color: #fff
  font-size: var(--egm-text-12)
  font-weight: 800
  white-space: nowrap

.web-card-places
  grid-column: 1 / -1
  display: flex
  flex-wrap: wrap
  gap: 6px
  color: var(--wc-muted)
  font-size: var(--egm-text-12)

.web-card-places button
  max-width: 100%
  min-height: 34px
  padding: 5px 12px
  border: 1px solid #b9d9c8
  border-radius: 999px
  background: #e4f3ea
  color: #24614d
  font-size: var(--egm-text-12)
  font-weight: 700
  text-align: left
  overflow-wrap: anywhere

// 編輯抽屜
.web-sheet-backdrop
  position: fixed
  inset: 0
  z-index: 110
  background: #0d2a2766
  backdrop-filter: blur(2px)

.web-sheet
  position: fixed
  z-index: 111
  bottom: 0
  left: 50%
  box-sizing: border-box
  width: min(100%, 620px)
  max-height: 84dvh
  overflow: auto
  padding: 10px 18px max(24px, env(safe-area-inset-bottom))
  border-radius: 24px 24px 0 0
  background: #fffdf8
  box-shadow: 0 -8px 28px #102f2d30
  transform: translateX(-50%)

.web-sheet-grabber
  display: block
  width: 40px
  height: 4px
  margin: 0 auto 12px
  border-radius: 99px
  background: #d6dcd7

.web-sheet header
  display: flex
  align-items: center
  justify-content: space-between
  margin-bottom: 6px
  font-size: var(--egm-text-16)

.web-sheet header button
  width: 32px
  height: 32px
  border: 0
  border-radius: 50%
  background: var(--wc-soft)
  color: #37625e
  font-size: 20px

.web-sheet label
  display: grid
  gap: 5px
  margin: 12px 0
  color: var(--wc-muted)
  font-size: var(--egm-text-12)
  font-weight: 700

.web-sheet input, .web-sheet select
  width: 100%
  min-width: 0
  min-height: 42px
  padding: 9px 12px
  border: 1px solid #d6ddd8
  border-radius: 12px
  background: #fff
  color: var(--wc-ink)
  font-size: var(--egm-text-14)
  font-weight: 400

.web-sheet input:focus, .web-sheet select:focus
  border-color: #79a097
  outline: none
  box-shadow: 0 0 0 3px #79a09726

.web-sheet > p
  margin: 8px 0 0
  color: var(--wc-muted)
  font-size: var(--egm-text-12)

.web-sheet-label
  font-weight: 700

.web-sheet > button
  margin-top: 8px
  padding: 7px 14px
  border: 1px solid #c4d8cf
  border-radius: 999px
  background: var(--wc-soft)
  color: #35675f
  font-weight: 700

.web-tag-entry
  display: grid
  grid-template-columns: minmax(0, 1fr)
  gap: 8px
  min-width: 0
  margin-top: 12px

.web-pick-tags
  min-height: 42px
  border: 1px solid #c4d8cf
  border-radius: 12px
  background: var(--wc-soft)
  color: #35675f
  font-weight: 700

.web-pick-tags:disabled
  opacity: .55

.web-new-tag
  display: flex
  min-width: 0
  padding: 4px
  border: 1px solid #d6ddd8
  border-radius: 12px
  background: #fff

.web-new-tag:focus-within
  border-color: #79a097
  box-shadow: 0 0 0 3px #79a09726

.web-sheet .web-new-tag input
  flex: 1
  width: 0
  min-height: 38px
  padding: 6px 8px
  border: 0
  box-shadow: none

.web-new-tag button
  flex: 0 0 auto
  padding: 0 13px
  border: 0
  border-radius: 9px
  background: var(--wc-soft)
  color: #35675f
  font-weight: 700

.web-new-tag button:disabled
  opacity: .5

.web-tag-picker-backdrop
  position: fixed
  inset: 0
  z-index: 112
  background: #0d2a2780

.web-tag-picker
  position: fixed
  z-index: 113
  top: 50%
  left: 50%
  box-sizing: border-box
  width: min(calc(100% - 32px), 440px)
  max-height: 70dvh
  overflow: auto
  padding: 18px
  border-radius: 20px
  background: #fffdf8
  box-shadow: 0 16px 40px #102f2d40
  transform: translate(-50%, -50%)

.web-tag-picker header
  display: flex
  align-items: center
  justify-content: space-between

.web-tag-picker header button
  border: 0
  background: transparent
  color: #37625e
  font-size: 24px

.web-tag-picker p
  color: var(--wc-muted)
  font-size: var(--egm-text-12)

.web-tag-options
  display: flex
  flex-wrap: wrap
  gap: 8px

.web-tag-options button
  padding: 8px 12px
  border: 1px solid #d7ddd8
  border-radius: 999px
  background: #fff
  color: #35675f

.web-tag-options button:disabled
  background: var(--wc-soft)
  opacity: .55

.web-tag-picker-done
  width: 100%
  min-height: 42px
  margin-top: 18px
  border: 0
  border-radius: 999px
  background: var(--wc-accent)
  color: #fff
  font-weight: 800

.web-edit-tags, .web-suggestions
  display: flex
  flex-wrap: wrap
  gap: 6px

.web-edit-tags
  margin-top: 12px

.web-suggestions
  margin-top: 6px

.web-edit-tags button, .web-suggestions button
  padding: 5px 11px
  border-radius: 999px
  font-size: var(--egm-text-12)
  font-weight: 700
  white-space: nowrap

.web-edit-tags button
  border: 0
  background: #35675f
  color: #fff

.web-suggestions button
  border: 1px solid #d7ddd8
  background: #fff
  color: #4b6b64

.web-sheet-actions
  display: flex
  justify-content: space-between
  gap: 10px
  margin-top: 22px

.web-sheet-actions button
  min-height: 44px
  padding: 0 18px
  border-radius: 999px
  font-weight: 800

.web-sheet-actions button:first-child
  border: 1px solid #efd3cc
  background: #fff0ec
  color: #a65343

.web-sheet-actions button:last-child
  flex: 1
  border: 0
  background: var(--wc-accent)
  color: #fff
  box-shadow: 0 4px 10px #ff6b4e40

@media (max-width: 560px)
  .web-collection
    padding-inline: 10px
  .web-toolbar
    margin-inline: -10px
    padding-inline: 10px
  .web-card
    grid-template-columns: 94px minmax(0, 1fr)
    padding: 12px
  .web-thumb
    border-radius: 12px

@media (max-width: 370px)
  .web-filters select
    padding-inline: 2px 12px
    background-position: right 1px center
  .web-collection
    padding-inline: 6px
  .web-toolbar
    margin-inline: -6px
    padding-inline: 6px
  .web-card
    grid-template-columns: 92px minmax(0, 1fr)
    gap: 9px 10px
  .web-tag-entry
    grid-template-columns: minmax(0, 1fr)
</style>
