<script setup>
import world from '@/world.js'
import CoverThumbnail from './CoverThumbnail.vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { transferPhoto } from '../api/photoUploadApi.js'
import { preparePhoto } from '../photoPreparation.js'

const props = defineProps({ kind: String, targetId: Number, verified: Boolean, limit: { type: Number, required: true }, label: { type: String, required: true } })
const input = ref(null)
const rows = ref([])
const notice = ref('')
const sending = ref(false)
const favorites = world.store('eatGoMapFavoriteStore')
const isCover = computed(() => props.kind === 'place')
const cover = computed(() => favorites.state.covers[props.targetId])
const confirming = ref(false)
const coverError = ref('')
const loadingCover = ref(false)

async function checkCover() {
  if (!props.verified || !isCover.value || loadingCover.value) return
  coverError.value = ''
  loadingCover.value = true
  try {
    await favorites.refreshCover(props.targetId)
  } catch {
    coverError.value = '無法確認目前的主圖，請稍後更新。'
  } finally {
    loadingCover.value = false
  }
}
watch(() => props.verified, verified => {
  if (verified && isCover.value && cover.value === undefined) void checkCover()
}, { immediate: true })

async function removeCover() {
  if (!props.verified || !cover.value || sending.value || !window.confirm('確定刪除這個地點的共用主圖？兩位成員都會失去這張照片，刪除後無法復原。')) return
  sending.value = true
  coverError.value = ''
  notice.value = ''
  try {
    await favorites.changeCover(props.targetId, 'delete')
    notice.value = '已刪除地點主圖。'
  } catch (error) {
    coverError.value = error.message
  } finally {
    sending.value = false
  }
}

let nextId = 0
let running = false

function remove(row) {
  row.controller.abort()
  row.transfer?.abort()
  if (row.url) URL.revokeObjectURL(row.url)
  rows.value = rows.value.filter(item => item.id !== row.id)
  notice.value = ''
}

onBeforeUnmount(() => {
  for (const row of rows.value) remove(row)
})

// 追加選圖也沿用同一個佇列，避免同時解碼多張手機原圖。
async function processQueue() {
  if (running) return
  running = true
  try {
    for (let row; (row = rows.value.find(item => item.file));) {
      const { signal } = row.controller
      row.status = '處理中…'
      try {
        const result = await preparePhoto(row.file, signal)
        if (signal.aborted) continue
        row.result = result
        row.url = URL.createObjectURL(result.thumbnail)
        row.status = ''
      } catch (error) {
        if (!signal.aborted) row.error = error.message
      } finally {
        row.file = null
      }
    }
  } finally {
    running = false
  }
}

function select(event) {
  const files = Array.from(event.target.files)
  event.target.value = ''
  const remaining = props.limit - rows.value.length
  notice.value = files.length > remaining ? '最多 ' + props.limit + ' 張，超出的照片未加入。' : ''
  for (const file of files.slice(0, remaining)) {
    rows.value.push({ id: ++nextId, file, name: file.name, controller: new AbortController(), status: '等待處理' })
  }
  void processQueue()
}

async function upload(row) {
  if (!props.verified || !props.targetId || !row.result || row.receipt || sending.value) return
  if (isCover.value && (cover.value === undefined || coverError.value || loadingCover.value)) return
  if (isCover.value && cover.value && !window.confirm('確定更換共用主圖？新主圖儲存成功後會永久刪除原圖。')) return
  sending.value = true
  notice.value = ''
  row.transfer = new AbortController()
  row.message = '正在申請上傳…'
  row.failed = false
  row.percent = 0
  try {
    row.receipt = await transferPhoto({
      kind: props.kind, id: props.targetId, photo: row.result, signal: row.transfer.signal,
      onProgress(version, percent) {
        row.percent = percent
        row.message = (version === 'display' ? '顯示圖' : '縮圖') + '上傳中 ' + percent + '%'
      }
    })
    if (isCover.value) {
      row.transfer.signal.throwIfAborted()
      confirming.value = true
      row.message = '正在確認地點主圖…'
      await favorites.changeCover(props.targetId, 'save', row.receipt.upload_id)
      remove(row)
      notice.value = '已儲存地點主圖。'
    } else {
      row.message = '兩版已傳至 R2，尚未儲存。'
    }
  } catch (error) {
    row.failed = true
    row.message = row.transfer.signal.aborted ? '已取消，未儲存。' : error.message
    if (confirming.value) {
      coverError.value = error.message
      row.message = ''
      row.receipt = null
    }
  } finally {
    confirming.value = false
    row.transfer = null
    sending.value = false
  }
}

