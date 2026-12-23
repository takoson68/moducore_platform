import test from 'node:test'
import assert from 'node:assert/strict'
import { avatarCrop } from '../projects/eatGoMap/modules/map-home/avatarPreparation.js'
import { memberFor } from '../projects/eatGoMap/components/members.js'

test('頭像以短邊置中，保留正方形與奇數邊界', () => {
  assert.deepEqual(avatarCrop(1600, 900), { left: 350, top: 0, size: 900 })
  assert.deepEqual(avatarCrop(900, 1600), { left: 0, top: 350, size: 900 })
  assert.deepEqual(avatarCrop(800, 800), { left: 0, top: 0, size: 800 })
  assert.deepEqual(avatarCrop(901, 800), { left: 50, top: 0, size: 800 })
})
test('縮放拖曳不超出原圖', () => {
  assert.deepEqual(avatarCrop(800, 600, 2, -3, 5), { left: 0, top: 300, size: 300 })
})
test('會員選擇與作者使用同一對應，陌生編號不會冒用角色圖', () => {
  assert.equal(memberFor(null, 'female'), memberFor({ id: 2 }))
  assert.equal(memberFor({ id: '1' }), memberFor({ avatar_code: 'tako' }))
  assert.equal(memberFor({ id: 42, avatar_code: 'julie' }), undefined)
  assert.equal(memberFor(null), undefined)
})
