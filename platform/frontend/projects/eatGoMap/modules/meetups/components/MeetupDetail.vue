<script setup>
import { computed, ref, watch } from 'vue'
import { countdown, deviceRange, formatRange, zoneLabel } from '../meetupTime.js'
import { isAppleMobile, webcalLink } from '../calendarLink.js'
import { mapsLink, placeLabel, positionOf } from '../meetupPlace.js'
import MemberResponses from './MemberResponses.vue'

const props = defineProps({
  store: { type: Object, required: true }, item: { type: Object, required: true }, now: { type: Number, required: true },
  missing: Boolean, mapReady: Boolean, favorite: { type: Object, default: null }, cover: { type: String, default: '' }, memberName: { type: Function, required: true }
})
const emit = defineEmits(['back', 'close', 'edit', 'announce', 'locate', 'favorite'])
const CHOICES = [['going', '可以參加'], ['pending', '待確認'], ['declined', '無法參加']]
const coverFailed = ref('')
const saving = ref('')
const error = ref('')
const confirming = ref(false)
const viewer = computed(() => props.store.state.viewer)
const active = computed(() => props.item.status === 'active' && props.item.archive_at > props.now)
const otherName = computed(() => props.memberName(Object.keys(props.item.responses).map(Number).find(id => id !== viewer.value)))
const placeText = computed(() => placeLabel(props.item.place))
const localTime = computed(() => deviceRange(props.item.start_at, props.item.end_at, props.item.timezone, props.now))
const deviceTime = instant => formatRange(instant, null, Intl.DateTimeFormat().resolvedOptions().timeZone, props.now)

watch(() => props.item.id, () => { error.value = ''; fileMessage.value = ''; subscribeUrl.value = ''; confirming.value = false })
watch(active, value => { if (!value) confirming.value = false })

