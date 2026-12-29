<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { draftFrom, emptyDraft, isDirty, mergeDraft, payloadFrom, readTimes } from '../meetupDraft.js'
import { zoneSuggestion } from '../meetupPlace.js'
import FavoritePicker from './FavoritePicker.vue'
import { COMMON_ZONES, deviceRange, deviceTimezone, offsetLabel, searchZones, zoneLabel } from '../meetupTime.js'

const props = defineProps({ store: { type: Object, required: true }, item: { type: Object, default: null }, place: { type: Object, default: null }, places: { type: Array, required: true }, loadPlaces: { type: Function, required: true }, mapReady: Boolean, now: { type: Number, required: true } })
const emit = defineEmits(['leave', 'saved', 'closed', 'pick'])
const PURPOSES = ['吃飯', '約會', '下午茶', '看電影', '旅遊']

const target = ref(props.item)
let base = props.item ? draftFrom(props.item) : emptyDraft(deviceTimezone())
const draft = reactive(structuredClone(base))
const snapshot = () => JSON.parse(JSON.stringify(draft))
const withEnd = ref(Boolean(base.endDate))
const zoneOpen = ref(false)
const zoneQuery = ref('')
const zones = computed(() => searchZones(zoneQuery.value))
const zoneCity = computed(() => COMMON_ZONES.find(zone => zone.id === draft.timezone)?.city || draft.timezone)
const times = computed(() => readTimes(draft))
const preview = computed(() => times.value.error ? '' : deviceRange(times.value.start.instant, times.value.end?.instant, draft.timezone, props.now))
const submitted = ref(false)
const saving = ref(false)
const error = ref('')
const info = ref('')
const leaving = ref(false)
const alertBox = ref(null)
const choosing = ref(false)
const suggestion = ref(null)
const placeName = computed({
  get: () => draft.place?.name || '',
  set: value => {
    const rest = draft.place || { address: '', google_place_id: '', favorite_id: null, latitude: null, longitude: null }
    const empty = !value.trim() && !rest.address && rest.latitude === null
    draft.place = empty ? null : { name: value, address: rest.address, google_place_id: rest.google_place_id, favorite_id: rest.favorite_id, latitude: rest.latitude, longitude: rest.longitude }
  }
})
// 內容改過後，上一次的錯誤不再適用。
watch(draft, () => { error.value = '' })
watch([error, submitted], async () => {
  if (!error.value) return
  await nextTick()
  alertBox.value?.scrollIntoView({ block: 'center' })
})
// 同一份內容重送沿用同一編號，回應遺失時不會重複建立或通知。
let request = { id: '', body: '' }
function requestFor(payload) {
  const body = JSON.stringify(payload)
  // 新增時整張表單固定一個編號，避免修改後重送又多建一場。
  if (!request.id || (target.value && request.body !== body)) request = { id: crypto.randomUUID(), body }
  return request.id
}

watch(() => draft.startDate, (date, previous) => {
  if (withEnd.value && (!draft.endDate || draft.endDate === previous)) draft.endDate = date
})
// 日期、時間或時區改變後，先前選的夏令時間偏移不再適用。
watch(() => [draft.startDate, draft.startTime, draft.timezone].join(), () => { if (times.value.start.options?.length === 1) draft.startOffset = times.value.start.options[0].offset })
watch(() => [draft.endDate, draft.endTime, draft.timezone].join(), () => { if (times.value.end?.options?.length === 1) draft.endOffset = times.value.end.options[0].offset })

function setPlace(place) {
  draft.place = place
  choosing.value = false
  suggestion.value = zoneSuggestion(snapshot(), place)
}
function applyZone(changes) {
  Object.assign(draft, changes)
  suggestion.value = null
}
// 使用者自行改過時間或時區後，先前算好的建議不再適用。
watch(() => [draft.startDate, draft.startTime, draft.endDate, draft.endTime, draft.timezone].join(), () => {
  if (suggestion.value) suggestion.value = zoneSuggestion(snapshot(), draft.place)
})
const clock = changes => `${zoneLabel(changes.timezone)} ${Number(changes.startDate.slice(5, 7))}/${Number(changes.startDate.slice(8))} ${changes.startTime}`
const clockKept = computed(() => ({ ...suggestion.value.keepClock, startDate: draft.startDate, startTime: draft.startTime }))

