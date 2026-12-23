<script setup>
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import MemberAvatar from '../../../components/MemberAvatar.vue'
import { avatarCrop, decodeAvatar, encodeAvatar, paintAvatar } from '../avatarPreparation.js'
import { getPartnerToken } from '../api/partnerApi.js'

const props = defineProps({ member: Object, avatars: Object })
const emit = defineEmits(['reselect'])
const dialog = ref(null)
const file = ref(null)
const canvas = ref(null)
const image = shallowRef(null)
const zoom = ref(1)
const x = ref(0)
const y = ref(0)
const busy = ref(false)
const message = ref('')
const notice = ref('')
const ready = ref(false)
const version = ref(0)
const entry = computed(() => props.avatars.state.entries[props.member.userId])
const crop = computed(() => image.value && avatarCrop(image.value.width, image.value.height, zoom.value, x.value, y.value))
let token
let generation = 0
const pointers = new Map()

watch([crop, canvas], () => {
  if (canvas.value && crop.value) paintAvatar(canvas.value, image.value, crop.value, Math.min(480, crop.value.size))
}, { flush: 'post' })

function reset() {
  x.value = y.value = 0
  zoom.value = 1
  pointers.clear()
}

function dispose() {
  generation++
  image.value?.close()
  image.value = null
  ready.value = busy.value = false
  message.value = ''
  reset()
  window.removeEventListener('storage', checkMember)
}
onBeforeUnmount(dispose)

function checkMember() {
  if (getPartnerToken() === token) return true
  dialog.value?.close()
  return false
}

async function open() {
  notice.value = ''
  token = getPartnerToken()
  window.addEventListener('storage', checkMember)
  dialog.value.showModal()
  await sync()
}

async function sync() {
  const run = ++generation
  busy.value = true
  await props.avatars.refresh()
  if (run !== generation || !checkMember()) return
  busy.value = false
  const state = props.avatars.state
  ready.value = !state.error && state.viewer === props.member.userId
  version.value = entry.value?.version ?? 0
  if (!ready.value) message.value = state.error || '請重新選擇會員後再編輯。'
  else message.value = ''
}

async function pick(event) {
  const selected = event.target.files[0]
  event.target.value = ''
  if (!selected || !ready.value || busy.value) return
  const run = ++generation
  busy.value = true
  message.value = ''
  try {
    const decoded = await decodeAvatar(selected)
    if (run !== generation || !checkMember()) { decoded.close(); return }
    image.value?.close()
    image.value = decoded
    reset()
  } catch (error) {
    if (run === generation) message.value = error.message
  } finally { if (run === generation) busy.value = false }
}

function move(event) {
  const old = pointers.get(event.pointerId)
  if (!old || busy.value || !crop.value) return
  pointers.set(event.pointerId, event)
  if (pointers.size === 2) {
    const other = [...pointers.values()].find(p => p.pointerId !== event.pointerId)
    const distance = p => Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY)
    zoom.value = Math.max(1, Math.min(4, zoom.value * distance(event) / Math.max(1, distance(old))))
    return
  }
  const { left, top, size } = crop.value
  const { width, height } = image.value
  const scale = size / event.currentTarget.clientWidth
  const clamp = (pos, length, delta) => (Math.min(length-size, Math.max(0, pos - delta * scale)) - (length-size)/2) / Math.min(width,height)
  x.value = clamp(left, width, event.clientX - old.clientX)
  y.value = clamp(top, height, event.clientY - old.clientY)
}

async function save(remove) {
  if (busy.value || !ready.value || !checkMember()) return
  if (remove && !confirm('確定將 ' + props.member.label + ' 的頭像恢復成預設圖？')) return
  const run = ++generation
  busy.value = true
  message.value = ''
  try {
    const blob = remove ? null : await encodeAvatar(image.value, crop.value)
    if (run !== generation || !checkMember()) return
    await props.avatars.save(props.member.userId, version.value, blob)
    if (run !== generation) return
    notice.value = remove ? '已恢復預設頭像' : '已更新頭像'
    dialog.value.close()
  } catch (error) {
    if (run !== generation) return
    await sync()
    if (ready.value) message.value = error.message + ' 請確認目前頭像後再試。'
  } finally { if (run === generation) busy.value = false }
}
</script>

