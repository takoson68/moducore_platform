import test from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { countdown, deviceRange, formatRange, instantsFor, searchZones, toLocal, zoneLabel } from '../projects/eatGoMap/modules/meetups/meetupTime.js'
import { draftFrom, emptyDraft, isDirty, mergeDraft, payloadFrom, readTimes } from '../projects/eatGoMap/modules/meetups/meetupDraft.js'
import { isAppleMobile, webcalLink } from '../projects/eatGoMap/modules/meetups/calendarLink.js'
import { groupByPlace, mapsLink, matchPlaces, placeFrom, zoneAt, zoneSuggestion } from '../projects/eatGoMap/modules/meetups/meetupPlace.js'
import { centerAbove } from '../projects/eatGoMap/modules/map-home/mapLayers.js'
import * as worker from '../../worker/src/eatgomap-meetup-time.js'

const at = value => Date.parse(value)
const now = at('2026-12-29T04:00:00Z')

test('前端時間換算與 Worker 一致，含夏令時間與跨日', () => {
  for (const [local, zone] of [['2027-01-02T00:30', 'Asia/Tokyo'], ['2027-07-01T09:00', 'Europe/Paris'], ['2027-03-14T03:00', 'America/New_York']]) {
    const [found] = instantsFor(local, zone)
    assert.equal(found.instant, worker.toInstant(local, zone))
    assert.equal(found.offset, worker.offsetMinutes(found.instant, zone))
    assert.equal(toLocal(found.instant, zone), local)
  }
  assert.deepEqual(instantsFor('2027-03-14T02:30', 'America/New_York'), [])
  assert.deepEqual(instantsFor('2027-11-07T01:30', 'America/New_York').map(option => option.offset), [-240, -300])
})

test('顯示當地時間，時區不同才列出所在地時間', () => {
  const start = at('2027-01-01T15:30:00Z')
  assert.equal(formatRange(start, null, 'Asia/Tokyo', now), '2027/1/2 週六 00:30')
  assert.equal(deviceRange(start, null, 'Asia/Tokyo', now, 'Asia/Taipei'), '2027/1/1 週五 23:30 台灣時間')
  assert.equal(deviceRange(start, null, 'Asia/Tokyo', now, 'Asia/Seoul'), '')
  assert.equal(formatRange(at('2026-12-30T10:30:00Z'), at('2026-12-30T12:00:00Z'), 'Asia/Taipei', now), '12/30 週三 18:30–20:00')
  assert.equal(zoneLabel('America/New_York'), 'New York 時間')
})

test('倒數以聚會當地日期計算', () => {
  const item = value => ({ start_at: at(value), timezone: 'Asia/Tokyo' })
  assert.equal(countdown(item('2026-12-29T03:00:00Z'), now), '進行中')
  assert.equal(countdown(item('2026-12-29T14:59:00Z'), now), '今天')
  assert.equal(countdown(item('2026-12-29T15:00:00Z'), now), '明天')
  assert.equal(countdown(item('2027-01-05T03:00:00Z'), now), '還有 7 天')
  assert.equal(countdown(item('2027-01-08T03:00:00Z'), now), '1 週後')
})

test('時區可用中文地名或英文城市搜尋', () => {
  assert.equal(searchZones('大阪')[0].id, 'Asia/Tokyo')
  assert.ok(searchZones('new york').some(zone => zone.id === 'America/New_York'))
  assert.deepEqual(searchZones('不存在的地方'), [])
})

const item = {
  start_local: '2027-01-02T18:30', end_local: null, start_offset: 540, end_offset: null, timezone: 'Asia/Tokyo', purpose: '吃燒肉', note: '',
  place: { name: 'HARU', address: '大阪', google_place_id: 'x', favorite_id: 3, latitude: 34.6, longitude: 135.5 }
}

test('草稿往返不遺失地點座標，未改動不視為變更', () => {
  const draft = draftFrom(item)
  assert.equal(isDirty(draft, draftFrom(item)), false)
  assert.deepEqual(payloadFrom(draft).place, item.place)
  assert.deepEqual(payloadFrom({ ...emptyDraft('Asia/Taipei'), startDate: '2027-01-02', startTime: '18:30' }),
    { start_local: '2027-01-02T18:30', timezone: 'Asia/Taipei', end_local: null, purpose: '', note: '', place: null })
})

test('檢查缺漏、順序與重複時刻', () => {
  const draft = { ...emptyDraft('America/New_York'), startDate: '2027-11-07', startTime: '01:30' }
  assert.match(readTimes(emptyDraft('Asia/Taipei')).error, /請選擇/)
  assert.match(readTimes(draft).error, /出現兩次/)
  assert.equal(readTimes({ ...draft, startOffset: -300 }).error, '')
  assert.equal(payloadFrom({ ...draft, startOffset: -300 }).start_offset, -300)
  assert.match(readTimes({ ...draft, startTime: '09:00', endDate: '2027-11-07', endTime: '08:00' }).error, /晚於/)
  assert.match(readTimes({ ...draft, startTime: '09:00', endDate: '2027-11-07' }).error, /結束/)
})

test('衝突時保留自己改過的欄位，其他帶入最新內容', () => {
  const base = draftFrom(item)
  const latest = draftFrom({ ...item, start_local: '2027-01-03T12:00', note: '對方的備註' })
  const merged = mergeDraft({ ...base, purpose: '我的目的' }, base, latest)
  assert.deepEqual([merged.purpose, merged.note, merged.startDate, merged.startTime], ['我的目的', '對方的備註', '2027-01-03', '12:00'])
  const mine = mergeDraft({ ...base, startTime: '20:00' }, base, latest)
  assert.deepEqual([mine.startDate, mine.startTime], ['2027-01-02', '20:00'], '時間整組保留，不混成兩人都沒選的時刻')
})