function addEnd() {
  withEnd.value = true
  draft.endDate = draft.startDate
}
function removeEnd() {
  withEnd.value = false
  draft.endDate = draft.endTime = ''
  draft.endOffset = null
}
function chooseZone(id) {
  draft.timezone = id
  zoneOpen.value = false
  zoneQuery.value = ''
}

function normalized() {
  const payload = payloadFrom(snapshot())
  if (payload.place) payload.place.name = payload.place.name.trim()
  return payload
}

async function submit() {
  submitted.value = true
  info.value = ''
  error.value = times.value.error
  if (error.value || saving.value) return
  saving.value = true
  const payload = normalized()
  try {
    let item
    if (target.value) {
      item = await props.store.update(target.value.id, { ...payload, version: target.value.version, request_id: requestFor(payload) })
    } else {
      item = await props.store.create({ ...payload, request_id: requestFor(payload) })
      // 前次其實已建立而回應遺失，之後又改過內容時，補送成編輯。
      const stored = JSON.stringify(payloadFrom(draftFrom(item)))
      if (stored !== JSON.stringify(payload)) {
        target.value = item
        item = await props.store.update(item.id, { ...payload, version: item.version, request_id: requestFor(payload) })
      }
    }
    emit('saved', item, props.item ? '聚會已更新' : '已建立聚會')
  } catch (failure) {
    if (failure.code === 'STALE_SESSION') return
    error.value = failure.message || '儲存失敗，內容已保留，請再試一次。'
    if (['VERSION_CONFLICT', 'MEETUP_CANCELLED', 'MEETUP_ENDED'].includes(failure.code)) await rebase()
  } finally {
    saving.value = false
  }
}

// 對方先更新時帶入最新內容，自己改過的欄位保留，由使用者確認後再儲存。
async function rebase() {
  const latest = await props.store.refreshDetail(target.value.id).catch(() => null)
  if (!latest) return
  if (latest.status !== 'active') {
    emit('closed', latest, latest.status === 'cancelled' ? '這場聚會已取消' : '這場聚會已結束')
    return
  }
  const next = draftFrom(latest)
  Object.assign(draft, mergeDraft(snapshot(), base, next))
  base = next
  target.value = latest
  withEnd.value = Boolean(draft.endDate || draft.endTime)
  error.value = ''
  info.value = '對方剛更新了這場聚會。已帶入最新內容並保留你改過的欄位，請確認後再儲存。'
}

function confirmLeave() {
  if (saving.value) return false
  if (!isDirty(snapshot(), base)) return true
  leaving.value = true
  return false
}
function back() {
  if (confirmLeave()) emit('leave')
}
if (props.place) setPlace({ ...props.place })
defineExpose({ confirmLeave, setPlace })
</script>

<template lang="pug">
header.meetup-head
  button.meetup-back(type="button" aria-label="返回" @click="back") ‹
  h2 {{ item ? '編輯聚會' : '新增聚會' }}
