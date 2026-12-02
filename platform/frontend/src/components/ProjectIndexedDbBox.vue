<script setup>
import { onMounted } from 'vue'
import world from '@/world.js'
import iDB_box from './iDB_box.vue'

const props = defineProps({
  mode: { type: String, default: 'backup', validator: value => ['backup', 'data'].includes(value) },
  url: { type: String, default: '' },
  authorizationToken: { type: String, default: '' },
  restoreDisabled: { type: Boolean, default: false },
  restoreDisabledReason: { type: String, default: '請先完成目前操作再還原。' }
})
const state = world.store('indexedDbBackup').state
const backup = world.iDB

async function run(action) {
  if (state.busy) return
  state.busy = true
  state.status = ''
  state.error = ''
  try { await action() } catch (error) { state.error = error.message } finally { state.busy = false }
}

function upload() {
  return run(async () => {
    const snapshot = props.mode === 'data' ? await backup.captureData() : await backup.captureAll()
    const details = props.mode === 'backup' ? backup.inspectArchive(snapshot) : null
    const size = new Blob([JSON.stringify(snapshot)]).size
    if (size > 16 * 1024 * 1024) throw new Error('整包備份超過 16 MiB 上限。')
    const description = props.mode === 'data' ? '整理後的 Project 資料' : `本專案 ${details.databases.length} 個資料庫`
    if (!window.confirm(`上傳${description}，共 ${Math.ceil(size / 1024)} KB？`)) return
    if (props.mode === 'data') await backup.uploadData(snapshot, props.url, props.authorizationToken)
    else await backup.uploadAll(snapshot, props.url, props.authorizationToken)
    state.status = props.mode === 'data' ? '整理後的 Project 資料已上傳。' : '全部 IndexedDB 資料已上傳。'
  })
}

function list() {
  state.backups = null
  return run(async () => { state.backups = await backup.listBackups(props.url, props.authorizationToken) })
}

function restore(entry) {
  if (props.restoreDisabled) return
  return run(async () => {
    const snapshot = await backup.downloadBackup(entry.id, props.url, props.authorizationToken)
    backup.inspectArchive(snapshot)
    if (!window.confirm('將完整覆蓋本專案的 IndexedDB 資料。請先關閉同一網址的其他分頁並停止即時操作。確定還原？')) return
    await backup.restoreAll(snapshot)
    window.alert('還原完成，頁面將重新載入。')
    window.location.reload()
  })
}

onMounted(() => run(async () => { await backup.recoverBackup() }))
</script>

<template lang="pug">
iDB_box(
  :state="state"
  :upload-only="mode === 'data'"
  :restore-disabled="restoreDisabled"
  :restore-disabled-reason="restoreDisabledReason"
  @upload="upload"
  @list="list"
  @restore="restore"
  @close="state.backups = null"
)
</template>
