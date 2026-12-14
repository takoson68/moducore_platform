<script setup>
import { computed } from 'vue'
import { RouterLink, useRouter } from 'vue-router'

defineProps({ favoriteCount: { type: Number, default: 0 } })

const router = useRouter()
const items = computed(() => router.getRoutes()
  .flatMap(route => (Array.isArray(route.meta?.nav) ? route.meta.nav : [])
    .filter(entry => entry.area === 'bottom')
    .map(entry => ({ path: route.path, label: entry.label, icon: entry.icon || '', showCount: entry.showCount === true, order: entry.order || 0 })))
  .sort((a, b) => a.order - b.order))
</script>

<template lang="pug">
//- 只依已註冊路由的 meta.nav 呈現；未註冊的模組不會出現，欄數隨項目數調整。
nav.project-bottom-nav(aria-label="主要導覽" :style="{ gridTemplateColumns: `repeat(${items.length || 1}, minmax(0, 1fr))` }")
  RouterLink.project-nav-item(v-for="item in items" :key="item.path" :to="item.path")
    svg.project-nav-icon(v-if="item.icon === 'map'" viewBox="0 0 24 24" aria-hidden="true")
      path(d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z")
      circle(cx="12" cy="10" r="2.5")
    svg.project-nav-icon(v-else-if="item.icon === 'bookmark'" viewBox="0 0 24 24" aria-hidden="true")
      path(d="M6 4h12v17l-6-4-6 4Z")
    svg.project-nav-icon(v-else-if="item.icon === 'trophy'" viewBox="0 0 24 24" aria-hidden="true")
      path(d="M8 4h8v5a4 4 0 0 1-8 0Z")
      path(d="M8 6H5a3 3 0 0 0 3 4m8-4h3a3 3 0 0 1-3 4M12 13v4m-4 3h8")
    svg.project-nav-icon(v-else-if="item.icon === 'journal'" viewBox="0 0 24 24" aria-hidden="true")
      rect(x="5" y="3" width="14" height="18" rx="2")
      path(d="M9 8h6m-6 4h6m-6 4h3")
    span {{ item.label }}
    span.project-nav-count(v-if="item.showCount && favoriteCount") {{ favoriteCount }}
</template>

<style lang="sass">
.project-bottom-nav
  position: absolute
  z-index: 100
  left: 6%
  right: 6%
  bottom: max(24px, calc(env(safe-area-inset-bottom) + 8px))
  height: 52px
  display: grid
  justify-items: center
  padding: 5px 10px
  border-radius: 999px
  background: linear-gradient(105deg, #376768, #1c3e3e 65%)
  box-shadow: 0 6px 18px rgba(18, 34, 34, .28)

.project-nav-item
  position: relative
  display: grid
  justify-items: center
  align-content: center
  gap: 1px
  width: min(100%, 94px)
  height: 100%
  border-radius: 999px
  color: white
  text-decoration: none
  font-size: var(--egm-text-11)
  font-weight: 800

.project-nav-item.router-link-exact-active
  background: #dcebe5
  color: #1c3e3e

.project-nav-icon
  width: 19px
  height: 19px
  fill: none
  stroke: currentColor
  stroke-width: 2
  stroke-linecap: round
  stroke-linejoin: round

.project-nav-count
  position: absolute
  top: 3px
  right: calc(50% - 26px)
  min-width: 15px
  padding: 1px 4px
  border-radius: 999px
  // 與飯糰 Marker 同色，呼應美食角色
  background: #e58a69
  color: white
  font-size: var(--egm-text-09)
  font-weight: 800
  line-height: 1.4
</style>
