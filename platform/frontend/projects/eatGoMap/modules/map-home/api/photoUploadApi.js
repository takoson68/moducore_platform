import { getPartnerToken, requestPartnerApi } from './partnerApi.js'

const versions = ['display', 'thumbnail']

// 一張照片一份申請。批次對應規則尚未確認，不依位置配對多張照片。
function parseIntent(payload, kind, mime) {
  const data = payload?.data ?? payload
  const entries = kind === 'checkIn' ? (data?.uploads ?? data) : [data]
  const item = Array.isArray(entries) && entries.length === 1 ? entries[0] : null
  const expires = Date.parse(item?.expires_at ?? data?.expires_at)
  if (!item || typeof item.upload_id !== 'string' || !item.upload_id.trim() || !Number.isFinite(expires)) {
    throw new Error('上傳申請回應缺少識別碼或有效期限。')
  }
  const targets = {}
  for (const version of versions) {
    const target = item[version] ?? item.urls?.[version]
    const url = URL.parse(target?.url)
    if (!url || url.protocol !== 'https:' || !url.hostname.endsWith('.r2.cloudflarestorage.com') ||
        url.username || url.password || url.hash || !url.search) {
      throw new Error('無法確認 R2 上傳網址。')
    }
    const headers = Object.entries(target.headers ?? {})
    // Julie 提供的 R2 CORS 只允許 Content-Type，絕不轉送 Laravel 的身分標頭。
    if (headers.length !== 1 || headers[0][0].toLowerCase() !== 'content-type' || headers[0][1] !== mime) {
      throw new Error('簽名要求的上傳標頭與圖片規格不符。')
    }
    targets[version] = { url: target.url, headers }
  }
  if (targets.display.url === targets.thumbnail.url) throw new Error('兩個版本的上傳網址重複。')
  return { upload_id: item.upload_id, expires, targets }
}

function putBlob(target, blob, remaining, signal, progress) {
  signal.throwIfAborted()
  if (remaining <= 0) throw new Error('上傳網址已過期，請重新申請。')
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    const cancel = () => xhr.abort()
    xhr.open('PUT', target.url)
    xhr.timeout = Math.min(90000, remaining)
    for (const [name, value] of target.headers) xhr.setRequestHeader(name, value)
    xhr.upload.onprogress = event => progress(Math.min(event.loaded, blob.size))
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(xhr.getResponseHeader('ETag'))
      else reject(new Error('R2 拒絕上傳（HTTP ' + xhr.status + '）。'))
    }
    xhr.onerror = () => reject(new Error('無法連到 R2，請檢查連線與跨來源設定。'))
    xhr.ontimeout = () => reject(new Error('R2 上傳逾時或網址已過期。'))
    xhr.onabort = () => reject(signal.reason)
    xhr.onloadend = () => signal.removeEventListener('abort', cancel)
    signal.addEventListener('abort', cancel, { once: true })
    xhr.send(blob)
  })
}

// 只回傳雙版本已傳輸的憑證，不在這裡建立照片、替換主圖或重送文字打卡。
export async function transferPhoto({ kind, id, photo, signal, onProgress }) {
  signal.throwIfAborted()
  const token = getPartnerToken()
  if (!token || !Number.isSafeInteger(id) || id <= 0 || !['place', 'checkIn'].includes(kind)) {
    throw new Error('請先登入並選擇已儲存的地點或打卡。')
  }
  const metadata = photo.metadata
  const checkIn = kind === 'checkIn'
  const path = checkIn ? `/check-ins/${id}/photo-upload-requests` : `/places/${id}/cover-photo/upload-request`
  let response
  try {
    response = await requestPartnerApi(path, {
      method: 'POST',
      body: JSON.stringify(checkIn ? { photos: [metadata] } : metadata),
      signal: AbortSignal.any([signal, AbortSignal.timeout(60000)])
    })
  } catch (error) {
    signal.throwIfAborted()
    throw new Error(error.status ? '申請上傳失敗（HTTP ' + error.status + '）。' : '申請上傳未取得回應，請稍後再試。')
  }
  signal.throwIfAborted()
  const intent = parseIntent(response, kind, metadata.mime_type)
  const etags = {}
  const total = photo.display.size + photo.thumbnail.size
  let sent = 0
  for (const version of versions) {
    if (token !== getPartnerToken()) throw new Error('登入狀態已變更，已停止上傳。')
    const blob = photo[version]
    const progress = bytes => onProgress(version, Math.min(99, Math.floor((sent + bytes) * 100 / total)))
    progress(0)
    etags[version] = await putBlob(intent.targets[version], blob, intent.expires - Date.now(), signal, progress)
    sent += blob.size
    signal.throwIfAborted()
  }
  if (token !== getPartnerToken()) throw new Error('登入狀態已變更。')
  return { upload_id: intent.upload_id, etags }
}

