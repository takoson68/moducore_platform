<script setup>
import { computed, ref, watch } from 'vue'

// 足跡示意圖：依座標投影編號標記並以時間順序直線相連；底圖為裝飾性街道示意，不是真實地圖。
const props = defineProps({
  points: { type: Array, default: () => [] },
  focusId: { type: String, default: null },
  compact: { type: Boolean, default: false },
  label: { type: String, default: '足跡示意圖' }
})

const width = 300
const height = 160
const padding = computed(() => (props.compact ? 22 : 30))
const radius = computed(() => (props.compact ? 10 : 13))

const plotted = computed(() => {
  const points = props.points
  if (!points.length) return []
  const lats = points.map(point => point.latitude)
  const lngs = points.map(point => point.longitude)
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)]
  const pad = padding.value
  return points.map(point => ({
    ...point,
    x: maxLng === minLng ? width / 2 : pad + (point.longitude - minLng) / (maxLng - minLng) * (width - pad * 2),
    y: maxLat === minLat ? height / 2 : height - pad - (point.latitude - minLat) / (maxLat - minLat) * (height - pad * 2)
  }))
})

// SVG 依繪製順序疊放：聚焦點最後繪製，避免被相鄰標記遮住；連線仍依時間順序。
const markers = computed(() => [...plotted.value].sort((a, b) => (a.id === props.focusId) - (b.id === props.focusId)))
const line = computed(() => plotted.value.map(point => `${point.x},${point.y}`).join(' '))

// 點選編號顯示地點名稱（與真實地圖的資訊框一致）；縮圖模式不提供。
const selectedId = ref(null)
const selected = computed(() => plotted.value.find(point => point.id === selectedId.value) || null)
const labelWidth = computed(() => Math.min(200, Math.max(56, (selected.value?.title?.length || 0) * 12 + 22)))
const labelX = computed(() => Math.min(width - labelWidth.value - 4, Math.max(4, (selected.value?.x || 0) - labelWidth.value / 2)))
const labelY = computed(() => ((selected.value?.y || 0) < 44 ? (selected.value?.y || 0) + 18 : (selected.value?.y || 0) - 42))
// select(id)：點選標記時回報該點 id，再點一次取消時回報 null。
const emit = defineEmits(['select'])
watch(() => props.points, () => { selectedId.value = null })
function toggle(point) {
  if (props.compact || !point.title) return
  selectedId.value = selectedId.value === point.id ? null : point.id
  emit('select', selectedId.value)
}
</script>

<template lang="pug">
svg.footprint-map(:viewBox="`0 0 ${width} ${height}`" role="img" :aria-label="label" preserveAspectRatio="xMidYMid meet")
  //- 裝飾底圖延伸到 viewBox 外，容器比例不同時留白區也有街道；標記一律在 viewBox 內完整顯示。
  rect(x="-300" y="-200" width="900" height="560" fill="#eaf2e6")
  path(d="M-310 120 C -200 150, -100 100, -10 132 C 50 112, 96 150, 150 128 S 250 92, 310 106 S 520 140, 610 110" fill="none" stroke="#bfdcec" stroke-width="16")
  g(stroke="#ffffff" stroke-width="5" opacity=".95")
    path(d="M-300 40 H600 M-300 92 H600 M-300 144 H600 M-300 -12 H600 M-116 -200 V360 M-38 -200 V360 M40 -200 V360 M118 -200 V360 M196 -200 V360 M262 -200 V360 M340 -200 V360 M418 -200 V360")
  g(stroke="#ffffff" stroke-width="2" opacity=".8")
    path(d="M-300 18 H600 M-300 66 H600 M-300 116 H600 M-300 170 H600 M-78 -200 V360 M0 -200 V360 M80 -200 V360 M158 -200 V360 M230 -200 V360 M300 -200 V360 M380 -200 V360")
  rect(x="126" y="48" width="62" height="36" rx="6" fill="#d3e8c9")
  polyline(v-if="plotted.length > 1" :points="line" fill="none" stroke="#f0705a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round")
  g(v-for="point in markers" :key="point.id" :style="{ cursor: !compact && point.title ? 'pointer' : 'default' }" @click="toggle(point)")
    title(v-if="point.title") {{ point.number }} {{ point.title }}
    circle(:cx="point.x" :cy="point.y" :r="point.id === focusId ? radius + 6 : radius" :fill="point.id === focusId ? '#0d6961' : '#f0705a'" stroke="white" stroke-width="2.5")
    text(:x="point.x" :y="point.y + 4.5" text-anchor="middle" fill="white" :font-size="compact ? 11 : 13" font-weight="800") {{ point.number }}
    //- 被指定的起點／終點：標記上方加「起」「終」小標。
    g(v-if="point.badge && !compact")
      rect(:x="point.x - 10" :y="point.y - radius - 19" width="20" height="16" rx="5" :fill="point.badgeColor || (point.badge === '起' ? '#0d6961' : '#34403d')" stroke="white" stroke-width="1.5")
      text(:x="point.x" :y="point.y - radius - 7" text-anchor="middle" fill="white" font-size="10.5" font-weight="800") {{ point.badge }}
  g.footprint-label(v-if="selected" @click="selectedId = null; emit('select', null)")
    rect(:x="labelX" :y="labelY" :width="labelWidth" height="24" rx="8" fill="white" stroke="#0d6961" stroke-width="1.5")
    text(:x="labelX + labelWidth / 2" :y="labelY + 16" text-anchor="middle" fill="#0d3f3a" font-size="12" font-weight="800") {{ selected.number }} {{ selected.title }}
</template>

<style lang="sass">
.footprint-map
  display: block
  width: 100%
  height: 100%
</style>
