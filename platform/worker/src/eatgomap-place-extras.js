import { HttpError, json, readJson } from './response.js'
import { authenticateEatGoMapPartner, fetchPartnerPlace, parsePartnerPlaceId, requireEatGoMapUser } from './eatgomap-partner.js'

// eatGoMap 店的附加屬性 API（待吃／推薦標記）。合作方 Place 與打卡仍是事實來源；
// 這裡只保存合作方 id 與誰在何時標記，不複製店名或地址。

const MARK_KINDS = new Set(['want', 'recommend'])

function parseMarkKind(value) {
  if (!MARK_KINDS.has(value)) throw new HttpError(400, 'INVALID_MARK_KIND', 'kind 只能是 want 或 recommend')
  return value
}

// 將標記列整理成「每間店一個物件」
function groupMarks(rows) {
  const places = new Map()
  for (const row of rows) {
    const placeId = Number(row.place_id)
    if (!places.has(placeId)) places.set(placeId, { place_id: placeId, marks: { want: [], recommend: [] } })
    places.get(placeId).marks[row.kind].push({ user_id: Number(row.user_id), created_at: row.created_at })
  }
  return [...places.values()]
}

async function readPlaceItem(env, placeId) {
  const { results } = await env.DB.prepare(
    'SELECT place_id, user_id, kind, created_at FROM eatgomap_place_marks WHERE place_id=? ORDER BY created_at, user_id'
  ).bind(placeId).all()
  return groupMarks(results)[0] || { place_id: placeId, marks: { want: [], recommend: [] } }
}

export async function listEatGoMapPlaceExtras(request, env) {
  await authenticateEatGoMapPartner(request, env)
  const { results } = await env.DB.prepare(
    'SELECT place_id, user_id, kind, created_at FROM eatgomap_place_marks ORDER BY created_at, place_id, user_id LIMIT 5000'
  ).all()
  return json({ items: groupMarks(results) })
}

// 標記自己對某間店「想吃」或「推薦」；店必須是合作方現存的收藏。重複標記視為成功。
export async function putEatGoMapPlaceMark(request, env) {
  const user = await requireEatGoMapUser(request, env)
  const body = await readJson(request)
  if (Object.keys(body).some(key => key !== 'placeId' && key !== 'kind')) {
    throw new HttpError(400, 'UNKNOWN_FIELD', '只接受 placeId 與 kind')
  }
  const placeId = parsePartnerPlaceId(body.placeId)
  const kind = parseMarkKind(body.kind)
  await fetchPartnerPlace(request, env, placeId)
  const [, inserted] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO eatgomap_place_extras (place_id) VALUES (?)
      ON CONFLICT(place_id) DO UPDATE SET updated_at=strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`).bind(placeId),
    env.DB.prepare('INSERT INTO eatgomap_place_marks (place_id, user_id, kind) VALUES (?, ?, ?) ON CONFLICT DO NOTHING')
      .bind(placeId, user.id, kind),
  ])
  return json({ item: await readPlaceItem(env, placeId), created: Number(inserted.meta?.changes || 0) > 0 })
}

// 取消自己的標記；只會刪除本人那一列，店的資料保留。
export async function deleteEatGoMapPlaceMark(request, env) {
  const user = await requireEatGoMapUser(request, env)
  const url = new URL(request.url)
  const placeId = parsePartnerPlaceId(url.searchParams.get('placeId'))
  const kind = parseMarkKind(url.searchParams.get('kind'))
  const result = await env.DB.prepare('DELETE FROM eatgomap_place_marks WHERE place_id=? AND user_id=? AND kind=?')
    .bind(placeId, user.id, kind).run()
  return json({ item: await readPlaceItem(env, placeId), deleted: Number(result.meta?.changes || 0) > 0 })
}