form.meetup-body.meetup-form(novalidate @submit.prevent="submit")
  p.meetup-info(v-if="info" role="status") {{ info }}
  fieldset(:disabled="saving")
    legend 聚會時間（必填）
    .meetup-row
      input.meetup-input(v-model="draft.startDate" type="date" aria-label="聚會日期" required)
      input.meetup-input(v-model="draft.startTime" type="time" aria-label="聚會時間" required)
    label.meetup-repeat(v-if="times.start.options?.length > 1")
      | 這個時刻會出現兩次
      select.meetup-input(v-model="draft.startOffset")
        option(v-for="(option, index) in times.start.options" :key="option.offset" :value="option.offset") {{ index ? '第二次' : '第一次' }}（{{ offsetLabel(option.offset) }}）
    button.meetup-zone(type="button" :aria-expanded="zoneOpen" @click="zoneOpen = !zoneOpen")
      span {{ zoneLabel(draft.timezone) }} · {{ zoneCity }}
      span(aria-hidden="true") ▾
    .meetup-zones(v-if="zoneOpen")
      input.meetup-input(v-model="zoneQuery" type="search" aria-label="搜尋城市或時區" placeholder="搜尋城市或時區，例如 Paris")
      ul
        li(v-for="zone in zones" :key="zone.id")
          button(type="button" :class="{ active: zone.id === draft.timezone }" @click="chooseZone(zone.id)")
            strong {{ zone.label }}
            span {{ zone.city }}
        li.meetup-hint(v-if="!zones.length") 找不到符合的時區，可用英文城市名稱搜尋。
    p.meetup-hint(v-if="preview") 你所在地的時間　{{ preview }}
    template(v-if="withEnd")
      .meetup-label 結束時間
      .meetup-row
        input.meetup-input(v-model="draft.endDate" type="date" aria-label="結束日期")
        input.meetup-input(v-model="draft.endTime" type="time" aria-label="結束時間")
      label.meetup-repeat(v-if="times.end?.options?.length > 1")
        | 這個時刻會出現兩次
        select.meetup-input(v-model="draft.endOffset")
          option(v-for="(option, index) in times.end.options" :key="option.offset" :value="option.offset") {{ index ? '第二次' : '第一次' }}（{{ offsetLabel(option.offset) }}）
      button.meetup-link(type="button" @click="removeEnd") 移除結束時間
    template(v-else)
      button.meetup-link(type="button" @click="addEnd") ＋ 加入結束時間
      p.meetup-hint 沒有填的話，開始 1 小時後會自動移到歷史聚會。
  fieldset(:disabled="saving")
    legend 聚會地點（選填）
    .meetup-row.meetup-place-buttons
      button.meetup-secondary(type="button" @click="choosing = true") 從收藏選擇
      button.meetup-secondary(type="button" :disabled="!mapReady" @click="emit('pick', draft.place)") 從地圖選擇
    p.meetup-hint(v-if="!mapReady") 地圖目前無法使用，可從收藏選擇或直接輸入。
    input.meetup-input(v-model="placeName" maxlength="120" aria-label="地點名稱" placeholder="還沒決定可以先留空")
    p.meetup-hint(v-if="draft.place?.address") {{ draft.place.address }}
    p.meetup-hint(v-else-if="draft.place && draft.place.latitude !== null") 已選地圖上的位置
    button.meetup-link(v-if="draft.place" type="button" @click="draft.place = null; suggestion = null") 清除地點
    .meetup-info.meetup-zone-ask(v-if="suggestion" role="group" aria-label="時區建議")
      strong 要改用{{ zoneLabel(suggestion.timezone) }}嗎？
      template(v-if="suggestion.keepInstant")
        button.meetup-secondary(type="button" @click="applyZone(suggestion.keepInstant)") 保留原時刻，改顯示為 {{ clock(suggestion.keepInstant) }}
        button.meetup-secondary(type="button" @click="applyZone(suggestion.keepClock)") 改約 {{ clock(clockKept) }}
      button.meetup-secondary(v-else type="button" @click="applyZone(suggestion.keepClock)") 改用{{ zoneLabel(suggestion.timezone) }}
      button.meetup-link(type="button" @click="suggestion = null") 不變更
  fieldset(:disabled="saving")
    legend 聚會目的（選填）
    input.meetup-input(v-model="draft.purpose" maxlength="60" aria-label="聚會目的" placeholder="例如：週末一起吃燒肉")
    .meetup-chips
      button(v-for="purpose in PURPOSES" :key="purpose" type="button" @click="draft.purpose = purpose") {{ purpose }}
  fieldset(:disabled="saving")
    legend 備註（選填）
    textarea.meetup-input(v-model="draft.note" maxlength="1000" rows="3" aria-label="備註")
  p.meetup-hint(v-if="!item") 建立後你會是「可以參加」，另一位為「待確認」。
  p.meetup-error(v-if="submitted && (error || times.error)" ref="alertBox" role="alert") {{ error || times.error }}
  .meetup-actions
    button.meetup-secondary(type="button" :disabled="saving" @click="back") 取消
    button.meetup-primary(type="submit" :disabled="saving") {{ saving ? '儲存中…' : item ? '儲存變更' : '建立聚會' }}
