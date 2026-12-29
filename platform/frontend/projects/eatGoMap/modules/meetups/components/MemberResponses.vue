<script setup>
import MemberAvatar from '../../../components/MemberAvatar.vue'
import { eatGoMapMembers } from '../../../components/members.js'

defineProps({ responses: { type: Object, required: true }, compact: Boolean })
const LABELS = { going: '可以參加', pending: '待確認', declined: '無法參加' }
const MARKS = { going: '✓', pending: '?', declined: '×' }
</script>

<template lang="pug">
ul.meetup-members(:class="{ compact }" aria-label="雙方參加意願")
  li(v-for="member in eatGoMapMembers" :key="member.id")
    MemberAvatar(:user="{ id: member.userId }")
    strong {{ member.label }}
    span.meetup-response(:class="responses[member.userId]")
      span(aria-hidden="true") {{ MARKS[responses[member.userId]] }}
      |  {{ LABELS[responses[member.userId]] }}
</template>

<style lang="sass">
.meetup-members
  margin: 0
  padding: 0
  list-style: none

.meetup-members li
  display: flex
  align-items: center
  gap: 9px
  min-height: 52px
  padding: 8px 12px

.meetup-members .member-avatar-image
  width: 32px
  height: 32px

.meetup-members strong
  flex: 1
  font-size: var(--egm-text-13)

.meetup-response
  padding: 4px 10px
  border-radius: 9px
  font-size: var(--egm-text-12)
  font-weight: 800

.meetup-response.going
  background: #2f7d6b
  color: white

.meetup-response.pending
  background: var(--meetup-sand)
  color: #7d5a13

.meetup-response.declined
  background: #ece9e3
  color: #57615d

.meetup-members.compact
  display: flex
  flex-wrap: wrap
  gap: 4px 14px

.meetup-members.compact li
  min-height: 0
  gap: 5px
  padding: 0

.meetup-members.compact .member-avatar-image
  width: 26px
  height: 26px

.meetup-members.compact strong
  font-size: var(--egm-text-12)

.meetup-members.compact .meetup-response
  padding: 2px 7px
  font-size: var(--egm-text-11)
</style>
