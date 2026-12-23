<script setup>
import { computed, ref } from 'vue'
import world from '@/world.js'
import { memberFor } from './members.js'
import man from './man-icon.svg'
import woman from './woman-icon.svg'
import neutral from './neutral.svg'

const props = defineProps({ user: Object, memberId: String })
const avatars = world.hasStore('eatGoMapAvatarStore') ? world.store('eatGoMapAvatarStore') : null
const member = computed(() => memberFor(props.user, props.memberId))
const fallback = computed(() => !member.value ? neutral : member.value.id === 'female' ? woman : man)
const failed = ref('')
const photo = computed(() => {
  if (String(props.user?.id).startsWith('mock-')) return ''
  const url = avatars?.state.entries[member.value?.userId]?.url
  return url && url !== failed.value ? url : ''
})
</script>

<template>
  <img class="member-avatar-image" :class="{ 'avatar-photo': photo }" :src="photo || fallback" alt="" aria-hidden="true" @error="failed = photo">
</template>

<style scoped>
img.avatar-photo { border-radius: 50%; object-fit: cover; }
</style>
