import { HttpError, json, readJson } from './response.js'
import { authenticateEatGoMapPartner, fetchPartnerPlace, hasPartnerUserRated, parsePartnerPlaceId, requireEatGoMapUser } from './eatgomap-partner.js'

// eatGoMap 店的附加屬性 API（新店探索／推薦標記、排行與記名投票、主題）。合作方 Place 與打卡仍是事實來源；
// 這裡只保存合作方 id、誰在何時做了什麼，不複製店名或地址。

const MARK_KINDS = new Set(['want', 'recommend'])
const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"
const DEFAULT_VOTING = Object.freeze({ votes_per_user: 20, max_votes_per_place: 5 })

function parseMarkKind(value) {
  if (!MARK_KINDS.has(value)) throw new HttpError(400, 'INVALID_MARK_KIND', 'kind 只能是 want 或 recommend')
  return value
}

function onlyFields(body, allowed) {
  if (Object.keys(body).some(key => !allowed.includes(key))) {
    throw new HttpError(400, 'UNKNOWN_FIELD', `只接受 ${allowed.join('、')}`)
  }
}

// 投票規則參數；設定缺漏或格式錯誤時使用預設值，避免規則失效
export async function readVotingSettings(env) {
  const row = await env.DB.prepare("SELECT value FROM eatgomap_settings WHERE key='voting'").first()
  let value = {}
  try { value = row ? JSON.parse(row.value) : {} } catch { value = {} }
  const pick = (name, fallback) => Number.isSafeInteger(value[name]) && value[name] > 0 ? value[name] : fallback
  return {
    votes_per_user: pick('votes_per_user', DEFAULT_VOTING.votes_per_user),
    max_votes_per_place: pick('max_votes_per_place', DEFAULT_VOTING.max_votes_per_place)
  }
}

function emptyItem(placeId) {
  return {
    place_id: placeId,
    marks: { want: [], recommend: [] },
    ranking: { ranked: false, ranked_by: null, ranked_at: null, votes: [], total_votes: 0 },
    themes: []
  }
}

// 將店、標記與投票整理成「每間店一個物件」
async function readItems(env, placeId = null) {
  const where = placeId === null ? '' : ' WHERE place_id=?'
  const bind = statement => placeId === null ? statement : statement.bind(placeId)
  const [extras, marks, votes, themes] = await env.DB.batch([
    bind(env.DB.prepare(`SELECT place_id, ranked_by, ranked_at FROM eatgomap_place_extras${where} ORDER BY place_id`)),
    bind(env.DB.prepare(`SELECT place_id, user_id, kind, level, created_at FROM eatgomap_place_marks${where} ORDER BY created_at, user_id`)),
    bind(env.DB.prepare(`SELECT place_id, user_id, votes FROM eatgomap_place_votes${where} ORDER BY user_id`)),
    bind(env.DB.prepare(`SELECT place_id, theme_id FROM eatgomap_place_themes${where} ORDER BY created_at, theme_id`)),
  ])
  const items = new Map()
  const itemFor = id => {
    const key = Number(id)
    if (!items.has(key)) items.set(key, emptyItem(key))
    return items.get(key)
  }
  for (const row of extras.results) {
    if (row.ranked_by === null || row.ranked_by === undefined) continue
    Object.assign(itemFor(row.place_id).ranking, { ranked: true, ranked_by: Number(row.ranked_by), ranked_at: row.ranked_at })
  }
  for (const row of marks.results) {
    const mark = { user_id: Number(row.user_id), created_at: row.created_at }
    if (row.kind === 'recommend') mark.level = Number(row.level) || 1
    itemFor(row.place_id).marks[row.kind].push(mark)
  }
  for (const row of votes.results) {
    const ranking = itemFor(row.place_id).ranking
    ranking.votes.push({ user_id: Number(row.user_id), votes: Number(row.votes) })
    ranking.total_votes += Number(row.votes)
  }
  for (const row of themes.results) itemFor(row.place_id).themes.push(Number(row.theme_id))
  return [...items.values()]
}

async function readPlaceItem(env, placeId) {
  return (await readItems(env, placeId))[0] || emptyItem(placeId)
}

function ensureExtrasStatement(env, placeId) {
  return env.DB.prepare(`INSERT INTO eatgomap_place_extras (place_id) VALUES (?)
    ON CONFLICT(place_id) DO UPDATE SET updated_at=${NOW}`).bind(placeId)
}

async function readThemes(env) {
  const { results } = await env.DB.prepare('SELECT id, name, created_by FROM eatgomap_themes ORDER BY id').all()
  return results.map(row => ({ id: Number(row.id), name: row.name, created_by: Number(row.created_by) }))
}

export async function listEatGoMapPlaceExtras(request, env) {
  await authenticateEatGoMapPartner(request, env)
  const [items, voting, themes] = await Promise.all([readItems(env), readVotingSettings(env), readThemes(env)])
  return json({ items, themes, settings: { voting } })
}

const MAX_THEMES = 100

