<script setup>
import { computed, ref, watch } from 'vue'
import world from '@/world.js'
import * as api from '../api/meetupsApi.js'

const store = world.store('eatGoMapMeetupStore')
const ready = computed(() => store.state.status === 'ready')
const setting = ref(null)
// 訂閱網址只保留在畫面，離開後須重設才能再取得。
const url = ref('')
const busy = ref('')
const message = ref('')
let session = 0

async function run(name, action) {
  if (busy.value) return
  const current = session
  busy.value = name
  message.value = ''
  try {
    const result = await action()
    if (current !== session) return
    setting.value = result
    url.value = result.enabled ? result.url || url.value : ''
  } catch (error) {
    if (current === session) message.value = error.message || '暫時無法設定，請稍後再試。'
  } finally {
    if (current === session) busy.value = ''
  }
}
watch(() => [ready.value, store.state.viewer], ([value]) => {
  session++
  setting.value = null
  url.value = message.value = busy.value = ''
  if (value) void run('load', api.calendarStatus)
}, { immediate: true })

async function copy() {
  try {
    await navigator.clipboard.writeText(url.value)
    message.value = '已複製訂閱網址。'
  } catch { message.value = '無法自動複製，請長按網址選取。' }
}
</script>

<template lang="pug">
section.member-extra(aria-label="行事曆訂閱")
  span.member-extra-title 行事曆訂閱
  p.member-extra-note(v-if="!ready") 請先開啟地圖上的「聚會」並輸入共用通行碼。
  template(v-else-if="setting")
    p.member-extra-note 訂閱後，行事曆會自動更新聚會，更新時間由行事曆決定，可能延遲數小時。
    template(v-if="url")
      p.member-extra-url {{ url }}
      p.member-extra-note 持有此連結的人可讀取訂閱內容，請勿轉傳。網址只顯示這一次。
      .member-extra-actions
        a(:href="url.replace(/^https?:/, 'webcal:')") 訂閱 Apple 行事曆
        button(type="button" @click="copy") 複製訂閱網址
      p.member-extra-note Google 日曆請用電腦版：其他日曆 ＋ → 加入日曆網址，貼上網址。
    .member-extra-actions
      button(type="button" :disabled="Boolean(busy)" @click="run('create', api.createCalendar)") {{ busy === 'create' ? '建立中…' : setting.enabled ? '重設訂閱網址' : '建立訂閱網址' }}
      button(v-if="setting.enabled" type="button" :disabled="Boolean(busy)" @click="run('delete', api.deleteCalendar)") 停用訂閱
    p.member-extra-note(v-if="setting.enabled") 重設或停用後，舊網址立即失效。
    label.member-extra-check
      input(type="checkbox" :checked="setting.include_note" :disabled="Boolean(busy)" @change="run('note', () => api.updateCalendar($event.target.checked))")
      | 在行事曆顯示備註
  p.member-extra-note(v-if="message" role="status") {{ message }}
  .member-extra-actions(v-if="ready && !setting && !busy")
    button(type="button" @click="run('load', api.calendarStatus)") 重試
</template>
