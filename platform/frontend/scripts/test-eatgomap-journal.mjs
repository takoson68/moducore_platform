import test from 'node:test'
import assert from 'node:assert/strict'
import { createMockJournalData } from '../projects/eatGoMap/modules/travel-journal/mockData.js'
import { checkInTimestamp, groupCheckInsByLocalDate, selectCheckIns, selectedRoutePoints, toDeviceDateTime, toOffsetIso } from '../projects/eatGoMap/modules/travel-journal/journalTime.js'

const byId = (checkIns, suffix) => checkIns.find(item => item.id === `mock-checkin-${suffix}`)

test('展示樣本可重置、帶 mock 標記且欄位對齊真實 Check-in', () => {
  const first = createMockJournalData()
  first.journals[0].title = '修改'
  assert.equal(createMockJournalData().journals[0].title, '台北週末散步')
  assert.ok(first.checkIns.length >= 20)
  for (const item of first.checkIns) {
    assert.ok(item.mock && item.id.startsWith('mock-'))
    for (const key of ['place_id', 'user', 'visited_date', 'visited_time', 'timezone', 'personal_rating', 'comment', 'place', 'photos']) {
      assert.ok(key in item, `${item.id} 缺少 ${key}`)
    }
  }
  const ids = new Set(first.checkIns.map(item => item.id))
  for (const journal of first.journals) assert.ok(journal.check_in_ids.every(id => ids.has(id)), `${journal.id} 引用不存在的打卡`)
})

test('樣本涵蓋驗證情境：同時間、缺時間、缺座標、23:59 邊界、跨時區', () => {
  const { checkIns } = createMockJournalData()
  const sameTime = checkIns.filter(item => item.visited_date === '2026-12-05' && item.visited_time === '12:00')
  assert.equal(new Set(sameTime.map(item => item.user.id)).size, 2)
  assert.ok(checkIns.some(item => item.visited_time === null))
  assert.ok(checkIns.some(item => item.place.latitude === null))
  assert.ok(checkIns.some(item => item.visited_time === '23:59'))
  assert.ok(checkIns.some(item => item.timezone === 'Asia/Tokyo'))
})

test('合作方 API 回傳到秒的 visited_time 可正確換算與計算補打卡時間', async () => {
  const { midpointTime } = await import('../projects/eatGoMap/modules/travel-journal/supplement.js')
  const item = { visited_date: '2026-12-11', visited_time: '12:35:10', timezone: 'Asia/Taipei' }
  assert.ok(Number.isFinite(checkInTimestamp(item)))
  assert.equal(midpointTime({ visited_time: '12:30:20' }, { visited_time: '12:40:50' }), '12:35')
})

test('時區換算、缺時間與同時間穩定排序', () => {
  const { checkIns } = createMockJournalData()
  assert.equal(checkInTimestamp(byId(checkIns, 'osa-castle')), Date.parse('2026-10-18T09:00:00+09:00'))
  assert.equal(checkInTimestamp(byId(checkIns, 'tpe-xingtian')), Date.parse('2026-12-06T00:00:00+08:00'))
  const items = selectCheckIns(checkIns, '2026-12-05T12:00:00+08:00', '2026-12-05T12:00:00+08:00')
  assert.deepEqual(items.map(item => item.id), ['mock-checkin-tpe-crazymama', 'mock-checkin-tpe-noodle'])
})

test('台北週末使用 18 個收藏地點，並只納入區間內打卡', () => {
  const { checkIns, journals } = createMockJournalData()
  const taipei = journals.find(item => item.id === 'mock-journal-taipei')
  const places = new Set(taipei.check_in_ids.map(id => checkIns.find(item => item.id === id).place.name))
  places.delete('朋友家')
  assert.equal(places.size, 18)
})

