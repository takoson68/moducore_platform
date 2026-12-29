import { toLocal } from './meetupTime.js'
import { placeLabel } from './meetupPlace.js'

const SVG = 'http://www.w3.org/2000/svg'
function shape(tag, attributes, parent) {
  const node = document.createElementNS(SVG, tag)
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value)
  parent.append(node)
  return node
}

export function markerLabel(items) {
  const [year, month, day] = toLocal(items[0].start_at, items[0].timezone).slice(0, 10).split('-').map(Number)
  const prefix = year === new Date().getFullYear() ? '' : `${year}/`
  return { date: `${prefix}${month}/${day}${items.length > 1 ? ` 等 ${items.length} 場` : ''}`, name: placeLabel(items[0].place) }
}

// 文字一律以 textContent 寫入，地名由使用者輸入。
export function markerContent(items, past = false) {
  const root = document.createElement('div')
  root.className = `meetup-pin${past ? ' past' : ''}`
  if (items) {
    const label = markerLabel(items)
    const bubble = document.createElement('span')
    bubble.className = 'meetup-pin-label'
    const date = document.createElement('strong')
    date.textContent = label.date
    const name = document.createElement('span')
    name.textContent = label.name
    bubble.append(date, name)
    root.append(bubble)
  }
  const svg = shape('svg', { viewBox: '0 0 44 54', width: 44, height: 54, 'aria-hidden': 'true' }, root)
  shape('path', { d: 'M22 52C17 43 4 34 4 21a18 18 0 0 1 36 0c0 13-13 22-18 31Z', class: 'meetup-pin-body' }, svg)
  shape('path', { d: 'M13 15h18v15H13ZM17 12v5M27 12v5M13 19h18', class: 'meetup-pin-line' }, svg)
  shape('path', { d: 'M22 28s-4-2.3-4-4.6a2 2 0 0 1 4-.6 2 2 0 0 1 4 .6c0 2.3-4 4.6-4 4.6Z', class: 'meetup-pin-heart' }, svg)
  return root
}
