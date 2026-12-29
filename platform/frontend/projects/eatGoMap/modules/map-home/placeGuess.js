// 從文章文字猜測店名，只用來預填搜尋字。沒有把握時回傳空字串，由使用者輸入。
const MARKER = /[📍🏠🏡🏪📌]|店名\s*[:：]|店家\s*[:：]/gu
const SOCIAL = /threads|instagram|facebook|\u8106|次觀看|個心情|\bviews\b|\breactions\b/i
const LIST = /\d+\s*\+?\s*(?:家|間|選|處)|[幾數多]間|懶人包|攻略|指南|清單|地圖|總整理|精選/
const REGION = '台北|臺北|新北|桃園|新竹|台中|臺中|台南|臺南|高雄|宜蘭|日本|大阪|京都|神戶|奈良|東京|福岡|梅田|難波|心齋橋|道頓堀|中山'
const REGION_ONLY = new RegExp(`^(?:${REGION})(?:[都府市縣區站]|車站)?$`)
const GENERIC = /食記|遊記|美食|推薦|開箱|日記|必吃|旅遊/
// 地址由縣市或行政區開始，至少帶有路、街、丁目或番地，避免把「大阪難波1號店」當成地址。
const ADDRESS = /(?:〒?\d{3}-?\d{0,4}\s*)?[\u4e00-\u9fff]{1,4}[市縣府都道区區][^\s]*(?:[路街段巷町丁]|\d+-\d+).*$/u
// 摘要常在地址中途截斷，縣市接著行政區時也視為地址。
const CUT_ADDRESS = /(?:^|\s)[\u4e00-\u9fff]{2,3}[市縣府][\u4e00-\u9fff]{1,3}[區区市].*$/u

const tidy = value => value.replace(/["“”'」』]+$/u, '').replace(/^[\s:：\-–—|｜]+|[\s\-–—|｜]+$/gu, '').replace(/\s+/g, ' ')

function usable(name) {
  return name.length >= 2 && name.length <= 40 && !REGION_ONLY.test(name) && /[\p{L}]/u.test(name)
}

function nameFrom(text) {
  const line = text.split(/[\n🗺⏰🚇☎📞🕐💰🔍🔶#，。！!？?~～]|\s[-–—]\s/u)[0].replace(ADDRESS, '').replace(CUT_ADDRESS, '')
  const words = []
  for (const word of tidy(line.replace(/[｜|]/g, ' ')).split(' ')) {
    // 店名之後常直接接描述句。
    if (words.length && /[的了在是]/.test(word)) break
    words.push(word)
  }
  const name = tidy(words.join(' '))
  return usable(name) ? name : ''
}

function markedNames(text) {
  const names = []
  const marks = [...text.matchAll(MARKER)]
  marks.forEach((mark, index) => {
    const start = mark.index + mark[0].length
    let name = nameFrom(text.slice(start, marks[index + 1]?.index))
    if (!name) {
      // 標記後只有地址時，店名多半寫在標記前一段。
      const after = text.slice(start, marks[index + 1]?.index)
      const before = text.slice(marks[index - 1]?.index ?? 0, mark.index).split(/\n|\s[-–—]\s/).at(-1)
      if (index === 0 && (ADDRESS.test(after) || CUT_ADDRESS.test(after)) && tidy(before).length <= 20 && !/[，。！!？?]/.test(before)) name = nameFrom(before)
    }
    if (name) names.push(name)
  })
  return names
}

function titleName(title) {
  if (!title || SOCIAL.test(title)) return ''
  const text = title.replace(/\s*@.*$/, '').replace(/^\s*【[^】]*】/, '')
  // 沒有任何分隔的標題多半是一句話或使用者自己的註記。
  if (text === title && !/[｜|（(：:]/.test(text)) return ''
  for (const part of text.split(/[｜|。！!？?，,：:]|\s[-–—]\s/)) {
    const branch = part.match(/[（(]([^）)]{1,16}(?<!專門|專賣)店)[）)]/)?.[1] || ''
    const name = tidy(part.replace(/[（(].*$/, ''))
    if (usable(name) && !GENERIC.test(name)) return tidy(`${name} ${branch}`)
  }
  return ''
}

export function guessPlaceName(item = {}) {
  const titles = [item.preview_title, item.title, item.manual_title].filter(Boolean)
  if (titles.some(title => !SOCIAL.test(title) && LIST.test(title))) return ''
  const names = new Map()
  for (const text of [...titles, item.note, item.preview_description].filter(Boolean)) {
    for (const name of markedNames(text)) {
      const key = name.replace(/\s/g, '').toLocaleLowerCase()
      // 同一家店在標題與摘要各寫一次，或其中一處被截斷時只算一家。
      const same = [...names.keys()].find(other => other.startsWith(key) || key.startsWith(other))
      if (!same) names.set(key, name)
    }
  }
  if (names.size) return names.size === 1 ? [...names.values()][0] : ''
  return titles.map(titleName).find(Boolean) || ''
}