const osaka = placeFrom({ favoriteId: 3, googlePlaceId: 'g1', name: 'HARU', address: '大阪市', coordinates: { lat: 34.7025, lng: 135.4959 } })

test('同地點聚會共用標記，沒有座標不畫', () => {
  const at = (id, place) => ({ id, place })
  const groups = groupByPlace([at(1, osaka), at(2, null), at(3, { ...osaka, latitude: 34.7026 }), at(4, { ...osaka, google_place_id: '', favorite_id: null }),
    at(5, { ...osaka, google_place_id: 'g2', latitude: 35 }), at(6, { ...osaka, latitude: null, longitude: null })])
  assert.deepEqual(groups.map(group => group.items.map(entry => entry.id)), [[1, 3, 4], [5]])
})

test('導航連結有座標用路線，只有文字用搜尋', () => {
  const route = new URL(mapsLink(osaka))
  assert.equal(route.pathname, '/maps/dir/')
  assert.equal(route.searchParams.get('destination'), '34.7025,135.4959')
  assert.equal(route.searchParams.get('destination_place_id'), 'g1')
  const search = new URL(mapsLink({ ...osaka, name: 'A&B 店', address: '', latitude: null, longitude: null }))
  assert.deepEqual([search.pathname, search.searchParams.get('query')], ['/maps/search/', 'A&B 店'])
})

test('全部收藏可用店名或地址搜尋', () => {
  const places = [{ name: 'HARU', address: '大阪市' }, { name: '鼎泰豐', address: '台北市' }]
  assert.equal(matchPlaces(places, ' haru ').length, 1)
  assert.equal(matchPlaces(places, '台北')[0].name, '鼎泰豐')
  assert.equal(matchPlaces(places, '').length, 2)
})

test('只在能明確判定時辨識時區', () => {
  const zone = (latitude, longitude) => zoneAt({ latitude, longitude })
  const cases = [[25.03, 121.56, 'Asia/Taipei'], [34.70, 135.49, 'Asia/Tokyo'], [33.59, 130.40, 'Asia/Tokyo'], [43.06, 141.35, 'Asia/Tokyo'],
    [26.21, 127.68, 'Asia/Tokyo'], [37.56, 126.97, 'Asia/Seoul'], [35.16, 129.16, 'Asia/Seoul'], [33.5, 126.5, 'Asia/Seoul'],
    [43.11, 131.88, ''], [31.23, 121.47, ''], [48.85, 2.35, '']]
  for (const [latitude, longitude, expected] of cases) assert.equal(zone(latitude, longitude), expected, `${latitude},${longitude}`)
})

test('換到海外地點時提出保留時刻與改約兩種結果', () => {
  const draft = { ...emptyDraft('Asia/Taipei'), startDate: '2027-01-02', startTime: '23:30', endDate: '2027-01-03', endTime: '01:00' }
  const result = zoneSuggestion(draft, osaka)
  const kept = { ...draft, ...result.keepInstant }
  assert.deepEqual([kept.startDate, kept.startTime, kept.endDate, kept.endTime], ['2027-01-03', '00:30', '2027-01-03', '02:00'])
  assert.equal(readTimes(kept).start.instant, readTimes(draft).start.instant)
  const moved = { ...draft, ...result.keepClock }
  assert.equal(readTimes(draft).start.instant - readTimes(moved).start.instant, 3600000)
  assert.equal(zoneSuggestion({ ...draft, timezone: 'Asia/Seoul' }, osaka), null, '時刻相同不詢問')
  assert.equal(zoneSuggestion(emptyDraft('Asia/Taipei'), osaka).keepInstant, null)
})

test('底部面板遮住地圖時，中心往南移', () => {
  const position = { lat: 34.7, lng: 135.5 }
  const same = centerAbove(position, 16, 0)
  assert.ok(Math.abs(same.lat - position.lat) < 1e-9)
  // 緯度 34.7、縮放 16 時每像素約 1.96 公尺，400px 面板應偏移約 392 公尺。
  assert.ok(Math.abs((position.lat - centerAbove(position, 16, 400).lat) * 111320 - 392) < 5)
})

test('iPhone 與 iPad 改用訂閱，Mac 與 Android 仍下載檔案', () => {
  assert.equal(isAppleMobile({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' }), true)
  assert.equal(isAppleMobile({ userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 5 }), true)
  assert.equal(isAppleMobile({ userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 0 }), false)
  assert.equal(isAppleMobile({ userAgent: 'Mozilla/5.0 (Linux; Android 15)', platform: 'Linux', maxTouchPoints: 5 }), false)
  assert.equal(webcalLink('https://example.test/feed.ics?key=a'), 'webcal://example.test/feed.ics?key=a')
})

test('meetups 模組不引用其他模組內部、不接觸登入憑證', async () => {
  const root = new URL('../projects/eatGoMap/modules/meetups/', import.meta.url).pathname
  for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.(js|vue)$/.test(entry.name)) continue
    const source = await readFile(join(entry.parentPath, entry.name), 'utf8')
    assert.doesNotMatch(source, /map-home|map-canvas\/|travel-journal|ranking\/|partner-token|[^.\w]fetch\(/, entry.name)
  }
  const definition = await readFile(join(root, 'index.js'), 'utf8')
  assert.doesNotMatch(definition, /routes/)
})
