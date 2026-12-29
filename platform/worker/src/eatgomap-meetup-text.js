import { toLocal } from './eatgomap-meetup-time.js'

// 站內通知、推播與行事曆共用的文字。不含備註內容，避免顯示在鎖定畫面。
const NAMES = { 1: 'Tako', 2: 'Julie' }
const RESPONSES = { going: '可以參加', pending: '待確認', declined: '無法參加' }
const FIELDS = { time: '時間', place: '地點', purpose: '目的', note: '備註' }
const ZONES = {
  'Asia/Taipei': '台灣', 'Asia/Tokyo': '日本', 'Asia/Seoul': '韓國', 'Asia/Hong_Kong': '香港', 'Asia/Bangkok': '泰國', 'Asia/Singapore': '新加坡'
}
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']
export const DEFAULT_TITLE = '我們的聚會'

export function meetupTimeText(startAt, timezone) {
  const local = toLocal(startAt, timezone)
  const [year, month, day] = local.slice(0, 10).split('-').map(Number)
  const zone = ZONES[timezone] || timezone.split('/').at(-1).replaceAll('_', ' ') + ' '
  return `${month}/${day} 週${WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]} ${local.slice(11)} ${zone}時間`
}

function list(names) {
  return names.length > 1 ? `${names.slice(0, -1).join('、')}與${names.at(-1)}` : names[0]
}

export function notificationText({ type, actor_id, payload }, now) {
  const name = NAMES[actor_id] || '對方'
  const titles = {
    created: () => `${name} 約了新的聚會`,
    rescheduled: () => `${name} 更改了聚會時間`,
    place_changed: () => payload.place_name === '' && !payload.has_place ? `${name} 清除了聚會地點` : `${name} 更改了聚會地點`,
    details_changed: () => `${name} 更新了聚會${list((payload.changes || []).map(field => FIELDS[field]))}`,
    responded: () => `${name} 將參加意願從${RESPONSES[payload.from]}改為${RESPONSES[payload.to]}`,
    cancelled: () => `${name} 已取消聚會`,
    reminder: () => {
      const minutes = Math.ceil((payload.start_at - now) / 60000)
      return minutes > 0 && minutes <= 30 ? `聚會 ${minutes} 分鐘後開始` : '聚會行前提醒'
    }
  }
  return {
    title: titles[type]?.() || '聚會有更新',
    body: [meetupTimeText(payload.start_at, payload.timezone), payload.purpose || payload.place_name || DEFAULT_TITLE].join(' · ')
  }
}
