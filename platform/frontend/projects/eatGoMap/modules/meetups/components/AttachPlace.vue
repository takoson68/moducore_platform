<script setup>
import { computed, ref } from 'vue'
import { draftFrom, payloadFrom } from '../meetupDraft.js'
import { formatRange } from '../meetupTime.js'
import { zoneSuggestion } from '../meetupPlace.js'

const props = defineProps({ store: { type: Object, required: true }, place: { type: Object, required: true }, upcoming: { type: Array, required: true }, now: { type: Number, required: true } })
const emit = defineEmits(['create', 'edit', 'saved', 'close'])
const waiting = computed(() => props.upcoming.filter(item => !item.place))
const chosenId = ref(null)
const chosen = computed(() => waiting.value.find(item => item.id === chosenId.value))
const saving = ref(false)
const error = ref('')
let request = { id: '', key: '' }

async function confirm() {
  const item = chosen.value
  if (!item || saving.value) return
  const draft = { ...draftFrom(item), place: { ...props.place } }
  // 兩地時刻不同時，交由表單詢問要保留哪一個時刻。
  if (zoneSuggestion(draft, props.place)) {
    emit('edit', item)
    return
  }
  const key = `${item.id}:${item.version}`
  if (request.key !== key) request = { id: crypto.randomUUID(), key }
  saving.value = true
  error.value = ''
  try {
    emit('saved', await props.store.update(item.id, { ...payloadFrom(draft), version: item.version, request_id: request.id }), '已補上聚會地點')
  } catch (failure) {
    if (failure.code === 'STALE_SESSION') return
    error.value = failure.status === 409 ? '這場聚會剛有變動，已更新清單，請重新確認。' : failure.message || '儲存失敗，請再試一次。'
    if (failure.status === 409) await props.store.refreshDetail(item.id).catch(() => {})
  } finally {
    saving.value = false
  }
}
</script>

<template lang="pug">
header.meetup-head
  h2 約在這裡聚會
  button.meetup-close(type="button" aria-label="關閉聚會" @click="emit('close')") ×
.meetup-body.meetup-attach
  p.meetup-attach-place
    strong {{ place.name || '已選位置' }}
    span(v-if="place.address") {{ place.address }}
  button.meetup-secondary.meetup-new-here(type="button" :disabled="saving" @click="emit('create')") ＋ 建立新聚會
  template(v-if="waiting.length")
    h3.meetup-subtitle 或補到地點待定的聚會
    .meetup-attach-list(role="group" aria-label="地點待定的聚會")
      button(v-for="item in waiting" :key="item.id" type="button" :disabled="saving" :aria-pressed="chosenId === item.id" :class="{ active: chosenId === item.id }" @click="chosenId = item.id")
        strong {{ item.purpose || '我們的聚會' }}
        span {{ formatRange(item.start_at, item.end_at, item.timezone, now) }}
  p.meetup-hint(v-else) 目前沒有地點待定的聚會。
  p.meetup-error(v-if="error" role="alert") {{ error }}
  .meetup-actions(v-if="waiting.length")
    button.meetup-secondary(type="button" :disabled="saving" @click="emit('close')") 取消
    button.meetup-primary(type="button" :disabled="saving || !chosen" @click="confirm") {{ saving ? '儲存中…' : '確認補上地點' }}
</template>

<style lang="sass">
.meetup-attach-place
  display: grid
  gap: 2px
  margin: 0 0 14px
  font-size: var(--egm-text-14)
  overflow-wrap: anywhere

.meetup-attach-place span
  color: var(--egm-muted)
  font-size: var(--egm-text-12)

.meetup-new-here
  width: 100%
  margin-bottom: 18px
  border: 1px dashed var(--egm-coral)
  color: #b23c25

.meetup-attach-list
  display: grid
  gap: 8px

.meetup-attach-list button
  min-height: 54px
  display: grid
  gap: 2px
  padding: 9px 12px
  border: 1px solid #cfd6d1
  border-radius: 13px
  background: white
  color: inherit
  text-align: left
  cursor: pointer

.meetup-attach-list button.active
  border-color: var(--egm-green-800)
  background: var(--egm-green-100)

.meetup-attach-list span
  font-size: var(--egm-text-12)
</style>
