<script setup>
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { deleteCheckInPhoto, fetchCheckInPhotos } from '../api/photoUploadApi.js'

const props = defineProps({ checkInId: { type: [Number, String], required: true }, canDelete: Boolean })
const emit = defineEmits(['count'])
const strip = ref(null)
const viewer = ref(null)
const opened = ref(false)
const photos = ref([])
const index = ref(0)
const current = computed(() => photos.value[index.value])
const busy = ref(false)
const error = ref('')
const lifetime = new AbortController()
let observer
let retried = false
let startX

onMounted(() => {
  if (!window.IntersectionObserver) return void load()
  observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return
    observer.disconnect()
    load()
  })
  observer.observe(strip.value)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  lifetime.abort()
  viewer.value?.close()
})

async function load(retry = false) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  retried = retry
  try {
    const rows = await fetchCheckInPhotos(props.checkInId, lifetime.signal)
    if (lifetime.signal.aborted) return
    const selected = current.value?.id
    photos.value = rows
    index.value = Math.max(0, rows.findIndex(row => row.id === selected))
    if (!rows.length) viewer.value.close()
    emit('count', rows.length)
  } catch {
    error.value = '照片讀取失敗'
  } finally {
    busy.value = false
  }
}

function imageFailed(event) {
  if (busy.value || !photos.value.some(row => [row.display, row.thumbnail].includes(event.target.src))) return
  if (retried) error.value = '照片暫時無法顯示'
  else load(true)
}

async function show(position) {
  if (busy.value) return
  const switching = viewer.value.open
  index.value = (position + photos.value.length) % photos.value.length
  if (current.value.expires <= Date.now() + 5000) await load()
  if (!switching && current.value && !lifetime.signal.aborted && !viewer.value.open) {
    opened.value = true
    viewer.value.showModal()
  }
}

function swipe(event) {
  const dx = event.changedTouches[0].clientX - startX
  if (photos.value.length > 1 && Math.abs(dx) > 45) show(index.value - Math.sign(dx))
}

async function remove() {
  if (!props.canDelete || busy.value || !confirm('確定刪除這張照片？刪除後無法復原。')) return
  busy.value = true
  error.value = ''
  try {
    await deleteCheckInPhoto(props.checkInId, current.value.id)
    if (lifetime.signal.aborted) return
    photos.value.splice(index.value, 1)
    if (!photos.value.length) viewer.value.close()
    index.value = Math.max(0, Math.min(index.value, photos.value.length - 1))
    emit('count', photos.value.length)
  } catch {
    error.value = '無法確認刪除結果，請重新讀取'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div ref="strip" class="photo-strip">
    <button v-for="(photo, i) in photos" :key="photo.id" type="button" :disabled="busy" @click="show(i)">
      <img :src="photo.thumbnail" :alt="'放大打卡照片 ' + (i + 1)" referrerpolicy="no-referrer" @error="imageFailed">
    </button>
    <small v-if="!photos.length && !error" role="status">照片載入中…</small>
    <button v-if="error" type="button" @click="load()">{{ error }} · 重試</button>
  </div>
  <Teleport to="body">
    <dialog ref="viewer" @close="opened = false" aria-label="打卡照片" @keydown.left.prevent="show(index - 1)" @keydown.right.prevent="show(index + 1)" @click.self="viewer.close()">
      <template v-if="current">
        <div class="bar">
          <span aria-live="polite">{{ index + 1 }} / {{ photos.length }}</span>
          <button type="button" autofocus aria-label="關閉照片" @click="viewer.close()">✕</button>
        </div>
        <img v-if="opened" :src="current.display" :alt="'打卡照片 ' + (index + 1)" referrerpolicy="no-referrer"
          @error="imageFailed" @touchstart="startX = $event.touches[0].clientX" @touchend="swipe">
        <div class="bar">
          <button v-if="photos.length > 1" type="button" :disabled="busy" @click="show(index - 1)">‹ 上一張</button>
          <button v-if="canDelete" type="button" class="remove" :disabled="busy" @click="remove">刪除照片</button>
          <button v-if="photos.length > 1" type="button" :disabled="busy" @click="show(index + 1)">下一張 ›</button>
        </div>
        <button v-if="error" type="button" @click="load()">{{ error }} · 重試</button>
      </template>
    </dialog>
  </Teleport>
</template>

<style scoped>
.photo-strip { display:flex; flex-wrap:wrap; gap:6px; margin-top:10px; }
button { border:0; padding:0; background:none; color:inherit; font:inherit; cursor:pointer; }
.photo-strip button:has(img) { width:min(30%, 96px); aspect-ratio:1; }
.photo-strip img { display:block; width:100%; height:100%; object-fit:cover; border-radius:10px; }
dialog { margin:auto; padding:10px; border:0; border-radius:16px; width:min(92vw, 960px); background:#112222; color:white; text-align:center; }
dialog::backdrop { background:#061011e6; }
dialog img { display:block; width:100%; height:calc(85dvh - 144px); object-fit:contain; }
.bar { display:flex; align-items:center; justify-content:space-between; padding:4px; }
dialog button { padding:0 10px; min-height:44px; min-width:44px; border-radius:22px; background:#ffffff18; font-size:14px; }
dialog .remove { color:#ffb5a9; margin:auto; }
</style>