test('台北區間只納入區間內打卡，排除前一天與隔天', () => {
  const { checkIns } = createMockJournalData()
  const ids = selectCheckIns(checkIns, '2026-12-05T00:00:00+08:00', '2026-12-06T23:59:00+08:00').map(item => item.id)
  assert.equal(ids[0], 'mock-checkin-tpe-station')
  assert.equal(ids.at(-1), 'mock-checkin-tpe-mcd')
  assert.ok(!ids.includes('mock-checkin-tpe-yongkang'))
  assert.ok(!ids.includes('mock-checkin-tpe-monday'))
  assert.equal(ids.length, 19)
})

test('區間含起點與結束整分鐘，不含下一分鐘', () => {
  const template = createMockJournalData().checkIns[0]
  const entries = [
    { ...template, id: 'start', visited_date: '2026-12-05', visited_time: '10:00', timezone: 'Asia/Taipei' },
    { ...template, id: 'end', visited_date: '2026-12-05', visited_time: '10:01', timezone: 'Asia/Taipei' },
    { ...template, id: 'outside', visited_date: '2026-12-05', visited_time: '10:02', timezone: 'Asia/Taipei' }
  ]
  assert.deepEqual(selectCheckIns(entries, '2026-12-05T10:00:00+08:00', '2026-12-05T10:01:00+08:00').map(item => item.id), ['start', 'end'])
})

test('排除及缺座標後足跡重新編號', () => {
  const { checkIns } = createMockJournalData()
  const ids = ['mock-checkin-tpe-station', 'mock-checkin-tpe-friend', 'mock-checkin-tpe-mcd']
  assert.deepEqual(selectedRoutePoints(checkIns, ids).map(point => [point.id, point.number]), [
    ['mock-checkin-tpe-station', 1], ['mock-checkin-tpe-mcd', 2]
  ])
})

test('跨時區打卡依各自當地日期分組', () => {
  const { checkIns } = createMockJournalData()
  const osaka = selectCheckIns(checkIns, '2026-10-17T00:00:00+09:00', '2026-10-22T23:59:00+09:00')
  const groups = groupCheckInsByLocalDate(osaka)
  assert.deepEqual(Object.keys(groups).sort(), ['2026-10-17', '2026-10-18', '2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22'])
  assert.ok(groups['2026-10-18'].every(item => item.timezone === 'Asia/Tokyo'))
})

test('無效時區安全排除，日誌時間可還原為裝置本地輸入值', () => {
  const entry = createMockJournalData().checkIns[0]
  assert.ok(Number.isNaN(checkInTimestamp({ ...entry, timezone: 'Invalid/Zone' })))
  assert.equal(new Date(toDeviceDateTime('2026-12-05T00:00:00+08:00')).getTime(), Date.parse('2026-12-05T00:00:00+08:00'))
})

test('輸入時間轉為帶偏移 ISO，保留當地日期且可往返', () => {
  const iso = toOffsetIso('2026-12-05T00:00')
  assert.match(iso, /^2026-12-05T00:00:00[+-]\d{2}:\d{2}$/)
  assert.equal(Date.parse(iso), new Date('2026-12-05T00:00').getTime())
  assert.equal(toDeviceDateTime(iso), '2026-12-05T00:00')
  assert.equal(toOffsetIso('不是時間'), '')
})

test('展示照片為模組內 SVG，不連外', () => {
  const { checkIns } = createMockJournalData()
  const photos = checkIns.flatMap(item => item.photos)
  assert.ok(photos.length > 20)
  assert.ok(photos.every(item => item.url.startsWith('data:image/svg+xml') && item.alt))
})

test('資料介面每次回傳獨立的展示資料', async () => {
  const { journalRepository } = await import('../projects/eatGoMap/modules/travel-journal/journalRepository.js')
  assert.equal(journalRepository.source, 'mock')
  const first = journalRepository.listCheckIns()
  first[0].comment = '修改'
  assert.notEqual(journalRepository.listCheckIns()[0].comment, '修改')
  assert.ok(journalRepository.listJournals().every(item => item.mock))
})

