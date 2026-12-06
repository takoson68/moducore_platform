<script setup>
import manIcon from '../assets/man-icon.svg'
import womanIcon from '../assets/woman-icon.svg'

defineProps({
  memberId: { type: String, required: true }
})
</script>

<template lang="pug">
img.member-avatar-image(
  :src="memberId === 'female' ? womanIcon : manIcon"
  alt=""
  aria-hidden="true"
)
</template>
