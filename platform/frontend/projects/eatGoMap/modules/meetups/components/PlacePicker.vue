<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { placeFrom } from '../meetupPlace.js'
import { markerContent } from '../meetupMarker.js'

const props = defineProps({ host: { type: Object, required: true }, initial: { type: Object, default: null } })
const emit = defineEmits(['choose', 'cancel'])
const candidate = ref(null)
const name = ref('')
// 先前只輸入文字地名時，長按落點沿用該名稱。
const typedName = props.initial && props.initial.latitude === null ? props.initial.name : ''

function offer(place) {
  candidate.value = place
  name.value = place.name || typedName
  const { coordinates } = place
  props.host.setMarkers('meetup-pick', coordinates
    ? [{ id: 'pick', position: coordinates, title: '選擇的位置', key: '', content: () => markerContent(null) }] : [])
}
function choose() {
  emit('choose', placeFrom({ ...candidate.value, name: name.value.trim() }))
}
onMounted(() => {
  props.host.startPicking(offer)
  if (props.initial?.latitude != null) props.host.focus({ lat: props.initial.latitude, lng: props.initial.longitude }, 0)
})
onUnmounted(() => {
  props.host.setMarkers('meetup-pick', [])
  props.host.stopPicking()
})
</script>

<template lang="pug">
.meetup-pick-bar(role="status")
  span 點選店家或地標，或長按地圖選位置
  button(type="button" @click="emit('cancel')") 取消
form.meetup-pick-card(v-if="candidate" @submit.prevent="choose")
  p.meetup-hint(v-if="candidate.loading") 正在讀取地點…
  p.meetup-hint(v-else-if="candidate.failed") 無法取得地點名稱，可自行命名。
  input.meetup-input(v-model="name" maxlength="120" aria-label="地點名稱" placeholder="幫這個位置取名，例如：車站東口")
  p.meetup-hint(v-if="candidate.address") {{ candidate.address }}
  button.meetup-primary(type="submit" :disabled="candidate.loading || !candidate.coordinates") 使用這個地點
</template>

<style lang="sass">
.meetup-pick-bar
  position: absolute
  z-index: 13
  top: 10px
  left: 12px
  right: 12px
  display: flex
  align-items: center
  gap: 10px
  padding: 8px 8px 8px 14px
  border-radius: 16px
  background: var(--egm-green-900)
  color: white
  font-size: var(--egm-text-12)
  font-weight: 700

.meetup-pick-bar span
  flex: 1

.meetup-pick-bar button
  min-height: 38px
  padding: 4px 14px
  border: 0
  border-radius: 11px
  background: rgba(255, 255, 255, .18)
  color: white
  font-weight: 800
  cursor: pointer

.meetup-pick-card
  position: absolute
  z-index: 13
  left: 12px
  right: 12px
  bottom: var(--egm-nav-clearance)
  display: grid
  gap: 8px
  padding: 14px
  border-radius: 18px
  background: #fffdf9
  box-shadow: 0 8px 26px rgba(29, 48, 48, .24)

.meetup-pick-card .meetup-hint
  margin: 0
</style>
