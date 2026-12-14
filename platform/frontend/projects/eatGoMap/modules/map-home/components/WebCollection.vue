<script setup>
import { computed, onMounted, ref } from 'vue'
import world from '@/world.js'

const store = world.store('eatGoMapWebLinkStore')
const url = ref('')
const newTags = ref('')
const tagInput = ref('')
const activeTag = ref('')
const activeLevel = ref(0)
const editing = ref(null)
const draft = ref(null)
const error = ref('')
const previewMessage = ref('')
const busy = ref(false)
const hiddenImages = ref(new Set())
const levels = ['想吃', '超想吃', '一定要吃']

const tagCounts = computed(() => {
  const counts = new Map()
  for (const item of store.state.items) for (const tag of item.tags || []) counts.set(tag, (counts.get(tag) || 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hant'))
})
const filtered = computed(() => store.state.items.filter(item => (!activeTag.value || item.tags.includes(activeTag.value)) && (!activeLevel.value || item.intent_level === activeLevel.value)))
const suggested = computed(() => {
  if (!draft.value) return []
  const words = (draft.value.title + ' ' + draft.value.url).toLocaleLowerCase()
  return tagCounts.value.map(([tag]) => tag).filter(tag => !draft.value.tags.includes(tag) && words.includes(tag.toLocaleLowerCase())).slice(0, 6)
})

onMounted(() => { void store.load() })

async function saveUrl() {
  if (!url.value.trim() || busy.value) return
  busy.value = true
  error.value = ''
  try {
    await store.create({ url: url.value.trim(), title: '', note: '', intent_level: 1, tags: [...new Set(newTags.value.split(/[,，、\n]+/).map(tag => tag.trim().replace(/^#+/, '')).filter(Boolean))].slice(0, 12) })
    url.value = ''
    newTags.value = ''
  } catch (cause) { error.value = cause.message }
  finally { busy.value = false }
}

function edit(item) {
  editing.value = item.id
  draft.value = { id: item.id, url: item.url, title: item.title, note: item.note, preview_image_url: item.preview_image_url, intent_level: item.intent_level, tags: [...item.tags] }
  tagInput.value = ''
  error.value = ''
  previewMessage.value = ''
}

async function refreshPreview() {
  if (!draft.value || busy.value) return
  busy.value = true
  error.value = ''
  previewMessage.value = ''
  try {
    const previousTitle = store.state.items.find(item => item.id === draft.value.id)?.title
    const found = await store.refreshPreview(draft.value.id)
    const updated = store.state.items.find(item => item.id === draft.value.id)
    if (updated) {
      draft.value.preview_image_url = updated.preview_image_url
      if (draft.value.title === previousTitle) draft.value.title = updated.title
    }
    previewMessage.value = found ? '已取得預覽圖。' : '來源網站未提供可擷取的預覽圖，可貼上圖片網址。'
  } catch (cause) { error.value = cause.message }
  finally { busy.value = false }
}

function addTag(value = tagInput.value) {
  const tag = value.trim().replace(/^#+/, '')
  if (tag && tag.length <= 24 && draft.value.tags.length < 12 && !draft.value.tags.some(item => item.toLocaleLowerCase() === tag.toLocaleLowerCase())) draft.value.tags.push(tag)
  tagInput.value = ''
}

async function saveEdit() {
  if (!draft.value || busy.value) return
  if (tagInput.value.trim()) addTag()
  busy.value = true
  error.value = ''
  try {
    await store.update(draft.value.id, { title: draft.value.title, note: draft.value.note, preview_image_url: draft.value.preview_image_url, intent_level: draft.value.intent_level, tags: draft.value.tags })
    editing.value = null
    draft.value = null
  } catch (cause) { error.value = cause.message }
  finally { busy.value = false }
}

async function remove(item) {
  if (!window.confirm('確定移除這筆網路收集？兩位使用者都會看不到。')) return
  try { await store.remove(item.id) } catch (cause) { error.value = cause.message }
}
</script>

<template lang="pug">
.web-collection
  p.web-hint 貼上網路部落格、影片或社群連結，收集想吃的美食與景點。
  form.web-add(@submit.prevent="saveUrl")
    input(v-model="url" type="url" required maxlength="2048" placeholder="貼上網址或文章連結…" aria-label="網路收集網址")
    button(type="submit" :disabled="busy") {{ busy ? '新增中…' : '＋ 新增' }}
  input.web-new-tags(v-model="newTags" placeholder="新增時輸入標籤，以逗號分隔…" aria-label="新增項目的標籤")
  p.web-error(v-if="error" role="alert") {{ error }}
  .web-tags(aria-label="常用標籤篩選")
    button(type="button" :class="{ selected: !activeTag }" @click="activeTag = ''") 全部 ({{ store.state.items.length }})
    button(v-for="[tag, count] in tagCounts" :key="tag" type="button" :class="{ selected: activeTag === tag }" @click="activeTag = activeTag === tag ? '' : tag") \#{{ tag }} ({{ count }})
  .web-tags(aria-label="想吃程度篩選")
    button(type="button" :class="{ selected: !activeLevel }" @click="activeLevel = 0") 全部程度
    button(v-for="(name, index) in levels" :key="name" type="button" :class="{ selected: activeLevel === index + 1 }" @click="activeLevel = index + 1") {{ name }}
  p.web-hint(v-if="store.state.status === 'loading'") 正在載入網路收集…
  p.web-error(v-else-if="store.state.status === 'error'" role="alert") {{ store.state.error }}
  p.web-hint(v-else-if="!filtered.length") {{ activeTag || activeLevel ? '目前沒有符合篩選的項目。' : '還沒有網路收集，貼上第一個連結吧。' }}
  .web-list
    article.web-card(v-for="item in filtered" :key="item.id" :class="{ editing: editing === item.id }")
      img.web-thumb(v-if="item.preview_image_url && !hiddenImages.has(item.id)" :src="item.preview_image_url" alt="" @error="hiddenImages.add(item.id)")
      .web-card-main
        .web-card-top
          span.web-source {{ item.source_label || '網路連結' }}
          button.web-level(type="button" :class="'level-' + item.intent_level" :aria-label="'調整想吃程度，目前' + levels[item.intent_level - 1]" @click="edit(item)") {{ levels[item.intent_level - 1] }} ▾
          button.web-more(type="button" :aria-label="'編輯或移除 ' + (item.title || item.url)" @click="edit(item)") ⋯
        a.web-title(:href="item.url" target="_blank" rel="noopener noreferrer") {{ item.title || item.source_label || item.url }}
        span.web-url {{ item.url }}
        .web-card-bottom
          .web-card-tags
            span(v-for="tag in item.tags" :key="tag") \#{{ tag }}
            button(type="button" @click="edit(item)") ＋ 標籤
          .web-card-actions
            button(type="button" disabled title="下一階段開放") 轉成待吃
            button(type="button" disabled title="下一階段開放") ＋ 轉為地點
  .web-sheet-backdrop(v-if="draft" @click="draft = null; editing = null")
  section.web-sheet(v-if="draft" aria-label="編輯項目與標籤")
    header
      strong 編輯項目與標籤
      button(type="button" aria-label="關閉" @click="draft = null; editing = null") ×
    label 標題
      input(v-model="draft.title" maxlength="255")
    label 備註
      input(v-model="draft.note" maxlength="1000")
    label 預覽圖片網址
      input(v-model="draft.preview_image_url" type="url" maxlength="2048" placeholder="網站無法擷取時可貼上 HTTPS 圖片網址")
    button(type="button" :disabled="busy" @click="refreshPreview") 重新擷取預覽
    p(v-if="previewMessage" role="status") {{ previewMessage }}
    label 想吃程度
      select(v-model.number="draft.intent_level")
        option(v-for="(name, index) in levels" :key="name" :value="index + 1") {{ name }}
    .web-edit-tags
      button(v-for="tag in draft.tags" :key="tag" type="button" @click="draft.tags = draft.tags.filter(item => item !== tag)") \#{{ tag }} ×
      input(v-model="tagInput" maxlength="24" placeholder="輸入新標籤…" aria-label="新增標籤" @keydown.enter.prevent="addTag()")
      button(type="button" @click="addTag()") 新增
    p 常用標籤（依使用次數排序）
    .web-suggestions
      button(v-for="[tag, count] in tagCounts" :key="tag" type="button" @click="addTag(tag)") \#{{ tag }} ({{ count }})
    p(v-if="suggested.length") 智慧推薦標籤
    .web-suggestions
      button(v-for="tag in suggested" :key="tag" type="button" @click="addTag(tag)") \#{{ tag }}
    .web-sheet-actions
      button(type="button" @click="remove(draft); draft = null; editing = null") 移除項目
      button(type="button" :disabled="busy" @click="saveEdit") 完成儲存
</template>

<style lang="sass">
.web-collection
  padding: 12px 14px 100px
  color: #173b39
.web-hint
  padding: 12px
  border-radius: 12px
  background: #e8f2ef
  font-size: var(--egm-text-13)
.web-error
  color: #aa3932
.web-add, .web-tags, .web-card-top, .web-card-bottom, .web-card-tags, .web-card-actions, .web-suggestions, .web-edit-tags, .web-sheet-actions
  display: flex
  gap: 8px
.web-add input
  flex: 1
  min-width: 0
.web-add input, .web-sheet input, .web-sheet select
  padding: 10px
  border: 1px solid #cbd5d0
  border-radius: 10px
.web-new-tags
  width: 100%
  margin-top: 8px
  padding: 10px
  border: 1px solid #cbd5d0
  border-radius: 10px
.web-add button, .web-sheet-actions button:last-child
  border: 0
  border-radius: 10px
  background: #ff6b4e
  color: white
  padding: 10px 16px
.web-tags
  overflow-x: auto
  padding: 14px 0
.web-tags button, .web-card-tags button, .web-card-tags span, .web-suggestions button, .web-edit-tags button
  white-space: nowrap
  border: 1px solid #d7d5cb
  border-radius: 99px
  background: white
  padding: 5px 9px
.web-tags button.selected
  background: #ff6b4e
  color: white
.web-list
  display: grid
  gap: 14px
.web-card
  display: flex
  gap: 12px
  padding: 16px
  border: 1px solid #edeae2
  border-radius: 18px
  background: white
  box-shadow: 0 5px 16px #1233
.web-card.editing
  border-color: #e9b95c
.web-thumb
  width: 82px
  height: 82px
  border-radius: 10px
  object-fit: cover
.web-card-main
  flex: 1
  min-width: 0
.web-card-top
  align-items: center
.web-source
  flex: 1
  font-size: var(--egm-text-12)
.web-level
  border: 0
  border-radius: 99px
  padding: 5px 10px
  color: white
.web-level.level-1
  background: #e6a919
.web-level.level-2
  background: #ff794b
.web-level.level-3
  background: #e94a4e
.web-more
  border: 0
  background: transparent
.web-title
  display: block
  margin: 8px 0 4px
  color: #193432
  font-weight: 800
.web-url
  display: block
  overflow: hidden
  text-overflow: ellipsis
  white-space: nowrap
  font-size: var(--egm-text-12)
.web-card-bottom
  margin-top: 10px
  justify-content: space-between
  flex-wrap: wrap
.web-card-tags, .web-card-actions, .web-suggestions, .web-edit-tags
  flex-wrap: wrap
.web-card-actions button[disabled]
  opacity: .5
.web-sheet-backdrop
  position: fixed
  inset: 0
  z-index: 80
  background: #0005
.web-sheet
  position: fixed
  z-index: 81
  bottom: 0
  left: 0
  right: 0
  max-height: 80dvh
  overflow: auto
  padding: 20px 18px 90px
  border-radius: 22px 22px 0 0
  background: #fffdf8
.web-sheet header
  display: flex
  justify-content: space-between
.web-sheet label
  display: grid
  gap: 5px
  margin: 10px 0
.web-sheet-actions
  justify-content: space-between
  margin-top: 18px
@media (max-width: 560px)
  .web-card
    padding: 12px
  .web-thumb
    width: 64px
    height: 64px
</style>
