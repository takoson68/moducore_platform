<script setup>
import { ref } from 'vue'

const props = defineProps({ store: { type: Object, required: true } })
defineEmits(['close'])
const passcode = ref('')
const error = ref('')
const sending = ref(false)

async function submit() {
  if (sending.value || !passcode.value) return
  sending.value = true
  error.value = ''
  try {
    await props.store.verify(passcode.value)
  } catch (failure) {
    error.value = failure.message || '暫時無法驗證，請稍後再試。'
  } finally {
    sending.value = false
    passcode.value = ''
  }
}
</script>

<template lang="pug">
form.meetup-state(@submit.prevent="submit")
  button.meetup-close(type="button" aria-label="關閉聚會" @click="$emit('close')") ×
  h2 輸入共用通行碼
  p 聚會只給你們兩人看。這台裝置輸入一次即可，換人登入也不用重輸。
  input.meetup-input(v-model="passcode" type="password" autocomplete="current-password" maxlength="128" aria-label="共用通行碼" placeholder="共用通行碼")
  p.meetup-error(v-if="error" role="alert") {{ error }}
  button.meetup-primary(type="submit" :disabled="sending || !passcode") {{ sending ? '確認中…' : '確認' }}
</template>
