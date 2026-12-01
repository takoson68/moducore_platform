//- src/app/uiRegistry.js
//- 用於註冊與取得 UI 插槽內容 跨元件用
import { ref } from 'vue'

const slotMap = new Map()
export const uiRegistryVersion = ref(0)

export function registerUISlot(slotName, descriptor) {
  if (!slotName || !descriptor) return
  if (!slotMap.has(slotName)) {
    slotMap.set(slotName, [])
  }
  slotMap.get(slotName).push(descriptor)
  uiRegistryVersion.value += 1
}

export function getUISlots(slotName) {
  return slotMap.get(slotName) || []
}

export function clearUISlots() {
  if (slotMap.size === 0) return
  slotMap.clear()
  uiRegistryVersion.value += 1
}
