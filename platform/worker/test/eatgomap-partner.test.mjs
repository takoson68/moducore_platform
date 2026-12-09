import test from 'node:test'
import assert from 'node:assert/strict'
import {
  authenticateEatGoMapPartner,
  clearEatGoMapIdentityCache,
  fetchPartnerPlace,
  hasPartnerUserRated,
  parsePartnerPlaceId,
  requireEatGoMapUser
} from '../src/eatgomap-partner.js'

const withToken = token => new Request('http://test/api/eatgomap/anything', { headers: { Authorization: `Bearer ${token}` } })
const me = (id, name = 'Tako') => async () => Response.json({ data: { id, display_name: name, avatar_code: name.toLowerCase() } })

test('身分驗證回傳合作方 user id，並在 5 分鐘內以快取回應', async () => {
  clearEatGoMapIdentityCache()
  let calls = 0
  const fetchImpl = async (url, options) => {
    calls += 1
    assert.match(url, /\/me$/)
    assert.equal(options.headers.authorization, 'Bearer token-a')
    return Response.json({ data: { id: 1, display_name: 'Tako', avatar_code: 'tako' } })
  }
  const start = 1_000_000
  assert.deepEqual(await authenticateEatGoMapPartner(withToken('token-a'), {}, fetchImpl, start), { username: 'Tako', id: 1 })
  assert.deepEqual(await authenticateEatGoMapPartner(withToken('token-a'), {}, fetchImpl, start + 60_000), { username: 'Tako', id: 1 })
  assert.equal(calls, 1, '快取期間不再呼叫合作方')
  await authenticateEatGoMapPartner(withToken('token-a'), {}, fetchImpl, start + 5 * 60 * 1000 + 1)
  assert.equal(calls, 2, '超過 5 分鐘重新驗證')
})

test('不同 token 不共用快取，失敗結果不快取', async () => {
  clearEatGoMapIdentityCache()
  assert.equal((await authenticateEatGoMapPartner(withToken('token-a'), {}, me(1, 'Tako'))).id, 1)
  assert.equal((await authenticateEatGoMapPartner(withToken('token-b'), {}, me(2, 'Julie'))).id, 2)
  const unauthorized = async () => Response.json({ message: 'Unauthenticated.' }, { status: 401 })
  await assert.rejects(authenticateEatGoMapPartner(withToken('token-c'), {}, unauthorized), error => error.status === 401)
  assert.equal((await authenticateEatGoMapPartner(withToken('token-c'), {}, me(3, 'Tako'))).id, 3)
})

test('缺少 token 回 401，合作方無法連線回 503', async () => {
  clearEatGoMapIdentityCache()
  await assert.rejects(authenticateEatGoMapPartner(new Request('http://test/'), {}, me(1)), error => error.status === 401 && error.code === 'PARTNER_AUTH_REQUIRED')
  await assert.rejects(authenticateEatGoMapPartner(withToken('token-d'), {}, async () => { throw new Error('offline') }), error => error.status === 503)
})

test('寫入資料前必須取得 user id', async () => {
  clearEatGoMapIdentityCache()
  assert.equal((await requireEatGoMapUser(withToken('token-e'), {}, me(5))).id, 5)
  const noId = async () => Response.json({ data: { display_name: 'Tako', avatar_code: 'tako' } })
  await assert.rejects(requireEatGoMapUser(withToken('token-f'), {}, noId), error => error.status === 502)
})

test('placeId 只接受正整數', () => {
  assert.equal(parsePartnerPlaceId('12'), 12)
  assert.equal(parsePartnerPlaceId(7), 7)
  for (const value of ['0', '-1', '1.5', 'abc', '', null, undefined, '9'.repeat(20)]) {
    assert.throws(() => parsePartnerPlaceId(value), error => error.status === 400 && error.code === 'INVALID_PLACE_ID')
  }
})

test('查詢合作方地點：帶使用者 token，回傳打卡數；不存在或已取消收藏回 404', async () => {
  let forwarded
  const place = data => async (url, options) => {
    forwarded = { url, authorization: options.headers.authorization }
    return Response.json({ data })
  }
  const result = await fetchPartnerPlace(withToken('token-g'), {}, '12', place({ id: 12, check_ins_count: 3, is_archived: false }))
  assert.deepEqual(result, { id: 12, checkInsCount: 3, isArchived: false })
  assert.match(forwarded.url, /\/places\/12$/)
  assert.equal(forwarded.authorization, 'Bearer token-g')
  await assert.rejects(fetchPartnerPlace(withToken('token-g'), {}, 12, place({ id: 12, check_ins_count: 0, is_archived: true })), error => error.status === 404)
  await assert.rejects(fetchPartnerPlace(withToken('token-g'), {}, 12, async () => Response.json({}, { status: 404 })), error => error.status === 404)
  await assert.rejects(fetchPartnerPlace(withToken('token-g'), {}, 12, async () => Response.json({}, { status: 401 })), error => error.status === 401)
  await assert.rejects(fetchPartnerPlace(withToken('token-g'), {}, 12, async () => Response.json({}, { status: 500 })), error => error.status === 502)
  await assert.rejects(fetchPartnerPlace(withToken('token-g'), {}, 12, place({ id: 99 })), error => error.status === 502)
  await assert.rejects(fetchPartnerPlace(withToken('token-g'), {}, 12, async () => { throw new Error('offline') }), error => error.status === 503)
  await assert.rejects(fetchPartnerPlace(withToken('token-g'), {}, 12, async () => new Response('waking', { status: 503 })), error => error.status === 503)
})

test('自訂合作方 API 位址時去除結尾斜線', async () => {
  clearEatGoMapIdentityCache()
  let requested
  await authenticateEatGoMapPartner(withToken('token-h'), { EATGOMAP_PARTNER_API_BASE_URL: 'https://partner.test/api/v1/' }, async url => {
    requested = url
    return Response.json({ data: { id: 1, display_name: 'Tako' } })
  })
  assert.equal(requested, 'https://partner.test/api/v1/me')
})

test('查詢本人是否吃過：有評分的打卡才算，帶 place_id 與 user_id', async () => {
  let requested
  const checkIns = data => async url => { requested = new URL(url); return Response.json({ data, meta: { total: data.length } }) }
  assert.equal(await hasPartnerUserRated(withToken('token-i'), {}, 12, 1, checkIns([{ id: 1, personal_rating: 4 }])), true)
  assert.equal(requested.searchParams.get('place_id'), '12')
  assert.equal(requested.searchParams.get('user_id'), '1')
  assert.equal(await hasPartnerUserRated(withToken('token-i'), {}, 12, 1, checkIns([{ id: 1, personal_rating: null }, { id: 2 }])), false, '只打卡沒評分不算')
  assert.equal(await hasPartnerUserRated(withToken('token-i'), {}, 12, 1, checkIns([])), false)
  await assert.rejects(hasPartnerUserRated(withToken('token-i'), {}, 12, 1, async () => Response.json({})), error => error.status === 502)
})