FavoritePicker(v-if="choosing" :places="places" :load="loadPlaces" @choose="setPlace" @cancel="choosing = false")
.meetup-confirm(v-if="leaving" role="alertdialog" aria-labelledby="meetup-leave-title" @keydown.esc.stop="leaving = false")
  .meetup-confirm-card
    h3#meetup-leave-title 要放棄未儲存的內容嗎？
    .meetup-actions
      button.meetup-secondary(type="button" @click="leaving = false") 繼續編輯
      button.meetup-danger(type="button" @click="emit('leave')") 放棄
</template>

<style lang="sass">
.meetup-form fieldset
  min-width: 0
  margin: 0 0 18px
  padding: 0
  border: 0

.meetup-form legend, .meetup-label
  margin: 0 0 7px
  padding: 0
  font-size: var(--egm-text-13)
  font-weight: 800

.meetup-label
  margin-top: 12px

// 至少 16px，避免 iPhone 點選輸入欄時自動放大畫面。
.meetup-input
  width: 100%
  min-width: 0
  min-height: 46px
  padding: 9px 12px
  border: 1px solid #d5d0c5
  border-radius: 12px
  background: white
  color: var(--egm-ink)
  font-size: max(16px, var(--egm-text-13))
  -webkit-appearance: none
  appearance: none

textarea.meetup-input
  display: block
  resize: vertical
  line-height: 1.5

.meetup-row
  display: grid
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr)
  gap: 8px

.meetup-place-buttons
  grid-template-columns: 1fr 1fr
  margin-bottom: 8px

.meetup-zone-ask
  display: grid
  gap: 8px
  margin: 10px 0 0

.meetup-zone
  width: 100%
  min-height: 44px
  display: flex
  align-items: center
  justify-content: space-between
  gap: 8px
  margin-top: 8px
  padding: 8px 12px
  border: 1px solid #d5d0c5
  border-radius: 12px
  background: #f8f6f1
  color: var(--egm-green-900)
  font-size: var(--egm-text-13)
  font-weight: 700
  text-align: left
  cursor: pointer

.meetup-zones
  margin-top: 6px
  padding: 8px
  border: 1px solid var(--meetup-line)
  border-radius: 14px
  background: white

.meetup-zones ul
  max-height: 210px
  margin: 6px 0 0
  padding: 0
  overflow-y: auto
  list-style: none

.meetup-zones button
  width: 100%
  min-height: 44px
  display: flex
  align-items: center
  justify-content: space-between
  gap: 8px
  padding: 6px 10px
  border: 0
  border-radius: 10px
  background: none
  color: inherit
  font-size: var(--egm-text-13)
  text-align: left
  cursor: pointer

.meetup-zones button span
  color: var(--egm-muted)
  font-size: var(--egm-text-12)

.meetup-zones button.active
  background: var(--egm-green-100)

.meetup-hint
  margin: 8px 0 0
  color: #52605c
  font-size: var(--egm-text-12)
  line-height: 1.5

.meetup-repeat
  display: grid
  gap: 5px
  margin-top: 8px
  font-size: var(--egm-text-12)
  font-weight: 700

.meetup-chips
  display: flex
  flex-wrap: wrap
  gap: 6px
  margin-top: 8px

.meetup-chips button
  min-height: 36px
  padding: 4px 12px
  border: 1px solid #ddd8ce
  border-radius: 99px
  background: white
  color: var(--egm-green-900)
  font-size: var(--egm-text-12)
  cursor: pointer

.meetup-info
  margin: 0 0 12px
  padding: 10px 12px
  border-radius: 12px
  background: var(--meetup-sand)
  color: #6b4c0e
  font-size: var(--egm-text-12)
  font-weight: 700
  line-height: 1.5
</style>
