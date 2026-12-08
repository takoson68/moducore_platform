import test from 'node:test'
import assert from 'node:assert/strict'
import { buildRegionRanking, districtFromAddress, formatDistance, rankingDistricts, ratingIconUnits, ratingLeadersByPlace } from '../projects/eatGoMap/modules/map-home/regionRanking.js'

const center = { lat: 25.0641, lng: 121.5336 }
const place = (id, address, rating, lat) => ({ id, displayAddress: address, average_personal_rating: rating, latitude: lat, longitude: 121.5336 })

test('由地址取出行政區，取不到時為 null', () => {
  assert.equal(districtFromAddress('104台灣台北市中山區南京東路三段 1 號'), '中山區')
  assert.equal(districtFromAddress('新北市板橋區文化路一段'), '板橋區')
  assert.equal(districtFromAddress('大阪府大阪市中央区難波 1-1'), '中央区')
  assert.equal(districtFromAddress('1 Main St, Springfield'), null)
  assert.equal(districtFromAddress(undefined), null)
})

test('依評分高到低，同分近者在前，無評分排最後', () => {
  const items = [
    place('none', '台北市中山區', null, 25.0642),
    place('far', '台北市中山區', 4.5, 25.0700),
    place('near', '台北市中山區', '4.5', 25.0650),
    place('top', '台北市大同區', 4.8, 25.0800)
  ]
  assert.deepEqual(buildRegionRanking(items, { center }).map(row => row.item.id), ['top', 'near', 'far', 'none'])
  assert.deepEqual(buildRegionRanking(items, { center, sort: 'distance' }).map(row => row.item.id), ['none', 'near', 'far', 'top'])
  assert.deepEqual(buildRegionRanking(items, { center, district: '大同區' }).map(row => row.item.id), ['top'])
  assert.deepEqual(rankingDistricts(items), ['中山區', '大同區'])
})

test('距離顯示公尺或公里', () => {
  assert.equal(formatDistance(218), '220m')
  assert.equal(formatDistance(1234), '1.2km')
  assert.equal(formatDistance(null), '')
})

test('評分領先者：各人平均分最高者，同分依先評分排序', () => {
  const tako = { id: 1, avatar_code: 'tako' }
  const julie = { id: 2, avatar_code: 'julie' }
  const leaders = ratingLeadersByPlace([
    { place: { id: 21 }, user: tako, personal_rating: 4, created_at: '2026-12-06T07:02:36Z' },
    { place: { id: 21 }, user: julie, personal_rating: 5, created_at: '2026-12-06T06:56:13Z' },
    { place: { id: 25 }, user: tako, personal_rating: 5, created_at: '2026-12-08T08:38:05Z' },
    { place: { id: 25 }, user: julie, personal_rating: 4, created_at: '2026-12-06T09:31:09Z' },
    { place: { id: 25 }, user: tako, personal_rating: 3, created_at: '2026-12-01T00:00:00Z' },
    { place: { id: 28 }, user: julie, personal_rating: null, created_at: '2026-12-06T09:37:33Z' }
  ])
  assert.deepEqual(leaders.get('21').map(user => user.avatar_code), ['julie'])
  // tako 平均 4、julie 4 同分；tako 12/01 先評分，排第一
  assert.deepEqual(leaders.get('25').map(user => user.avatar_code), ['tako', 'julie'])
  assert.equal(leaders.has('28'), false)
})

test('評分頭像以半顆為單位取最接近值，中間值往下', () => {
  assert.equal(ratingIconUnits(3.33), 3.5)
  assert.equal(ratingIconUnits(3.25), 3)
  assert.equal(ratingIconUnits('3.25'), 3)
  assert.equal(ratingIconUnits(3.1), 3)
  assert.equal(ratingIconUnits(3.4), 3.5)
  assert.equal(ratingIconUnits(3.75), 3.5)
  assert.equal(ratingIconUnits(3.8), 4)
  assert.equal(ratingIconUnits(4.5), 4.5)
  assert.equal(ratingIconUnits(5), 5)
  assert.equal(ratingIconUnits(null), 0)
})
