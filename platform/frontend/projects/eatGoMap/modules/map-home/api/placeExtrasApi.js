import { getPartnerToken } from './partnerApi.js'

// 我們自己的 eatGoMap Worker（新店探索／推薦標記、排行與投票）。以合作方 token 驗證身分；
// 本機開發連 8790 的本機 Worker，部署後走同網域 /api。
const WORKER_BASE = import.meta.env.DEV ? 'http://localhost:8790' : ''

async function requestWorker(path, options = {}) {
  const token = getPartnerToken()
  if (!token) throw new Error('請先登入才能使用新店探索與排行')
  const response = await fetch(`${WORKER_BASE}${path}`, {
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
    throw error
  }
  return payload
}

export async function listPlaceExtras() {
  const payload = await requestWorker('/api/eatgomap/place-extras')
  return { items: Array.isArray(payload?.items) ? payload.items : [], settings: payload?.settings || {} }
}

export async function putPlaceMark(placeId, kind) {
  const payload = await requestWorker('/api/eatgomap/place-marks', {
    method: 'PUT',
    body: JSON.stringify({ placeId, kind })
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
