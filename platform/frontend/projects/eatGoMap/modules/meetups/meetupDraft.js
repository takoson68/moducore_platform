import { instantsFor } from './meetupTime.js'

// 表單草稿的純函式。place 保留完整快照，改名時不遺失座標。
export function emptyDraft(timezone) {
  return { startDate: '', startTime: '', startOffset: null, endDate: '', endTime: '', endOffset: null, timezone, purpose: '', note: '', place: null }
}

export function draftFrom(item) {
  const [startDate, startTime] = item.start_local.split('T')
  const [endDate, endTime] = item.end_local ? item.end_local.split('T') : ['', '']
  return {
    startDate, startTime, startOffset: item.start_offset, endDate, endTime, endOffset: item.end_offset,
    timezone: item.timezone, purpose: item.purpose, note: item.note, place: item.place ? { ...item.place } : null
  }
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
export const isDirty = (draft, base) => !same(draft, base)

// 時間的各欄互相關聯，任一欄改過就整組保留。其他欄位各自比較。
const GROUPS = [['startDate', 'startTime', 'startOffset', 'endDate', 'endTime', 'endOffset', 'timezone'], ['purpose'], ['note'], ['place']]
export function mergeDraft(draft, base, latest) {
  const merged = { ...latest }
  for (const group of GROUPS) {
    const pick = source => group.map(field => source[field])
    if (!same(pick(draft), pick(base))) for (const field of group) merged[field] = draft[field]
  }
  return merged
}

function moment(date, time, offset, timezone, label) {
  if (!date || !time) return { error: `請選擇${label}日期與時間。` }
  const local = `${date}T${time.slice(0, 5)}`
  const options = instantsFor(local, timezone)
  if (!options.length) return { error: `當地因夏令時間調整沒有這個${label}時刻，請重新選擇。` }
  if (options.length === 1) return { local, options, instant: options[0].instant }
  const chosen = options.find(option => option.offset === offset)
  return { local, options, instant: chosen?.instant, offset, error: chosen ? '' : `這個${label}時刻會出現兩次，請選擇是哪一個。` }
}

export function readTimes(draft) {
  const start = moment(draft.startDate, draft.startTime, draft.startOffset, draft.timezone, '聚會')
  const end = draft.endDate || draft.endTime ? moment(draft.endDate, draft.endTime, draft.endOffset, draft.timezone, '結束') : null
  if (end && !end.error && !start.error && end.instant <= start.instant) end.error = '結束時間須晚於開始時間。'
  return { start, end, error: start.error || end?.error || '' }
}

export function payloadFrom(draft) {
  const { start, end } = readTimes(draft)
  return {
    start_local: start.local, timezone: draft.timezone, ...(start.options.length > 1 ? { start_offset: draft.startOffset } : {}),
    end_local: end ? end.local : null, ...(end?.options.length > 1 ? { end_offset: draft.endOffset } : {}),
    purpose: draft.purpose.trim(), note: draft.note.trim(), place: draft.place
  }
}
