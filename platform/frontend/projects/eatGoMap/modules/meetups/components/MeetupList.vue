<script>
// 從詳情返回時，回到原本捲動的位置。只在本次頁面有效。
let savedScroll = null
</script>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import MeetupCard from './MeetupCard.vue'

const props = defineProps({ store: { type: Object, required: true }, upcoming: { type: Array, required: true }, now: { type: Number, required: true }, tab: { type: String, required: true }, notices: { type: Object, default: null } })
const emit = defineEmits(['create', 'edit', 'open', 'close', 'notices', 'update:tab'])
const body = ref(null)
const history = computed(() => props.store.state.history)
const waiting = computed(() => props.store.state.status !== 'ready' && props.store.state.status !== 'error')
// 依聚會當地月份分組。
const months = computed(() => {
  const groups = []
  for (const item of history.value.items) {
    const [year, month] = item.start_local.split('-').map(Number)
    const label = `${year} 年 ${month} 月`
    const group = groups.find(entry => entry.label === label)
    if (group) group.items.push(item)
    else groups.push({ label, items: [item] })
  }
  return groups
})

watch(() => [props.tab, props.store.state.status, history.value.status], ([tab, status, state]) => {
  if (tab === 'history' && status === 'ready' && state === 'idle') void props.store.loadHistory()
}, { immediate: true })

function open(item) {
  savedScroll = { tab: props.tab, top: body.value.scrollTop }
  emit('open', item)
}
onMounted(async () => {
  const saved = savedScroll
  savedScroll = null
  await nextTick()
  if (saved?.tab === props.tab && body.value) body.value.scrollTop = saved.top
})
</script>

<template lang="pug">
header.meetup-head
  h2 我們的聚會
  button.meetup-primary.meetup-add(type="button" @click="emit('create')") ＋ 新增聚會
  button.meetup-close.meetup-bell(v-if="notices" type="button" :aria-label="`通知${notices.state.unread ? '，' + notices.state.unread + ' 則未讀' : ''}`" @click="emit('notices')")
    svg(viewBox="0 0 24 24" aria-hidden="true")
      path(d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15ZM10 21h4")
    span.meetup-badge(v-if="notices.state.unread" aria-hidden="true") {{ notices.state.unread > 99 ? '99+' : notices.state.unread }}
  button.meetup-close(type="button" aria-label="關閉聚會" @click="emit('close')") ×
.meetup-tabs(role="tablist" aria-label="聚會分類")
  button(type="button" role="tab" :aria-selected="tab === 'upcoming'" :class="{ active: tab === 'upcoming' }" @click="emit('update:tab', 'upcoming')") 即將到來{{ store.state.loadedAt ? ` (${upcoming.length})` : '' }}
  button(type="button" role="tab" :aria-selected="tab === 'history'" :class="{ active: tab === 'history' }" @click="emit('update:tab', 'history')") 歷史聚會
.meetup-body(ref="body" role="tabpanel")
  p.meetup-error(v-if="store.state.error && store.state.loadedAt" role="alert")
    | 尚未更新：{{ store.state.error }}
    button.meetup-retry(type="button" :disabled="store.state.refreshing" @click="store.load()") 重試
  .meetup-skeleton(v-if="waiting || (tab === 'history' && !history.items.length && ['idle', 'loading'].includes(history.status) && store.state.status === 'ready')" role="status" aria-label="載入中")
    span(v-for="index in 2" :key="index")
  .meetup-empty(v-else-if="store.state.status === 'error'" role="alert")
    strong 暫時無法取得聚會
    p {{ store.state.error }}
    button.meetup-secondary(type="button" :disabled="store.state.refreshing" @click="store.load()") 重試
  template(v-else-if="tab === 'upcoming'")
    MeetupCard(v-for="(item, index) in upcoming" :key="item.id" :item="item" :now="now" :nearest="index === 0" @open="open" @edit="emit('edit', $event)")
    .meetup-empty(v-if="!upcoming.length")
      svg(viewBox="0 0 64 64" aria-hidden="true")
        rect(x="9" y="13" width="46" height="42" rx="9")
        path(d="M21 7v12M43 7v12M9 26h46")
        path.heart(d="M32 47s-9-5.2-9-11a4.7 4.7 0 0 1 9-2 4.7 4.7 0 0 1 9 2c0 5.8-9 11-9 11Z")
      strong 還沒有約好下一次見面
      p 先選時間，地點可以晚點決定。
      button.meetup-primary(type="button" @click="emit('create')") ＋ 新增聚會
  template(v-else)
    section(v-for="group in months" :key="group.label")
      h3.meetup-month {{ group.label }}
      MeetupCard(v-for="item in group.items" :key="item.id" :item="item" :now="now" @open="open")
    .meetup-empty(v-if="history.status === 'error'" role="alert")
      p {{ history.error }}
      button.meetup-secondary(type="button" @click="store.loadHistory(history.items.length > 0)") 重試
    .meetup-empty(v-else-if="!history.items.length")
      strong 還沒有已結束或取消的聚會
      button.meetup-secondary(type="button" @click="emit('update:tab', 'upcoming')") 回到即將到來
    button.meetup-secondary.meetup-more(v-else-if="history.cursor" type="button" :disabled="history.status === 'loading'" @click="store.loadHistory(true)") {{ history.status === 'loading' ? '載入中…' : '載入更多' }}
</template>

<style lang="sass">
.meetup-add
  flex: none
  min-height: 40px
  padding: 6px 13px

.meetup-bell
  position: relative

.meetup-bell svg
  width: 22px
  height: 22px
  fill: none
  stroke: currentColor
  stroke-width: 1.8
  stroke-linecap: round
  stroke-linejoin: round

.meetup-bell .meetup-badge
  color: white
  font-weight: 800

.meetup-tabs
  flex: none
  display: grid
  grid-template-columns: 1fr 1fr
  gap: 4px
  margin: 0 16px 12px
  padding: 4px
  border-radius: 14px
  background: #f1eee7

.meetup-tabs button
  min-height: 40px
  border: 0
  border-radius: 11px
  background: none
  color: #5a6662
  font-size: var(--egm-text-12)
  font-weight: 700
  cursor: pointer

.meetup-tabs button.active
  background: white
  color: var(--egm-green-900)
  box-shadow: 0 1px 5px rgba(29, 48, 48, .14)

.meetup-retry
  margin-left: 8px
  padding: 4px 8px
  border: 0
  background: none
  color: inherit
  text-decoration: underline
  cursor: pointer

.meetup-skeleton
  display: grid
  gap: 12px

.meetup-skeleton span
  height: 128px
  border-radius: 18px
  background: #efece5
  animation: meetup-pulse 1.2s ease-in-out infinite alternate

@keyframes meetup-pulse
  to
    opacity: .5

@media (prefers-reduced-motion: reduce)
  .meetup-skeleton span
    animation: none

.meetup-empty
  display: grid
  justify-items: center
  gap: 10px
  padding: 26px 12px
  text-align: center

.meetup-empty svg
  width: 72px
  height: 72px
  fill: var(--meetup-pink)
  stroke: var(--meetup-purple)
  stroke-width: 2.5
  stroke-linecap: round

.meetup-empty svg .heart
  fill: var(--meetup-purple)

.meetup-empty strong
  font-size: var(--egm-text-15)

.meetup-empty p
  margin: 0
  color: var(--egm-muted)
  font-size: var(--egm-text-13)

.meetup-month
  margin: 6px 0 10px
  color: #52605c
  font-size: var(--egm-text-13)

.meetup-more
  width: 100%
</style>