test('日誌模組不依賴 map-home 內部、不自行碰 token 或直接呼叫 fetch', async () => {
  const { readdir, readFile } = await import('node:fs/promises')
  const { join } = await import('node:path')
  const root = new URL('../projects/eatGoMap/modules/travel-journal/', import.meta.url).pathname
  const files = []
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) await walk(path)
      else if (/\.(js|vue)$/.test(entry.name)) files.push(path)
    }
  }
  await walk(root)
  assert.ok(files.length > 0)
  for (const file of files) {
    const source = await readFile(file, 'utf8')
    assert.doesNotMatch(source, /map-home/, `${file} 不得引用 map-home`)
    assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB|fetch\(|storageKey|https?:\/\/(?!www\.w3\.org)/, `${file} 不得自行寫入儲存、直接呼叫 fetch 或載入外部資源`)
  }
  const tripsApi = await readFile(join(root, 'tripsApi.js'), 'utf8')
  for (const endpoint of ['/trips', '/check-in-candidates']) assert.match(tripsApi, new RegExp(endpoint.replace('/', '\\/')))
  assert.match(tripsApi, /requestPartner/)
})

test('eatGoMap 模組之間不互相 import；Google Maps 設定只在 map-canvas', async () => {
  const { readdir, readFile } = await import('node:fs/promises')
  const { join } = await import('node:path')
  const modulesRoot = new URL('../projects/eatGoMap/modules/', import.meta.url).pathname
  const moduleNames = (await readdir(modulesRoot, { withFileTypes: true })).filter(entry => entry.isDirectory()).map(entry => entry.name)
  assert.ok(['map-canvas', 'map-home', 'travel-journal'].every(name => moduleNames.includes(name)))
  for (const name of moduleNames) {
    const files = []
    async function walk(dir) {
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name)
        if (entry.isDirectory()) await walk(path)
        else if (/\.(js|vue)$/.test(entry.name)) files.push(path)
      }
    }
    await walk(join(modulesRoot, name))
    for (const file of files) {
      const source = await readFile(file, 'utf8')
      const imports = [...source.matchAll(/(?:import|from)\s*\(?\s*['"]([^'"]+)['"]/g)].map(match => match[1])
      for (const other of moduleNames.filter(item => item !== name)) {
        assert.ok(!imports.some(path => path.includes(`../${other}/`) || path.includes(`/modules/${other}`)), `${file} 不得 import ${other} 模組內部`)
      }
      if (name !== 'map-canvas') {
        assert.doesNotMatch(source, /VITE_GOOGLE_MAPS|maps\.googleapis\.com/, `${file} 的 Google Maps 設定應只在 map-canvas`)
      }
    }
  }
})

test('map-canvas 是元件模組：只註冊能力 Store，不輸出路由或頁面', async () => {
  const { readFile, readdir } = await import('node:fs/promises')
  const root = new URL('../projects/eatGoMap/modules/map-canvas/', import.meta.url).pathname
  const entry = await readFile(`${root}index.js`, 'utf8')
  assert.match(entry, /eatGoMapMapCanvasStore/)
  assert.doesNotMatch(entry, /routes/)
  assert.ok(!(await readdir(root)).includes('pages'))
})

test('地圖初始視野先框住打卡集中區，離群點列為畫面外', async () => {
  const { selectCorePoints } = await import('../projects/eatGoMap/modules/map-canvas/viewport.js')
  const { checkIns, journals } = createMockJournalData()
  const points = id => journals.find(item => item.id === id).check_in_ids
    .map(checkInId => checkIns.find(item => item.id === checkInId))
    .filter(item => Number.isFinite(item.place.latitude))
    .map(item => ({ id: item.id, latitude: item.place.latitude, longitude: item.place.longitude }))
  const taipei = selectCorePoints(points('mock-journal-taipei'))
  assert.deepEqual(taipei.outside.map(item => item.id).sort(), ['mock-checkin-tpe-texas', 'mock-checkin-tpe-yangming'])
  assert.equal(taipei.core.length, 16)
  // 台南各點都在市區與安平之間，沒有明確離群點時全部納入。
  assert.equal(selectCorePoints(points('mock-journal-tainan')).outside.length, 0)
  // 點數過少或沒有明確核心時不排除。
  const three = points('mock-journal-taipei').slice(0, 3)
  assert.equal(selectCorePoints(three).outside.length, 0)
})

