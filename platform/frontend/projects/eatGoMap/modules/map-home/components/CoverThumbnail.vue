<script setup>
import { computed, ref, watch } from 'vue'
import world from '@/world.js'

const props = defineProps({ placeId: { type: Number, required: true }, fallback: String })
const favorites = world.store('eatGoMapFavoriteStore')
const cover = computed(() => favorites.state.covers[props.placeId])
const failed = ref('')
const url = computed(() => cover.value?.thumbnail_url)
const source = computed(() => url.value && failed.value !== url.value ? url.value : props.fallback)
let refreshed = false

function failedImage() {
  if (!url.value || source.value === props.fallback) return
  failed.value = url.value
  if (refreshed) return
  refreshed = true
  void favorites.refreshCover(props.placeId).catch(() => {})
}

watch(() => props.placeId, () => { refreshed = false; failed.value = '' })
watch(cover, value => {
  if (Date.parse(value?.url_expires_at) <= Date.now()) failedImage()
}, { immediate: true })
</script>

<template>
  <img v-if="source" :src="source" alt="" referrerpolicy="no-referrer" :class="{ 'place-cover': source !== fallback }" @error="failedImage">
  <span v-else>縮圖暫時無法顯示</span>
</template>

<style scoped>
img.place-cover { width: 100%; height: 100%; object-fit: cover; border-radius: inherit; }
</style>
