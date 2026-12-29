<script setup>
import { computed } from 'vue'
import world from '@/world.js'

const store = world.store('eatGoMapMeetupStore')
const host = world.hasStore('eatGoMapMapHostStore') ? world.store('eatGoMapMapHostStore') : null
const place = computed(() => host?.state.activePlace)
</script>

<template lang="pug">
button.meetup-here(v-if="place && !host.state.switching" type="button" @click="store.planAt(place)") 約在這裡
</template>

<style lang="sass">
.meetup-here
  padding: 6px 12px
  border: 1px solid #b765b4
  border-radius: 999px
  background: #fbeaf6
  color: #8b3f88
  font-size: var(--egm-text-12)
  font-weight: 800
  cursor: pointer
</style>