test('足跡起訖：預設自動取頭尾，指定各日與全程起訖後調整首尾', async () => {
  const { orderRoute, cleanRouteAnchors } = await import('../projects/eatGoMap/modules/travel-journal/journalRoute.js')
  const { checkIns, journals } = createMockJournalData()
  const tainan = journals.find(item => item.id === 'mock-journal-tainan').check_in_ids.map(id => checkIns.find(item => item.id === id))
  const timeOrder = orderRoute(tainan).items.map(item => item.id)
  assert.deepEqual(timeOrder, tainan.map(item => item.id))
  const auto = orderRoute(tainan)
  assert.deepEqual([auto.startId, auto.startManual, auto.endId, auto.endManual], [tainan[0].id, false, tainan.at(-1).id, false])

  const [firstDate, lastDate] = [tainan[0].visited_date, tainan.at(-1).visited_date]
  const dayOne = tainan.filter(item => item.visited_date === firstDate)
  const dayTwo = tainan.filter(item => item.visited_date === lastDate)
  // 第一天終點改為第一筆打卡：該筆移到第一天最後，第二天不受影響。
  const dayAnchored = orderRoute(tainan, { start: null, end: null, days: { [firstDate]: { start: null, end: dayOne[0].id } } })
  assert.deepEqual(dayAnchored.items.map(item => item.id), [...dayOne.slice(1), dayOne[0], ...dayTwo].map(item => item.id))
  // 最後一點仍是第二天的自動終點。
  assert.deepEqual([dayAnchored.endId, dayAnchored.endManual], [dayTwo.at(-1).id, false])

  // 全程起點優先於當天起點；全程終點標示在最後一點。
  const anchors = { start: dayOne[2].id, end: dayTwo[0].id, days: { [firstDate]: { start: dayOne[1].id, end: null } } }
  const full = orderRoute(tainan, anchors)
  assert.deepEqual(full.items.slice(0, 2).map(item => item.id), [dayOne[2].id, dayOne[1].id])
  assert.equal(full.items.at(-1).id, dayTwo[0].id)
  assert.deepEqual([full.startId, full.startManual, full.endId, full.endManual], [dayOne[2].id, true, dayTwo[0].id, true])

  // 單日檢視：當天起點標示為起點。
  const single = orderRoute(dayTwo, { start: null, end: null, days: { [lastDate]: { start: dayTwo.at(-1).id, end: null } } })
  assert.equal(single.startId, dayTwo.at(-1).id)

  // 取消勾選的起訖被忽略，儲存時清除。
  const remaining = tainan.filter(item => item.id !== dayOne[2].id)
  assert.equal(orderRoute(remaining, anchors).items[0].id, dayOne[1].id)
  assert.deepEqual(cleanRouteAnchors(anchors, remaining), { start: null, end: dayTwo[0].id, days: { [firstDate]: { start: dayOne[1].id, end: null } } })
})

test('缺時間的打卡不會被自動選為起訖', async () => {
  const { orderRoute } = await import('../projects/eatGoMap/modules/travel-journal/journalRoute.js')
  const { checkIns } = createMockJournalData()
  const day = checkIns.filter(item => item.visited_date === '2026-12-06' && item.id.startsWith('mock-checkin-tpe-'))
  assert.ok(day.some(item => item.visited_time === null))
  const route = orderRoute(day)
  const first = route.items[0]
  assert.ok(first.visited_time, '自動起點應有時間')
  assert.equal(route.startId, first.id)
  assert.equal(route.items.find(item => item.visited_time === null).id, 'mock-checkin-tpe-xingtian')
  assert.notEqual(route.startId, 'mock-checkin-tpe-xingtian')
})

