<script setup>
import { onMounted } from 'vue'
import { RouterView } from 'vue-router'

// 啟動畫面自頁面開啟起最少顯示的時間（毫秒）。
const SPLASH_MIN_VISIBLE_MS = 800
const SPLASH_FADE_MS = 320

// 啟動畫面由 build-time 注入 index.html；殼層掛載代表畫面已可接手，
// 補足最少顯示時間後淡出移除。只處理視覺，不讀取模組或 Container。
function dismissSplash() {
  const splash = document.getElementById('eatgomap-splash')
  if (!splash) return
  const remaining = Math.max(0, SPLASH_MIN_VISIBLE_MS - performance.now())
  window.setTimeout(() => {
    splash.style.opacity = '0'
    window.setTimeout(() => splash.remove(), SPLASH_FADE_MS)
  }, remaining)
}

onMounted(dismissSplash)
</script>

<template lang="pug">
.eat-go-map-shell
  RouterView
</template>

<style lang="sass">
.eat-go-map-shell
  min-height: 100dvh
  position: relative
</style>