// 新增主題；同名（不分大小寫、去除前後空白）時直接回傳既有主題。
export async function createEatGoMapTheme(request, env) {
  const user = await requireEatGoMapUser(request, env)
  const body = await readJson(request)
  onlyFields(body, ['name'])
  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : ''
  if (!name || [...name].length > 20) throw new HttpError(422, 'INVALID_THEME_NAME', '主題名稱需為 1 到 20 個字')
  const existing = await env.DB.prepare('SELECT id, name, created_by FROM eatgomap_themes WHERE name=? COLLATE NOCASE').bind(name).first()
  if (existing) return json({ theme: { id: Number(existing.id), name: existing.name, created_by: Number(existing.created_by) }, created: false })
  const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM eatgomap_themes').first()
  if (Number(count?.n) >= MAX_THEMES) throw new HttpError(422, 'THEME_LIMIT', `主題最多 ${MAX_THEMES} 個`)
  const created = await env.DB.prepare('INSERT INTO eatgomap_themes (name, created_by) VALUES (?, ?) ON CONFLICT(name) DO NOTHING RETURNING id, name, created_by')
    .bind(name, user.id).first()
  const theme = created || await env.DB.prepare('SELECT id, name, created_by FROM eatgomap_themes WHERE name=? COLLATE NOCASE').bind(name).first()
  return json({ theme: { id: Number(theme.id), name: theme.name, created_by: Number(theme.created_by) }, created: Boolean(created) })
}

function parseThemeId(value) {
  const text = String(value ?? '').trim()
  const id = Number(text)
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, 'INVALID_THEME_ID', 'themeId 必須是正整數')
  return id
}

// 替店加上主題；店須為合作方現存收藏，主題須存在。重複加上視為成功。
export async function putEatGoMapPlaceTheme(request, env) {
  const user = await requireEatGoMapUser(request, env)
  const body = await readJson(request)
  onlyFields(body, ['placeId', 'themeId'])
  const placeId = parsePartnerPlaceId(body.placeId)
  const themeId = parseThemeId(body.themeId)
  const theme = await env.DB.prepare('SELECT 1 AS ok FROM eatgomap_themes WHERE id=?').bind(themeId).first()
  if (!theme) throw new HttpError(404, 'THEME_NOT_FOUND', '找不到這個主題')
  await fetchPartnerPlace(request, env, placeId)
  await env.DB.batch([
    ensureExtrasStatement(env, placeId),
    env.DB.prepare('INSERT INTO eatgomap_place_themes (place_id, theme_id, added_by) VALUES (?, ?, ?) ON CONFLICT DO NOTHING')
      .bind(placeId, themeId, user.id),
  ])
  return json({ item: await readPlaceItem(env, placeId) })
}

// 拿掉店的主題；任何人都可拿掉，主題本身保留。
export async function deleteEatGoMapPlaceTheme(request, env) {
  await requireEatGoMapUser(request, env)
  const url = new URL(request.url)
  const placeId = parsePartnerPlaceId(url.searchParams.get('placeId'))
  const themeId = parseThemeId(url.searchParams.get('themeId'))
  await env.DB.prepare('DELETE FROM eatgomap_place_themes WHERE place_id=? AND theme_id=?').bind(placeId, themeId).run()
  return json({ item: await readPlaceItem(env, placeId) })
}