async function run(name, action) {
  if (saving.value) return
  saving.value = name
  error.value = ''
  try {
    await action()
  } catch (failure) {
    if (failure.code === 'STALE_SESSION') return
    error.value = failure.message || '儲存失敗，請稍後再試。'
    // 對方剛改期、取消或已結束時，直接換成最新內容。
    if (failure.status === 409) void props.store.refreshDetail(props.item.id).catch(() => {})
  } finally {
    saving.value = ''
  }
}
function respond(value) {
  if (props.item.responses[viewer.value] === value) return
  void run(value, async () => {
    await props.store.respond(props.item, value)
    emit('announce', '已更新你的參加意願')
  })
}
const fileMessage = ref('')
const appleMobile = isAppleMobile()
const subscribeUrl = ref('')
async function subscribeCalendar() {
  fileMessage.value = ''
  await run('file', async () => {
    const { url } = await props.store.subscribeCalendar()
    if (props.item.responses[viewer.value] === 'declined') fileMessage.value = '你選了「無法參加」，訂閱的行事曆不會列出這場。'
    else if (url) fileMessage.value = '在跳出的畫面按「訂閱」就完成了。這場和之後的聚會都會自動更新，可能慢幾小時。'
    else fileMessage.value = '你已訂閱，這場會自動出現在行事曆，可能慢幾小時。一直沒看到時，請點右上角頭像，在「行事曆訂閱」重設。'
    if (!url) return
    // 系統沒有自動開啟時，保留連結供再按一次。
    subscribeUrl.value = webcalLink(url)
    const link = document.createElement('a')
    link.href = subscribeUrl.value
    link.click()
  })
}
async function exportCalendar() {
  fileMessage.value = ''
  await run('file', async () => {
    const { filename, content } = await props.store.exportFile(props.item.id)
    const file = new File([content], filename, { type: 'text/calendar;charset=utf-8' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = filename
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(link.href), 60000)
    fileMessage.value = props.item.status === 'cancelled'
      ? '已下載取消紀錄。請核對行事曆中的原行程。' : '已下載 .ics，請開啟檔案並確認加入行事曆。已訂閱者不需再匯入。'
  })
}
function cancel() {
  void run('cancel', async () => {
    await props.store.cancel(props.item.id)
    confirming.value = false
    emit('announce', '聚會已取消')
  })
}
</script>

<template lang="pug">
header.meetup-head
  button.meetup-back(type="button" aria-label="返回" @click="emit('back')") ‹
  h2 {{ missing ? '無法開啟這場聚會' : item.purpose || '我們的聚會' }}
  span.meetup-countdown(v-if="active && !missing") {{ countdown(item, now) }}
  button.meetup-close(type="button" aria-label="關閉聚會" @click="emit('close')") ×
.meetup-body(v-if="missing")
  p 找不到這場聚會，請返回清單重新整理。
.meetup-body(v-else)
  p.meetup-error(v-if="error && !confirming" role="alert") {{ error }}
  p.meetup-closed(v-if="item.status === 'cancelled'")
    strong 已取消
    |  由 {{ memberName(item.cancelled_by) }} 於 {{ deviceTime(item.cancelled_at) }} 取消
  p.meetup-closed(v-else-if="!active")
    strong 已結束
    |  保留當時的安排與回覆
  dl.meetup-facts
    dt 時間
    dd
      strong {{ formatRange(item.start_at, item.end_at, item.timezone, now) }} · {{ zoneLabel(item.timezone) }}
      span(v-if="localTime") 你所在地 {{ localTime }}
    dt 地點
    dd(:class="{ undecided: !item.place }")
      strong {{ placeText }}
      span(v-if="item.place?.name && item.place.address") {{ item.place.address }}
      button.meetup-link(v-if="active && !item.place" type="button" @click="emit('edit', item)") 選擇聚會地點
      button.meetup-link(v-if="favorite" type="button" @click="emit('favorite', favorite.favoriteId)") 查看收藏
      img.meetup-cover(v-if="cover && coverFailed !== cover" :src="cover" alt="" referrerpolicy="no-referrer" @error="coverFailed = cover")
    template(v-if="item.note")
      dt 備註
      dd.meetup-note {{ item.note }}
  h3.meetup-subtitle 雙方參加意願
  .meetup-box
    MemberResponses(:responses="item.responses")
    .meetup-choices(v-if="active" role="group" aria-label="更改我的意願")
      button(
        v-for="[value, label] in CHOICES" :key="value" type="button"
        :aria-pressed="item.responses[viewer] === value" :class="{ active: item.responses[viewer] === value }"
        :disabled="Boolean(saving)" @click="respond(value)"
      ) {{ saving === value ? '儲存中…' : label }}
  p.meetup-updated(v-if="item.updated_by !== item.created_by || item.version > 1") 最後修改：{{ memberName(item.updated_by) }}
  .meetup-actions.meetup-go(v-if="item.place")
    a.meetup-primary(v-if="active || !positionOf(item.place)" :href="mapsLink(item.place)" target="_blank" rel="noopener noreferrer") {{ positionOf(item.place) ? '開啟導航' : '在 Google 地圖搜尋' }}
    button.meetup-secondary(v-if="mapReady && positionOf(item.place)" type="button" @click="emit('locate', item)") 查看地圖
  .meetup-actions.meetup-file(v-if="active || (item.status === 'cancelled' && !appleMobile)")
    button.meetup-secondary(type="button" :disabled="Boolean(saving)" @click="appleMobile ? subscribeCalendar() : exportCalendar()") {{ saving === 'file' ? '處理中…' : item.status === 'cancelled' ? '下載取消紀錄' : '加入行事曆' }}
  p.meetup-hint(v-if="fileMessage" role="status")
    | {{ fileMessage }}
    a.meetup-link(v-if="subscribeUrl && active" :href="subscribeUrl") 沒有跳出來？按這裡訂閱
  .meetup-actions(v-if="active")
    button.meetup-secondary(type="button" @click="emit('edit', item)") 編輯聚會
    button.meetup-danger(type="button" @click="confirming = true; error = ''") 取消聚會
.meetup-confirm(v-if="confirming" role="alertdialog" aria-labelledby="meetup-cancel-title" @keydown.esc.stop="!saving && (confirming = false)")
  .meetup-confirm-card
    h3#meetup-cancel-title 確定要取消這場聚會嗎？
    p
      strong {{ item.purpose || '我們的聚會' }}
      br
      | {{ formatRange(item.start_at, item.end_at, item.timezone, now) }} {{ zoneLabel(item.timezone) }} · {{ placeText }}
    p 取消後會移至歷史聚會，並通知 {{ otherName }}，無法復原。訂閱的行事曆可能延遲更新，手動匯入的活動請自行確認。
    p.meetup-error(v-if="error" role="alert") {{ error }}
    .meetup-actions
      button.meetup-secondary(type="button" :disabled="Boolean(saving)" @click="confirming = false") 保留聚會
      button.meetup-danger.solid(type="button" :disabled="Boolean(saving)" @click="cancel") {{ saving === 'cancel' ? '取消中…' : '確定取消' }}
</template>

<style lang="sass">
.meetup-closed
  margin: 0 0 12px
  padding: 10px 12px
  border-radius: 12px
  background: #f1eee7
  color: #52605c
  font-size: var(--egm-text-12)

.meetup-facts
  display: grid
  grid-template-columns: 3.2em minmax(0, 1fr)
  gap: 12px 8px
  margin: 0 0 18px
  font-size: var(--egm-text-13)
  line-height: 1.5

.meetup-facts dt
  color: var(--egm-muted)

.meetup-facts dd
  display: grid
  justify-items: start
  gap: 2px
  margin: 0
  overflow-wrap: anywhere

.meetup-facts dd span
  color: var(--egm-muted)
  font-size: var(--egm-text-12)

.meetup-facts dd.undecided strong
  color: #7d5a13

.meetup-facts dd.meetup-note
  display: block
  padding: 10px 12px
  border-radius: 12px
  background: var(--meetup-sand)
  white-space: pre-line

.meetup-hint .meetup-link
  display: block
  padding-top: 8px

.meetup-link
  min-height: 36px
  padding: 0
  border: 0
  background: none
  color: #b23c25
  font-weight: 800
  text-decoration: underline
  cursor: pointer

.meetup-subtitle
  margin: 0 0 8px
  font-size: var(--egm-text-14)

.meetup-box
  border: 1px solid var(--meetup-line)
  border-radius: 16px
  background: white

.meetup-box .meetup-members li + li
  border-top: 1px solid var(--meetup-line)

.meetup-choices
  display: grid
  grid-template-columns: repeat(3, minmax(0, 1fr))
  gap: 6px
  padding: 10px
  border-top: 1px solid var(--meetup-line)

.meetup-choices button
  min-height: 42px
  padding: 4px
  border: 1px solid #cfd6d1
  border-radius: 11px
  background: white
  color: var(--egm-green-900)
  font-size: var(--egm-text-12)
  font-weight: 700
  cursor: pointer

.meetup-choices button.active
  border-color: var(--egm-green-800)
  background: var(--egm-green-100)

.meetup-updated
  margin: 10px 0 0
  color: var(--egm-muted)
  font-size: var(--egm-text-11)

.meetup-actions
  display: grid
  grid-template-columns: 1fr 1fr
  gap: 10px
  margin-top: 16px

.meetup-file
  grid-template-columns: 1fr

.meetup-go
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr))

.meetup-go a
  display: grid
  place-items: center
  text-align: center
  text-decoration: none

.meetup-cover
  width: 96px
  height: 72px
  margin-top: 4px
  border-radius: 12px
  object-fit: cover

.meetup-confirm
  position: absolute
  z-index: 4
  inset: 0
  display: grid
  align-items: end
  overflow-y: auto
  padding: 12px 12px calc(var(--egm-nav-clearance) + 8px)
  background: rgba(19, 39, 39, .42)

.meetup-confirm-card
  padding: 18px 16px 16px
  border-radius: 20px
  background: #fffdf9

.meetup-confirm h3
  margin: 0 0 8px
  font-size: var(--egm-text-16)

.meetup-confirm p
  margin: 0 0 10px
  font-size: var(--egm-text-13)
  line-height: 1.6
  overflow-wrap: anywhere
</style>