// 只保留顯示所需的短效網址，不保存物件路徑或整份簽名回應。
export function readCover(place) {
  const cover = place?.cover_photo
  if (cover === null) return null
  if (!cover || typeof cover.thumbnail_url !== 'string' || !cover.thumbnail_url.startsWith('https://')) return undefined
  return { thumbnail_url: cover.thumbnail_url, url_expires_at: cover.url_expires_at }
}

export async function fetchCover(id) {
  const payload = await requestPartnerApi(`/places/${id}`, { signal: AbortSignal.timeout(20000), cache: 'no-store' })
  const place = payload?.data?.place ?? payload?.data ?? payload
  const cover = readCover(place)
  if (Number(place?.id) !== id || cover === undefined) throw new Error('無法取得這個地點的主圖狀態。')
  return cover
}

export function saveCover(id, uploadId) {
  if (!uploadId?.trim()) throw new Error('缺少上傳識別碼。')
  return requestPartnerApi(`/places/${id}/cover-photo`, {
    method: 'PUT', body: JSON.stringify({ upload_id: uploadId }), signal: AbortSignal.timeout(30000)
  })
}

export function deleteCover(id) {
  return requestPartnerApi(`/places/${id}/cover-photo`, { method: 'DELETE', signal: AbortSignal.timeout(30000) })
}

// 同一輪只提交兩版都成功的照片。先前已儲存的照片保留原位。
export async function completeCheckInPhotos(id, receipts, existing = 0) {
  if (!Number.isSafeInteger(id) || id <= 0 || !Number.isInteger(existing) || existing < 0 ||
      !receipts.length || existing + receipts.length > 3) throw new Error('請確認打卡編號及照片數量。')
  const uploads = receipts.map(({ upload_id }, index) => ({ upload_id, sort_order: existing + index + 1 }))
  if (uploads.some(item => !item.upload_id?.trim()) || new Set(uploads.map(item => item.upload_id)).size !== uploads.length) {
    throw new Error('照片上傳識別碼缺漏或重複。')
  }
  return requestPartnerApi(`/check-ins/${id}/photos`, {
    method: 'POST', body: JSON.stringify({ uploads }), signal: AbortSignal.timeout(30000)
  })
}

function photoPathId(id) {
  if (!/^[a-z0-9_-]+$/i.test(String(id ?? '')) || !['string', 'number'].includes(typeof id)) {
    throw new Error('照片或打卡識別碼無效。')
  }
  return String(id)
}

export async function fetchCheckInPhotos(checkInId, signal) {
  const payload = await requestPartnerApi('/check-ins/' + photoPathId(checkInId) + '/photos', {
    cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(20000)])
  })
  const data = payload?.data ?? payload
  const rows = data?.photos ?? data
  if (!Array.isArray(rows)) throw new Error('無法辨識打卡照片清單。')
  const ids = new Set()
  return rows.map((row, i) => {
    const id = photoPathId(row.id ?? row.photo_id)
    const display = row.display_url ?? row.display?.url
    const thumbnail = row.thumbnail_url ?? row.thumbnail?.url
    if (ids.has(id) || [display, thumbnail].some(url => URL.parse(url)?.protocol !== 'https:')) {
      throw new Error('打卡照片資料不完整。')
    }
    ids.add(id)
    const expiry = row.url_expires_at ?? row.expires_at ?? data.url_expires_at ?? data.expires_at
    return { id, display, thumbnail, order: Number(row.sort_order ?? i + 1), expires: Date.parse(expiry) || Date.now() + 300000 }
  }).sort((a, b) => a.order - b.order)
}

export function deleteCheckInPhoto(checkInId, photoId) {
  return requestPartnerApi('/check-ins/' + photoPathId(checkInId) + '/photos/' + photoPathId(photoId), {
    method: 'DELETE', signal: AbortSignal.timeout(20000)
  })
}
