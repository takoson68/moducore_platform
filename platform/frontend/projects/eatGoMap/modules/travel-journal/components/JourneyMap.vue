<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import world from '@/world.js'
import FootprintMap from './FootprintMap.vue'

// 日誌足跡地圖：地圖能力由 map-canvas 元件模組經 Container 提供，本元件只負責容器與退回。
// 能力缺席、未設定 Key 或載入失敗時，改用 SVG 示意圖，日誌不因地圖能力缺席而故障（INV-04）。
const MAP_CANVAS_STORE = 'eatGoMapMapCanvasStore'

const props = defineProps({
  points: { type: Array, default: () => [] },
  focusId: { type: String, default: null },
  label: { type: String, default: '足跡地圖' }
})
// select(id)：使用者點選地圖上的編號標記時回報該點 id，點空白處回報 null。
const emit = defineEmits(['select'])

const mode = ref(world.hasStore(MAP_CANVAS_STORE) ? 'loading' : 'svg')
const element = ref(null)
const outsideCount = ref(0)
let footprint = null
let unmounted = false

// 預設先框住打卡集中區；離群點仍畫在地圖上，以提示讓使用者一鍵顯示全部。
function render(refit = true, fit = 'core') {
  if (!footprint) return
  const result = footprint.update({ points: props.points, focusId: props.focusId, refit, fit })
  if (refit || props.focusId) outsideCount.value = result?.outsideCount || 0
}

function showAll() {
  render(true, 'all')
}

onMounted(async () => {
  if (mode.value !== 'loading') return
  try {
    const created = await world.store(MAP_CANVAS_STORE).drawFootprint(element.value, { onSelect: id => emit('select', id) })
    if (unmounted) return created.destroy()
    footprint = created
    mode.value = 'google'
    render()
  } catch {
    mode.value = 'svg'
  }
})

watch(() => props.points, () => render(), { deep: true })
watch(() => props.focusId, focusId => render(!focusId))

onBeforeUnmount(() => {
  unmounted = true
  footprint?.destroy()
  footprint = null
})
</script>

<template lang="pug">
.journey-map(:class="`journey-map--${mode}`" :aria-label="label" role="region")
  .journey-map__canvas(v-show="mode !== 'svg'" ref="element")
  FootprintMap(v-if="mode === 'svg'" :points="points" :focus-id="focusId" :label="label" @select="id => emit('select', id)")
  span.journey-map__status(v-if="mode === 'loading'") 地圖載入中…
  button.journey-map__more(v-if="mode === 'google' && outsideCount" type="button" @click="showAll")
    | 還有 {{ outsideCount }} 個打卡點在畫面外 · 顯示全部
</template>

<style lang="sass">
.journey-map
  position: relative
  width: 100%
  height: 100%

.journey-map__canvas
  width: 100%
  height: 100%

.journey-map__more
  position: absolute
  left: 10px
  bottom: 10px
  padding: 7px 11px
  border: 0
  border-radius: 999px
  background: rgba(55, 103, 104, .92)
  color: white
  font-size: var(--egm-text-12)
  font-weight: 700
  box-shadow: 0 2px 8px rgba(0, 0, 0, .25)
  cursor: pointer

.journey-map__status
  position: absolute
  inset: 0
  display: grid
  place-items: center
  background: #edf3f0
  color: #5d7777
  font-size: var(--egm-text-13)
</style>