test('打卡顯示設定：預設都顯示、只在清單、都不顯示', async () => {
  const { displayOf, onMap, inList, cleanDisplay } = await import('../projects/eatGoMap/modules/travel-journal/journalRoute.js')
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  const display = { b: 'list', c: 'hidden', x: 'list', a: '亂寫' }
  assert.equal(displayOf(display, 'a'), 'all')
  assert.deepEqual(onMap(items, display).map(item => item.id), ['a'])
  assert.deepEqual(inList(items, display).map(item => item.id), ['a', 'b'])
  // 儲存時只留已選打卡的非預設值。
  assert.deepEqual(cleanDisplay(display, items), { b: 'list', c: 'hidden' })
})

test('補打卡：前後時間中間值、完整收藏搜尋與補打卡欄位', async () => {
  const { midpointTime, searchPlaces, favoriteToPlace, fullFavoritePlaces, demoPlaces, createSupplementCheckIn } = await import('../projects/eatGoMap/modules/travel-journal/supplement.js')
  assert.equal(midpointTime({ visited_time: '10:40' }, { visited_time: '12:00' }), '11:20')
  assert.equal(midpointTime({ visited_time: '12:00' }, { visited_time: '12:01' }), '12:00')
  assert.equal(midpointTime({ visited_time: null }, { visited_time: '09:30' }), '09:30')
  assert.equal(midpointTime({ visited_time: null }, { visited_time: null }), '12:00')

  // 收藏座標依後端 latitude／longitude，再退回 google_details.coordinates。
  const favorite = favoriteToPlace({ id: 7, custom_name: null, latitude: null, longitude: null, google_details: { name: '阿宗麵線', address: '台北市萬華區', coordinates: { lat: 25.04, lng: 121.5 } } })
  assert.deepEqual([favorite.name, favorite.latitude, favorite.longitude, favorite.source], ['阿宗麵線', 25.04, 121.5, 'favorite'])

  const nearbyOnly = { id: 8, google_details: { name: '附近但不在完整清單' } }
  const complete = { id: 9, google_details: { name: '完整收藏中的遠方地點' } }
  assert.deepEqual(fullFavoritePlaces({ items: [nearbyOnly], allItems: [complete], cachedItems: [], allSyncState: 'ready' }).map(place => place.name), ['完整收藏中的遠方地點'])
  assert.deepEqual(fullFavoritePlaces({ items: [nearbyOnly], allItems: [], cachedItems: [complete], allSyncState: 'loading' }).map(place => place.name), ['完整收藏中的遠方地點'])

  const { checkIns } = createMockJournalData()
  const places = [favorite, ...demoPlaces(checkIns)]
  assert.deepEqual(searchPlaces('麵線', places).map(place => place.name), ['阿宗麵線'])
  assert.ok(searchPlaces('crazy mama', places).some(place => place.name === 'Crazy MaMa'), '不分大小寫並忽略空白')
  assert.deepEqual(searchPlaces('萬華', places).map(place => place.name), ['阿宗麵線'], '可比對地址')
  assert.equal(searchPlaces('   ', places).length, 0)
  assert.equal(searchPlaces('不存在的地點', places).length, 0)

  const created = createSupplementCheckIn({ place: favorite, user: checkIns[0].user, date: '2026-12-05', time: '11:20', timezone: 'Asia/Taipei', now: 1 })
  for (const key of ['place_id', 'user', 'visited_date', 'visited_time', 'timezone', 'personal_rating', 'comment', 'place', 'photos']) assert.ok(key in created, `補打卡缺少 ${key}`)
  assert.ok(created.mock && created.supplement && created.id.startsWith('mock-checkin-supplement-'))
})
