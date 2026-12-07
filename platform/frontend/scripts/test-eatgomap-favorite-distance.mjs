import test from 'node:test'
import assert from 'node:assert/strict'
import { placeCoordinates, withinRadius } from '../projects/eatGoMap/modules/map-home/favoriteDistance.js'

const center = { lat: 25.05, lng: 121.52 }

test('附近快取可使用後端收藏座標，不依賴 Google Details', () => {
  assert.deepEqual(placeCoordinates({ latitude: '25.05', longitude: '121.52' }), center)
  assert.equal(withinRadius({ latitude: 25.05, longitude: 121.52 }, center, 1000), true)
  assert.equal(withinRadius({ latitude: 25.10, longitude: 121.52 }, center, 1000), false)
})

test('Google Details 座標優先，缺少或無效座標不進附近清單', () => {
  assert.deepEqual(placeCoordinates({ latitude: 0, longitude: 0, google_details: { coordinates: center } }), center)
  assert.equal(withinRadius({ latitude: null, longitude: null }, center, 1000), false)
  assert.equal(withinRadius({ latitude: 'bad', longitude: 121.52 }, center, 1000), false)
})
