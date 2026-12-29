<script setup>
import { computed } from 'vue'
import world from '@/world.js'

const store = world.store('eatGoMapNotificationStore')
const push = computed(() => store.state.push)
const NOTES = {
  loading: '正在確認這台裝置的狀態…',
  unavailable: '推播服務尚未設定，仍可在聚會清單查看通知。',
  unsupported: '這個瀏覽器不支援推播，仍可在聚會清單查看通知。',
  install: '請用 Safari 點「分享 → 加入主畫面」，再從主畫面圖示開啟並設定。',
  denied: '通知已被封鎖，請到系統的通知設定允許 EatGoMap。',
  off: '聚會異動與開始前 30 分鐘會通知你。',
  on: '這台裝置會收到聚會通知。',
  error: '暫時無法確認推播狀態。'
}
</script>

<template lang="pug">
section.member-extra(aria-label="通知設定")
  span.member-extra-title 通知設定
  p.member-extra-note(v-if="!store.state.viewer") 請先開啟地圖上的「聚會」並輸入共用通行碼。
  template(v-else)
    p.member-extra-note {{ NOTES[push.phase] }}
    .member-extra-actions
      button(v-if="push.phase === 'off'" type="button" :disabled="Boolean(push.busy)" @click="store.changePush('enable')") {{ push.busy ? '設定中…' : '開啟推播通知' }}
      template(v-else-if="push.phase === 'on'")
        button(type="button" :disabled="Boolean(push.busy)" @click="store.changePush('test')") {{ push.busy === 'test' ? '發送中…' : '發送測試通知' }}
        button(type="button" :disabled="Boolean(push.busy)" @click="store.changePush('disable')") {{ push.busy === 'disable' ? '停用中…' : '停用此裝置' }}
      button(v-else-if="['error', 'denied'].includes(push.phase)" type="button" @click="store.loadPush()") 重新檢查
    p.member-extra-note(v-if="push.message" role="status") {{ push.message }}
</template>
