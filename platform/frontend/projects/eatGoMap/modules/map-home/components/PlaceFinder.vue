<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import world from '@/world.js'
import { getPartnerToken } from '../api/partnerApi.js'
import { guessPlaceName } from '../placeGuess.js'

// finder 由地圖頁提供 Google 搜尋；places 為完整收藏清單。
const props = defineProps({
  item: { type: Object, required: true },
  linked: { type: Array, required: true },
  places: { type: Array, required: true },
  placesReady: Boolean,
  finder: { type: Object, required: true },
  finderReady: Boolean,
  category: { type: String, default: 'food' }
})
const emit = defineEmits(['close', 'show'])
const links = world.store('eatGoMapWebLinkStore')
const favorites = world.store('eatGoMapFavoriteStore')
const extras = world.store('eatGoMapPlaceExtrasStore')

const query = ref(guessPlaceName(props.item))
const results = ref([])
const searching = ref(false)
const searchMessage = ref('')
const chosen = ref(null)
const pickedCategory = ref(props.category)
// 觀望（4）以外都視為想吃。
const want = ref(props.item.intent_level !== 4)
const busy = ref('')
const error = ref('')
const done = ref(null)
const summary = computed(() => [props.item.note, props.item.preview_description].filter(Boolean).join('\n'))

const savedPlace = result => props.places.find(place => place.google_place_id === result.id)
const isLinked = placeId => props.item.places?.some(row => row.place_id === placeId)
const chosenSaved = computed(() => chosen.value && savedPlace(chosen.value))

let closed = false
let timer
let version = 0
onMounted(() => { if (props.finderReady) void search() })
onUnmounted(() => {
  closed = true
  window.clearTimeout(timer)
  props.finder.reset()
})
watch(() => props.finderReady, ready => { if (ready) void search() })

function searchLater() {
  window.clearTimeout(timer)
  timer = window.setTimeout(search, 350)
}

async function search() {
  window.clearTimeout(timer)
  const current = ++version
  const input = query.value.trim()
  chosen.value = null
  error.value = ''
  searchMessage.value = ''
  results.value = []
  searching.value = input.length >= 2 && props.finderReady
  if (!searching.value) return
  try {
    const found = await props.finder.search(input)
    if (current !== version || closed) return
    results.value = found
    if (!found.length) searchMessage.value = '找不到符合的店家，試試只輸入店名，或加上地區。'
  } catch {
    if (current === version) searchMessage.value = '搜尋暫時無法使用，請稍後再試。'
  } finally {
    if (current === version) searching.value = false
  }
}

function choose(result) {
  if (busy.value) return
  chosen.value = result
  error.value = ''
  done.value = null
}

async function submit() {
  if (busy.value || !chosen.value || !props.placesReady) return
  const result = chosen.value
  const token = getPartnerToken()
  // 處理期間換人時不得以新會員繼續寫入。
  const guard = () => { if (token !== getPartnerToken()) throw new Error('登入身分已變更，請重新整理頁面。') }
  let place = savedPlace(result)
  // 上一次已完成收藏、只差後續步驟時，仍保留新店探索的選擇。
  const markWanted = want.value && (!place || result.created)
  busy.value = 'add'
  error.value = ''
  let finished = place && !result.created ? '' : place ? '店家已加入收藏，但' : ''
  try {
    if (!place) {
      const details = await props.finder.details(result.prediction)
      guard()
      place = await favorites.addFavorite({ placeId: result.id, category: pickedCategory.value, kind: 'search', ...details })
      result.created = true
      finished = '店家已加入收藏，但'
      guard()
    }
    if (!isLinked(place.id)) await links.linkPlace(props.item.id, place.id)
    let note = ''
    if (markWanted) {
      finished = '店家已加入地圖，但'
      guard()
      try { await extras.setMark(place.id, 'want', true) }
      catch (cause) {
        if (cause.code !== 'ALREADY_RATED') throw cause
        note = '你已評分過這家店，因此沒有加入新店探索。'
      }
    }
    if (closed) return
    done.value = { id: place.id, name: result.name, note }
    chosen.value = null
    results.value = []
    query.value = ''
    version++
  } catch (cause) {
    if (!closed) error.value = `${finished}${finished ? '後續步驟未完成：' : ''}${cause.message || '請稍後再試。'}`
  } finally {
    busy.value = ''
  }
}

async function unlink(place) {
  if (busy.value) return
  busy.value = `unlink-${place.id}`
  error.value = ''
  try {
    await links.unlinkPlace(props.item.id, place.id)
    if (done.value?.id === place.id) done.value = null
  } catch (cause) { error.value = cause.message }
  finally { busy.value = '' }
}
</script>