// 標記自己對某間店「新店探索」（kind=want）或「推薦」（kind=recommend，需帶推薦指數 level 1～3）；
// 店必須是合作方現存的收藏。重複標記視為成功；推薦重複送出時更新推薦指數。
// 新店探索只收本人還沒吃過（沒有評分過）的店；推薦是給對方的建議，不限是否吃過。
export async function putEatGoMapPlaceMark(request, env) {
  const user = await requireEatGoMapUser(request, env)
  const body = await readJson(request)
  onlyFields(body, ['placeId', 'kind', 'level'])
  const placeId = parsePartnerPlaceId(body.placeId)
  const kind = parseMarkKind(body.kind)
  let level = null
  if (kind === 'recommend') {
    if (!Number.isSafeInteger(body.level) || body.level < 1 || body.level > 3) {
      throw new HttpError(422, 'INVALID_LEVEL', '推薦指數必須是 1（可以去）、2（跟你說要去）或 3（必須去）')
    }
    level = body.level
  } else if (body.level !== undefined && body.level !== null) {
    throw new HttpError(422, 'INVALID_LEVEL', '新店探索沒有推薦指數')
  }
  await fetchPartnerPlace(request, env, placeId)
  if (kind === 'want') {
    const existing = await env.DB.prepare('SELECT 1 AS ok FROM eatgomap_place_marks WHERE place_id=? AND user_id=? AND kind=?')
      .bind(placeId, user.id, kind).first()
    // 已在新店探索的店重複加入仍視為成功；新加入時才檢查是否吃過
    if (!existing && await hasPartnerUserRated(request, env, placeId, user.id)) {
      throw new HttpError(422, 'ALREADY_RATED', '你已經評分過這間店，新店探索只收還沒吃過的店')
    }
  }
  const before = await env.DB.prepare('SELECT 1 AS ok FROM eatgomap_place_marks WHERE place_id=? AND user_id=? AND kind=?')
    .bind(placeId, user.id, kind).first()
  await env.DB.batch([
    ensureExtrasStatement(env, placeId),
    env.DB.prepare(`INSERT INTO eatgomap_place_marks (place_id, user_id, kind, level) VALUES (?, ?, ?, ?)
      ON CONFLICT(place_id, user_id, kind) DO UPDATE SET level=excluded.level`)
      .bind(placeId, user.id, kind, level),
  ])
  return json({ item: await readPlaceItem(env, placeId), created: !before })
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

// 把店加入排行：任一使用者打過卡的現存收藏才可加入（以合作方打卡數為準）。已在排行時保留原加入者。
export async function putEatGoMapPlaceRanking(request, env) {
  const user = await requireEatGoMapUser(request, env)
  const body = await readJson(request)
  onlyFields(body, ['placeId'])
  const placeId = parsePartnerPlaceId(body.placeId)
  const place = await fetchPartnerPlace(request, env, placeId)
  if (place.checkInsCount < 1) throw new HttpError(422, 'PLACE_NOT_CHECKED_IN', '只有打過卡的店可以加入排行')
  await env.DB.batch([
    ensureExtrasStatement(env, placeId),
    env.DB.prepare(`UPDATE eatgomap_place_extras SET ranked_by=?, ranked_at=${NOW}, updated_at=${NOW}
      WHERE place_id=? AND ranked_by IS NULL`).bind(user.id, placeId),
  ])
  return json({ item: await readPlaceItem(env, placeId) })
}

// 移出排行：第一版只允許零票的店移出，避免收回他人已投的票。
export async function deleteEatGoMapPlaceRanking(request, env) {
  await requireEatGoMapUser(request, env)
  const placeId = parsePartnerPlaceId(new URL(request.url).searchParams.get('placeId'))
  const result = await env.DB.prepare(`UPDATE eatgomap_place_extras SET ranked_by=NULL, ranked_at=NULL, updated_at=${NOW}
    WHERE place_id=? AND ranked_by IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM eatgomap_place_votes WHERE place_id=?)`).bind(placeId, placeId).run()
  if (Number(result.meta?.changes || 0) === 0) {
    const item = await readPlaceItem(env, placeId)
    if (item.ranking.ranked) throw new HttpError(422, 'RANKING_HAS_VOTES', '這間店已有票數，暫時不能移出排行')
  }
  return json({ item: await readPlaceItem(env, placeId) })
}

// 設定自己對某間店的票數（0 表示收回）。總票數與單店上限依設定表，
// 檢查與寫入在同一個 SQL 陳述式內完成，同時送出多筆也不會超過上限。
export async function putEatGoMapPlaceVotes(request, env) {
  const user = await requireEatGoMapUser(request, env)
  const body = await readJson(request)
  onlyFields(body, ['placeId', 'votes'])
  const placeId = parsePartnerPlaceId(body.placeId)
  const voting = await readVotingSettings(env)
  const votes = body.votes
  if (!Number.isSafeInteger(votes) || votes < 0 || votes > voting.max_votes_per_place) {
    throw new HttpError(422, 'INVALID_VOTES', `每間店的票數必須是 0 到 ${voting.max_votes_per_place} 的整數`)
  }
  const ranked = await env.DB.prepare('SELECT 1 AS ok FROM eatgomap_place_extras WHERE place_id=? AND ranked_by IS NOT NULL')
    .bind(placeId).first()
  if (!ranked) throw new HttpError(422, 'PLACE_NOT_RANKED', '這間店不在排行，無法投票')

  if (votes === 0) {
    await env.DB.prepare('DELETE FROM eatgomap_place_votes WHERE place_id=? AND user_id=?').bind(placeId, user.id).run()
  } else {
    const result = await env.DB.prepare(`INSERT INTO eatgomap_place_votes (place_id, user_id, votes)
      SELECT ?, ?, ?
      WHERE EXISTS (SELECT 1 FROM eatgomap_place_extras WHERE place_id=? AND ranked_by IS NOT NULL)
        AND (SELECT COALESCE(SUM(votes), 0) FROM eatgomap_place_votes WHERE user_id=? AND place_id<>?) + ? <= ?
      ON CONFLICT(place_id, user_id) DO UPDATE SET votes=excluded.votes, updated_at=${NOW}`)
      .bind(placeId, user.id, votes, placeId, user.id, placeId, votes, voting.votes_per_user).run()
    if (Number(result.meta?.changes || 0) === 0) {
      throw new HttpError(422, 'VOTE_LIMIT_EXCEEDED', `每人總共只有 ${voting.votes_per_user} 票，請先從其他店收回票數`)
    }
  }
  return json({ item: await readPlaceItem(env, placeId), settings: { voting } })
}
