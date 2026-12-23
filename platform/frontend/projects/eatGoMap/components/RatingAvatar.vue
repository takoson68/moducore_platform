<script setup>
import MemberAvatar from './MemberAvatar.vue'
defineProps({ user: Object, half: Boolean })
</script>
<template>
  <span class="rating-character" :class="{ half }" aria-hidden="true">
    <MemberAvatar v-if="half" class="muted" :user="user" />
    <MemberAvatar class="filled" :user="user" />
  </span>
</template>
<style scoped>
.rating-character { display: inline-grid; flex: none; width: var(--rating-size, 22px); aspect-ratio: 1; }
.rating-character img { grid-area: 1/1; width: 100%; height: 100%; object-fit: contain; }
.muted { filter: grayscale(1); opacity: .3; }
.half .filled { clip-path: inset(0 50% 0 0); }
</style>
