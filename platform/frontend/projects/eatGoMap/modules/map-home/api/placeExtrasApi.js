import { getPartnerToken } from './partnerApi.js'

// 共用功能使用合作方 token，開發環境由 Vite 代理到 eatGoMap Worker。
export async function requestWorker(path, options = {}) {
  const token = getPartnerToken()
  if (!token) throw new Error('請先登入 EatGoMap。')
  const response = await fetch(path, {
    ...options,
    headers: {
      accept: 'application/json',
      authorization: `Bearer ${token}`,
      ...(options.body ? { 'content-type': 'application/json' } : {})
    }
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(payload?.error?.message || `eatGoMap API 請求失敗（HTTP ${response.status}）`)
    error.status = response.status
    error.code = payload?.error?.code
    throw error
  }
  return payload
}

export async function listPlaceExtras() {
  const payload = await requestWorker('/api/eatgomap/place-extras')
  return {
    items: Array.isArray(payload?.items) ? payload.items : [],
    themes: Array.isArray(payload?.themes) ? payload.themes : [],
    settings: payload?.settings || {}
  }
}

// 推薦需帶推薦指數 level（1 可以去、2 跟你說要去、3 必須去）；新店探索不帶
export async function putPlaceMark(placeId, kind, level) {
  const payload = await requestWorker('/api/eatgomap/place-marks', {
    method: 'PUT',
    body: JSON.stringify(kind === 'recommend' ? { placeId, kind, level } : { placeId, kind })
  })
  return payload?.item
}

export async function deletePlaceMark(placeId, kind) {
  const query = new URLSearchParams({ placeId: String(placeId), kind })
  const payload = await requestWorker(`/api/eatgomap/place-marks?${query}`, { method: 'DELETE' })
  return payload?.item
}

export async function putPlaceRanking(placeId) {
  const payload = await requestWorker('/api/eatgomap/place-ranking', {
    method: 'PUT',
    body: JSON.stringify({ placeId })
  })
  return payload?.item
}

export async function deletePlaceRanking(placeId) {
  const query = new URLSearchParams({ placeId: String(placeId) })
  const payload = await requestWorker(`/api/eatgomap/place-ranking?${query}`, { method: 'DELETE' })
  return payload?.item
}

export async function putPlaceVotes(placeId, votes) {
  return requestWorker('/api/eatgomap/place-votes', {
    method: 'PUT',
    body: JSON.stringify({ placeId, votes })
  })
}

export async function createTheme(name) {
  const payload = await requestWorker('/api/eatgomap/themes', {
    method: 'POST',
    body: JSON.stringify({ name })
  })
  return payload?.theme
}

export async function putPlaceTheme(placeId, themeId) {
  const payload = await requestWorker('/api/eatgomap/place-themes', {
    method: 'PUT',
    body: JSON.stringify({ placeId, themeId })
  })
  return payload?.item
}

export async function deletePlaceTheme(placeId, themeId) {
  const query = new URLSearchParams({ placeId: String(placeId), themeId: String(themeId) })
  const payload = await requestWorker(`/api/eatgomap/place-themes?${query}`, { method: 'DELETE' })
  return payload?.item
}

export async function listWebLinks() {
  return requestWorker('/api/eatgomap/web-links', { signal: AbortSignal.timeout(20000) })
}

export async function createWebLink(input) {
  return requestWorker('/api/eatgomap/web-links', { method: 'POST', body: JSON.stringify(input) })
}

export async function updateWebLink(id, input) {
  return requestWorker('/api/eatgomap/web-links?id=' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(input) })
}

export async function updateWebLinkIntent(id, intentLevel) {
  return requestWorker('/api/eatgomap/web-links/intent?id=' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify({ intent_level: intentLevel }) })
}

export async function deleteWebLink(id) {
  return requestWorker('/api/eatgomap/web-links?id=' + encodeURIComponent(id), { method: 'DELETE' })
}

export async function linkWebLinkPlace(id, placeId) {
  return requestWorker('/api/eatgomap/web-links/places?id=' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify({ place_id: placeId }) })
}

export async function unlinkWebLinkPlace(id, placeId) {
  return requestWorker(`/api/eatgomap/web-links/places?${new URLSearchParams({ id, place_id: placeId })}`, { method: 'DELETE' })
}

export async function refreshWebLinkPreview(id, missing = false) {
  return requestWorker('/api/eatgomap/web-links/preview?id=' + encodeURIComponent(id) + (missing ? '&missing=1' : ''), { method: 'POST' })
}