<template>
  <div class="edit-entry">
    <button type="button" class="edit" @click="open">編輯 {{ member.label }} 的頭像</button>
    <div role="status">{{ notice }}</div>
    <dialog ref="dialog" aria-label="編輯頭像" @close="!dialog.open && dispose()" @cancel="busy && $event.preventDefault()">
      <header><strong>{{ member.label }} 的頭像</strong><button type="button" :disabled="busy" @click="dialog.close()">取消</button></header>
      <canvas v-if="image" ref="canvas" aria-label="裁切預覽，拖曳可移動照片"
        @pointerdown="$event.target.setPointerCapture($event.pointerId); pointers.set($event.pointerId, $event)"
        @pointermove="move" @lostpointercapture="pointers.delete($event.pointerId)" />
      <MemberAvatar v-else class="portrait" :member-id="member.id" />
      <div v-if="image" class="zoom">
        <input v-model.number="zoom" type="range" min="1" max="4" step=".01" aria-label="縮放照片" :disabled="busy">
        <button type="button" :disabled="busy" @click="reset">重設</button>
      </div>
      <small>{{ image ? '拖曳調整位置，也可以雙指縮放' : '自動置中裁切，壓縮至 500 KB 以內' }}</small>
      <div v-if="busy" role="status">處理中…</div>
      <div v-if="message" class="warning" role="alert">{{ message }}</div>
      <input ref="file" hidden type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" @change="pick">
      <template v-if="ready">
        <button type="button" :disabled="busy" :class="{ primary: !image }" @click="file.click()">{{ image ? '重新選擇' : '選擇照片' }}</button>
        <button v-if="image" type="button" class="primary" :disabled="busy" @click="save(false)">儲存頭像</button>
        <button v-else-if="entry?.present" type="button" :disabled="busy" @click="save(true)">恢復預設頭像</button>
      </template>
      <template v-else-if="!busy">
        <button type="button" class="primary" @click="sync">重新讀取</button>
        <button v-if="!avatars.state.viewer" type="button" @click="dialog.close(); emit('reselect')">重新登入 {{ member.label }}</button>
      </template>
    </dialog>
  </div>
</template>

<style scoped>
.edit-entry { margin-top: 10px; font-size: 14px; color: #246662; }
button { padding: 10px 16px; min-height: 44px; font: inherit; font-weight: 700; border: none; color: #225d59; border-radius: 24px; background: transparent; cursor: pointer; }
button:disabled { opacity: .55; }
.edit { background: #e1f0ed; }
dialog { margin: auto; width: min(360px, 92vw); max-height: 92dvh; padding: 18px; border: 0; border-radius: 24px; color: #183937; background: #fffcf8; box-shadow: 0 18px 50px #14373733; text-align: center; }
dialog[open] { display: grid; gap: 10px; }
dialog::backdrop { background: #102e2db3; }
header,.zoom { display:flex; justify-content:space-between; align-items:center; }
header { font-size: 18px; }
header button { padding-right: 4px; font-size: 14px; }
canvas,.portrait { width:min(56vw, 220px, 36dvh); height:auto; aspect-ratio:1; border-radius:50%; object-fit:cover; justify-self:center; background:#e8f1ef; box-shadow: 0 0 0 4px white,0 4px 18px #154e4a22; }
canvas { touch-action:none; cursor:grab; }
.zoom input { flex:1; min-width:0; accent-color:#246662; }
.primary { background:#266864; color:white; }
small { color:#587370; font-size:13px; }
.warning { color:#a53428; }
</style>
