<script setup>
import { onMounted, ref } from 'vue'
import world from '@/world.js'
import { importFavoritePlaces } from '../api/favoritesApi.js'

const emit = defineEmits(['uploaded'])

const busy = ref(true)
const feedback = ref('')
onMounted(async () => {
  try {
    await world.iDB.recoverBackup()
  } catch (error) {
    feedback.value = error.message
  } finally {
    busy.value = false
  }
})

async function upload() {
  if (busy.value) return
  busy.value = true
  feedback.value = ''
  try {
    const places = await world.iDB.captureData()
    if (!places.length) {
      feedback.value = '目前沒有可上傳的收藏。'
      return
    }
    if (new Blob([JSON.stringify(places)]).size > 16 * 1024 * 1024) throw new Error('收藏資料超過 16 MiB 上限。')
    if (!window.confirm(`確定上傳 ${places.length} 筆收藏資料？`)) return
    await importFavoritePlaces(places)
    feedback.value = '收藏資料已上傳。'
    emit('uploaded')
  } catch (error) {
    feedback.value = error.message || '收藏上傳失敗。'
  } finally {
    busy.value = false
  }
}
</script>

<template lang="pug">
button.favorite-upload(type="button" aria-label="上傳收藏" title="上傳收藏" :disabled="busy" @click="upload")
  svg(viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true")
    path(d="M12 19V5m-6 6 6-6 6 6")
p.favorite-upload-feedback(v-if="feedback" role="status") {{ feedback }}
</template>

<style lang="sass">
.favorite-upload
  display: inline-grid
  place-items: center
  align-self: center
  width: 44px
  height: 44px
  padding: 0
  box-sizing: border-box
  border: 3px solid transparent
  border-radius: 50%
  background: #e58a69 padding-box
  color: white
  cursor: pointer

  &:disabled
    opacity: .6

.favorite-upload-feedback
  flex-basis: 100%
  margin: 4px 0
  font-size: 13px
</style>