function describe({ width, height, file_size }) {
  return width + ' × ' + height + ' · ' + (file_size / 1000).toFixed(1) + ' KB'
}
</script>

<template>
  <section class="photo-picker" :aria-label="label">
    <header>
      <strong>{{ label }} {{ rows.length }}/{{ limit }}</strong>
      <input ref="input" hidden type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" :multiple="limit > 1" @change="select">
      <button type="button" :disabled="rows.length >= limit || sending" @click="input.click()">＋ 選照片</button>
    </header>
    <template v-if="isCover">
      <div v-if="cover" class="current">
        <div class="preview"><CoverThumbnail :place-id="targetId" /></div>
        <button type="button" :disabled="!verified || sending || loadingCover || !!coverError" @click="removeCover">刪除主圖</button>
      </div>
      <p v-if="coverError" role="alert">{{ coverError }} <button type="button" :disabled="!verified || loadingCover" @click="checkCover">更新主圖</button></p>
      <p v-else-if="loadingCover || cover === undefined">正在確認目前的主圖…</p>
      <p v-else>{{ cover ? '選好照片後按「更換主圖」，原圖會保留至儲存成功。' : '尚無主圖。選好照片後按「新增主圖」，兩位成員都能看到。' }}</p>
    </template>
    <p v-else-if="targetId">選圖只在本機預覽。直傳測試會將兩份圖片送到 R2，不會建立打卡照片紀錄。移除只清除預覽。</p>
    <p v-else>僅本機預覽，不會上傳或儲存。離開後清除。</p>
    <p v-if="notice" role="alert">{{ notice }}</p>
    <div aria-live="polite">
      <div v-for="row in rows" :key="row.id" class="photo-row">
        <img v-if="row.url" :src="row.url" :alt="row.name">
        <div>
          <span v-if="row.error" role="alert">{{ row.error }}</span>
          <template v-else-if="row.result">
            <strong>JPEG</strong>
            <span>顯示圖 {{ describe(row.result.metadata.display) }}</span>
            <span>縮圖 {{ describe(row.result.metadata.thumbnail) }}</span>
          </template>
          <span v-else>{{ row.name }} · {{ row.status }}</span>
        </div>
        <button v-if="row.transfer" :disabled="confirming" type="button" @click="row.transfer.abort()">取消</button>
        <button v-else type="button" :aria-label="'移除 ' + row.name" @click="remove(row)">移除</button>
        <div v-if="targetId && row.result" class="transfer">
          <span v-if="row.message" :role="row.failed ? 'alert' : 'status'">{{ row.message }}</span>
          <progress v-if="row.transfer" :value="row.percent" max="100" aria-label="上傳進度"></progress>
          <button v-else-if="!row.receipt" type="button" :disabled="!verified || sending || (isCover && (cover === undefined || loadingCover || !!coverError))" @click="upload(row)">
            {{ !verified ? '等待登入確認' : isCover ? (cover ? '更換主圖' : '新增主圖') : row.failed ? '重新申請並直傳' : '直傳 R2 測試' }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.photo-picker { margin: 6px 0 12px; padding: 10px; border-radius: 14px; background: #f2f7f6; color: #234d4c; font-size: 14px; }
.preview { width: 60%; height: 108px; border-radius: 10px; overflow: hidden; }
.current { margin: 8px 0; }
header, .current, .photo-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
p, span { display: block; font-size: 12px; line-height: 1.6; margin: 0; overflow-wrap: anywhere; }
[role="alert"] { color: #a53219; }
button { flex: none; color: #205958; border: 1px solid #b8d4d1; background: white; border-radius: 18px; min-height: 36px; padding: 0 10px; font-weight: 600; cursor: pointer; }
button:disabled { opacity: .5; }
.photo-row { flex-wrap: wrap; margin-top: 8px; border-top: 1px solid #d8e6e3; padding-top: 8px; }
.photo-row div { flex: 1; min-width: 0; }
.photo-row .transfer { flex: 0 0 100%; display: grid; gap: 4px; }
progress { width: 100%; accent-color: #205958; }
img { width: 24%; max-width: 76px; aspect-ratio: 1; object-fit: contain; border-radius: 8px; }
</style>
