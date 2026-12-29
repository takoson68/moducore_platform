<script setup>
import { computed, onMounted, ref } from 'vue'
import { matchPlaces, placeFrom } from '../meetupPlace.js'

const props = defineProps({ places: { type: Array, required: true }, load: { type: Function, required: true } })
const emit = defineEmits(['choose', 'cancel'])
const keyword = ref('')
const found = computed(() => matchPlaces(props.places, keyword.value))
const limit = ref(50)
const status = ref('loading')
async function reload() {
  status.value = 'loading'
  status.value = await props.load().catch(() => false) ? 'ready' : 'error'
}
onMounted(reload)
</script>

<template lang="pug">
.meetup-favorites(role="dialog" aria-label="從收藏選擇地點" @keydown.esc.stop="emit('cancel')")
  header.meetup-head
    button.meetup-back(type="button" aria-label="返回聚會表單" @click="emit('cancel')") ‹
    h2 從收藏選擇
  .meetup-favorite-search
    input.meetup-input(v-model="keyword" type="search" aria-label="搜尋全部收藏" placeholder="搜尋店名或地址")
  p.meetup-hint.meetup-favorite-status(v-if="status !== 'ready'" role="status")
    | {{ status === 'loading' ? '正在讀取全部收藏…' : '全部收藏尚未更新，清單可能不完整。' }}
    button.meetup-retry(v-if="status === 'error'" type="button" @click="reload") 重試
  ul.meetup-body
    li(v-for="place in found.slice(0, limit)" :key="place.favoriteId")
      button(type="button" @click="emit('choose', placeFrom(place))")
        strong {{ place.name }}
        span {{ place.address || '地址尚未取得' }}
        span(v-if="!place.coordinates") 沒有座標，不會顯示在地圖上
    li.meetup-hint(v-if="!found.length && status !== 'loading'") {{ places.length ? '找不到符合的收藏。' : '目前沒有可選的收藏，可改從地圖選擇。' }}
    li(v-if="found.length > limit")
      button(type="button" @click="limit += 50") 顯示更多
</template>

<style lang="sass">
.meetup-favorites
  position: absolute
  z-index: 4
  inset: 0
  display: flex
  flex-direction: column
  background: #fffdf9

.meetup-favorite-search
  flex: none
  padding: 0 16px 8px

.meetup-favorite-status
  margin: 0 16px 6px

.meetup-favorites ul
  margin: 0
  list-style: none

.meetup-favorites li button
  width: 100%
  min-height: 52px
  display: grid
  gap: 2px
  padding: 9px 4px
  border: 0
  border-bottom: 1px solid var(--meetup-line)
  background: none
  color: inherit
  text-align: left
  overflow-wrap: anywhere
  cursor: pointer

.meetup-favorites li strong
  font-size: var(--egm-text-13)

.meetup-favorites li span
  color: var(--egm-muted)
  font-size: var(--egm-text-12)
</style>
