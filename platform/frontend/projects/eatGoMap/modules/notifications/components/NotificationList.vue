<script setup>
import { onMounted } from 'vue'
import world from '@/world.js'

const store = world.store('eatGoMapNotificationStore')
function ago(time) {
  const minutes = Math.floor((Date.now() - time) / 60000)
  if (minutes < 1) return '剛剛'
  if (minutes < 60) return `${minutes} 分鐘前`
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} 小時前`
  const days = Math.floor(minutes / 1440)
  return days === 1 ? '昨天' : days < 7 ? `${days} 天前` : new Intl.DateTimeFormat('zh-TW', { month: 'numeric', day: 'numeric' }).format(time)
}
onMounted(() => store.load())
</script>

<template lang="pug">
.notice-filter(role="group" aria-label="通知篩選")
  button(type="button" :aria-pressed="!store.state.onlyUnread" @click="store.filter(false)") 全部
  button(type="button" :aria-pressed="store.state.onlyUnread" @click="store.filter(true)") 未讀{{ store.state.unread ? ` ${store.state.unread}` : '' }}
p.notice-empty(v-if="store.state.status === 'error'" role="alert")
  | {{ store.state.error }}
  button(type="button" @click="store.load()") 重試
p.notice-empty(v-else-if="!store.state.items.length" role="status") {{ store.state.status === 'ready' ? '目前沒有新通知。' : '正在讀取通知…' }}
ul.notice-list
  li(v-for="item in store.state.items" :key="item.id")
    button(type="button" :class="{ unread: !item.read }" @click="store.open(item)")
      span.notice-dot(v-if="!item.read" role="img" aria-label="未讀")
      span.notice-text
        strong {{ item.title }}
        span {{ item.body }}
      time {{ ago(item.created_at) }}
button.notice-more(v-if="store.state.cursor" type="button" @click="store.load(true)") 載入更多
</template>

<style lang="sass">
.notice-filter
  display: flex
  gap: 8px
  margin-bottom: 10px

.notice-filter button, .notice-more
  min-height: 38px
  padding: 4px 16px
  border: 1px solid #cfd6d1
  border-radius: 99px
  background: white
  color: var(--egm-green-900)
  font-size: var(--egm-text-12)
  font-weight: 700
  cursor: pointer

.notice-filter button[aria-pressed="true"]
  border-color: transparent
  background: var(--egm-green-100)

.notice-more
  width: 100%
  margin-top: 12px

.notice-empty
  padding: 24px 0
  color: var(--egm-muted)
  font-size: var(--egm-text-13)
  text-align: center

.notice-empty button
  margin-left: 8px
  border: 0
  background: none
  color: #b23c25
  text-decoration: underline
  cursor: pointer

.notice-list
  margin: 0
  padding: 0
  list-style: none

.notice-list button
  position: relative
  width: 100%
  min-height: 58px
  display: flex
  align-items: flex-start
  gap: 10px
  padding: 11px 2px 11px 16px
  border: 0
  border-bottom: 1px solid #e6e0d6
  background: none
  color: var(--egm-ink)
  text-align: left
  cursor: pointer

.notice-dot
  position: absolute
  top: 19px
  left: 1px
  width: 8px
  height: 8px
  border-radius: 50%
  background: #d95332

.notice-text
  flex: 1
  min-width: 0
  display: grid
  gap: 3px
  overflow-wrap: anywhere

.notice-text strong
  font-size: var(--egm-text-13)
  font-weight: 500

.notice-list .unread strong
  font-weight: 800

.notice-text span, .notice-list time
  color: var(--egm-muted)
  font-size: var(--egm-text-11)
  line-height: 1.5

.notice-list time
  flex: none
</style>
