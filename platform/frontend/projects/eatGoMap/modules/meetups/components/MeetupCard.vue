<script setup>
import { countdown, formatRange, zoneLabel } from '../meetupTime.js'
import { placeLabel } from '../meetupPlace.js'
import MemberResponses from './MemberResponses.vue'

defineProps({ item: { type: Object, required: true }, now: { type: Number, required: true }, nearest: Boolean })
defineEmits(['open', 'edit'])
</script>

<template lang="pug">
article.meetup-card(:class="{ nearest, past: item.status !== 'active' }")
  button.meetup-card-main(type="button" @click="$emit('open', item)")
    span.meetup-card-top
      span {{ formatRange(item.start_at, item.end_at, item.timezone, now) }} · {{ zoneLabel(item.timezone) }}
      span.meetup-countdown(v-if="item.status === 'active'") {{ countdown(item, now) }}
      span.meetup-status(v-else :class="item.status") {{ item.status === 'cancelled' ? '已取消' : '已結束' }}
    strong {{ item.purpose || '我們的聚會' }}
    span.meetup-card-place(:class="{ undecided: !item.place }") {{ placeLabel(item.place) }}
    MemberResponses(:responses="item.responses" compact)
  button.meetup-card-edit(v-if="item.status === 'active'" type="button" :aria-label="`編輯 ${item.purpose || '聚會'}`" @click="$emit('edit', item)")
    svg(viewBox="0 0 24 24" aria-hidden="true")
      path(d="m4 20 1-4L16.5 4.5l3 3L8 19Z")
</template>

<style lang="sass">
.meetup-card
  position: relative
  margin-bottom: 12px
  border: 1px solid var(--meetup-line)
  border-radius: 18px
  background: white

.meetup-card.nearest
  border-color: #dfa9da
  background: var(--meetup-pink)

.meetup-card.past
  background: #f8f6f1

.meetup-card-main
  width: 100%
  display: grid
  gap: 7px
  padding: 13px 14px
  border: 0
  border-radius: inherit
  background: none
  color: inherit
  text-align: left
  cursor: pointer

.meetup-card-main > strong
  font-size: var(--egm-text-15)
  overflow-wrap: anywhere

.meetup-card-top
  display: flex
  align-items: flex-start
  justify-content: space-between
  gap: 8px
  font-size: var(--egm-text-12)
  font-weight: 700
  line-height: 1.5

.meetup-status
  flex: none
  padding: 3px 9px
  border-radius: 99px
  background: #e7e4dd
  color: #57615d
  font-size: var(--egm-text-11)
  font-weight: 800

.meetup-status.cancelled
  background: #fdeae5
  color: #9d2f1e

.meetup-card-place
  color: #52605c
  font-size: var(--egm-text-12)
  overflow-wrap: anywhere

.meetup-card-place.undecided
  justify-self: start
  padding: 3px 9px
  border-radius: 8px
  background: var(--meetup-sand)
  color: #7d5a13
  font-weight: 700

.meetup-card .meetup-members
  padding-right: 44px

.meetup-card-edit
  position: absolute
  right: 8px
  bottom: 8px
  width: 40px
  height: 40px
  display: grid
  place-items: center
  padding: 0
  border: 1px solid #ddd8ce
  border-radius: 12px
  background: white
  cursor: pointer

.meetup-card-edit svg
  width: 18px
  height: 18px
  fill: none
  stroke: var(--egm-green-900)
  stroke-width: 1.8
  stroke-linejoin: round
</style>