<template lang="pug">
.web-sheet-backdrop(@click="emit('close')")
section.web-sheet.web-finder(role="dialog" aria-modal="true" aria-label="加入地圖")
  span.web-sheet-grabber(aria-hidden="true")
  header
    strong 加入地圖
    button(type="button" aria-label="關閉" @click="emit('close')") ×
  .web-finder-source
    strong {{ item.title || item.url }}
    p(v-if="summary") {{ summary }}
  ul.web-finder-linked(v-if="linked.length" aria-label="已加入的店家")
    li(v-for="place in linked" :key="place.id")
      span {{ place.name }}
      button(type="button" @click="emit('show', place.id)") 在地圖上看
      button.quiet(type="button" :disabled="Boolean(busy)" :aria-label="'取消連結 ' + place.name" @click="unlink(place)") 取消連結
  p.web-finder-done(v-if="done" role="status") 已加入「{{ done.name }}」。{{ done.note }}文章提到其他店時，可以繼續搜尋。
  label {{ linked.length ? '再加一家店' : '找到文章裡的店' }}
    input(v-model="query" type="search" maxlength="100" placeholder="輸入店名，可以加上地區" enterkeyhint="search" :disabled="Boolean(busy)" @input="searchLater" @keydown.enter.prevent="search")
  p(v-if="!finderReady" role="status") 正在準備 Google 搜尋…
  p(v-else-if="searching" role="status") 搜尋中…
  p(v-else-if="searchMessage" role="status") {{ searchMessage }}
  ol.web-finder-results(v-if="results.length")
    li(v-for="result in results" :key="result.id")
      button(type="button" :class="{ selected: chosen?.id === result.id }" :aria-pressed="chosen?.id === result.id" :disabled="Boolean(busy)" @click="choose(result)")
        strong {{ result.name }}
        span.web-finder-saved(v-if="savedPlace(result)") 已收藏
        small {{ result.address }}
      .web-finder-options(v-if="chosen?.id === result.id")
        template(v-if="!chosenSaved || result.created")
          .web-finder-category(role="group" aria-label="收藏分類")
            button(type="button" :class="{ selected: pickedCategory === 'food' }" :aria-pressed="pickedCategory === 'food'" :disabled="Boolean(busy || result.created)" @click="pickedCategory = 'food'") 美食
            button(type="button" :class="{ selected: pickedCategory === 'attraction' }" :aria-pressed="pickedCategory === 'attraction'" :disabled="Boolean(busy || result.created)" @click="pickedCategory = 'attraction'") 景點
          label.web-finder-want
            input(v-model="want" type="checkbox" :disabled="Boolean(busy)")
            span 加入我的新店探索
        p(v-if="!placesReady" role="status") 正在讀取收藏清單，完成後就能加入。
        button.web-finder-submit(type="button" :disabled="Boolean(busy) || !placesReady || Boolean(chosenSaved && !result.created && isLinked(chosenSaved.id))" @click="submit")
          | {{ busy === 'add' ? '處理中…' : result.created ? '完成剩下的步驟' : !chosenSaved ? '加入地圖收藏' : isLinked(chosenSaved.id) ? '這篇文章已加入' : '連結這篇文章' }}
  p.web-error(v-if="error" role="alert") {{ error }}
  small.web-finder-credit(v-if="results.length") 沒有要找的店？在店名後面加上地區再試。搜尋結果來自 Google Maps
</template>

<style lang="sass">
.web-finder-source
  max-height: 104px
  overflow-y: auto
  padding: 10px 12px
  border-radius: 12px
  background: var(--wc-soft)
  color: var(--wc-ink)
  font-size: var(--egm-text-13)
  line-height: 1.5
  overflow-wrap: anywhere

.web-finder-source p
  margin: 4px 0 0
  color: var(--wc-muted)
  font-size: var(--egm-text-12)
  white-space: pre-line

.web-finder-linked, .web-finder-results
  display: grid
  gap: 8px
  margin: 12px 0 0
  padding: 0
  list-style: none

.web-finder-linked li
  display: flex
  flex-wrap: wrap
  align-items: center
  gap: 6px 8px

.web-finder-linked span
  flex: 1 1 120px
  min-width: 0
  font-size: var(--egm-text-14)
  font-weight: 700
  overflow-wrap: anywhere

.web-finder-linked button
  min-height: 36px
  padding: 0 12px
  border: 1px solid #c4d8cf
  border-radius: 999px
  background: var(--wc-soft)
  color: #35675f
  font-size: var(--egm-text-12)
  font-weight: 700

.web-finder-linked button.quiet
  border-color: transparent
  background: transparent
  color: var(--wc-muted)

.web-sheet > p.web-finder-done
  padding: 10px 12px
  border-radius: 12px
  background: #e4f3ea
  color: #24614d

.web-finder-results li > button
  display: grid
  grid-template-columns: minmax(0, 1fr) auto
  gap: 2px 8px
  width: 100%
  min-height: 48px
  padding: 9px 12px
  border: 1px solid #d6ddd8
  border-radius: 12px
  background: #fff
  color: var(--wc-ink)
  text-align: left
  overflow-wrap: anywhere

.web-finder-results li > button.selected
  border-color: #35675f
  box-shadow: 0 0 0 2px #35675f33

.web-finder-results strong
  font-size: var(--egm-text-14)

.web-finder-results small
  grid-column: 1 / -1
  color: var(--wc-muted)
  font-size: var(--egm-text-12)

.web-finder-saved
  color: #35675f
  font-size: var(--egm-text-12)
  font-weight: 700

.web-finder-options
  display: grid
  gap: 10px
  padding: 10px 4px 4px

.web-finder-options p
  margin: 0
  color: var(--wc-muted)
  font-size: var(--egm-text-12)

.web-finder-category
  display: grid
  grid-template-columns: 1fr 1fr
  gap: 8px

.web-finder-category button
  min-height: 40px
  border: 1px solid #d6ddd8
  border-radius: 12px
  background: #fff
  color: var(--wc-ink)
  font-weight: 700

.web-finder-category button.selected
  border-color: #35675f
  background: var(--wc-soft)

.web-sheet .web-finder-want
  display: flex
  align-items: center
  gap: 8px
  min-height: 36px
  margin: 0
  font-size: var(--egm-text-14)

.web-sheet .web-finder-want input
  width: 20px
  min-height: 20px
  height: 20px

.web-finder-submit
  min-height: 46px
  border: 0
  border-radius: 14px
  background: #28504e
  color: #fff
  font-size: var(--egm-text-15)
  font-weight: 800

.web-finder button:disabled
  opacity: .6

.web-finder-credit
  display: block
  margin-top: 10px
  color: var(--wc-faint)
  font-size: var(--egm-text-11)
</style>
