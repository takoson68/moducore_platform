import test, { after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

// 只載入實際 API 模組。測試全程攔截 Laravel 與 R2，不使用站台憑證。
const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true } })
after(() => server.close())
const { fetchCheckInPhotos, deleteCheckInPhoto, transferPhoto, completeCheckInPhotos, readCover, fetchCover, saveCover, deleteCover } = await server.ssrLoadModule('/projects/eatGoMap/modules/map-home/api/photoUploadApi.js')
const display = new Blob(['full'], { type: 'image/jpeg' })
const thumbnail = new Blob(['sm'], { type: 'image/jpeg' })
const metadata = {
  mime_type: display.type,
  display: { file_size: display.size, width: 1600, height: 1200 },
  thumbnail: { file_size: thumbnail.size, width: 480, height: 360 }
}
const photo = { display, thumbnail, metadata }
let controller, intent, puts, requests, token, status, progress
function target(name) {
  return { url: 'https://mock.r2.cloudflarestorage.com/' + name + '?test=1', headers: { 'Content-Type': display.type } }
}
beforeEach(() => {
  controller = new AbortController()
  puts = []
  requests = []
  progress = []
  token = 'mock'
  status = [200, 200]
  intent = { upload_id: 'example', expires_at: new Date(Date.now() + 600000).toISOString(), display: target('display'), thumbnail: target('thumbnail') }
})
globalThis.window = { localStorage: { getItem: () => token } }
globalThis.fetch = async (url, options) => {
  requests.push({ url, ...options, body: options.body ? JSON.parse(options.body) : undefined })
  return Response.json({ data: url.includes('/check-ins/') && options.method === 'POST' ? { uploads: [intent] } : intent })
}
globalThis.XMLHttpRequest = class {
  upload = {}
  headers = {}
  open(method, url) { this.method = method; this.url = url }
  setRequestHeader(key, value) { this.headers[key] = value }
  getResponseHeader(name) { return name === 'ETag' ? 'tag-' + puts.length : null }
  abort() { this.onabort(); this.onloadend() }
  send(blob) {
    puts.push({ method: this.method, url: this.url, headers: this.headers, blob })
    this.upload.onprogress({ loaded: blob.size })
    this.status = status.shift()
    if (this.status === 'cancel') return controller.abort()
    this.onload()
    this.onloadend()
  }
}
function run(kind = 'place') {
  return transferPhoto({ kind, id: 7, photo, signal: controller.signal, onProgress: (v, n) => progress.push([v, n]) })
}

for (const kind of ['place', 'checkIn']) {
  test(kind + ' 只向合作方提交規格，兩版原樣 PUT 且隔離登入標頭', async () => {
    const receipt = await run(kind)
    assert.equal(requests.length, 1)
    const request = requests[0]
    assert.equal(request.method, 'POST')
    assert.ok(request.url.endsWith(kind === 'place' ? '/places/7/cover-photo/upload-request' : '/check-ins/7/photo-upload-requests'))
    assert.deepEqual(request.body, kind === 'place' ? metadata : { photos: [metadata] })
    assert.equal(request.headers.authorization, 'Bearer mock')
    assert.deepEqual(puts, ['display', 'thumbnail'].map(v => ({ method: 'PUT', ...intent[v], blob: photo[v] })))
    assert.deepEqual(receipt, { upload_id: 'example', etags: { display: 'tag-1', thumbnail: 'tag-2' } })
    assert.deepEqual(progress.map(([v]) => v), ['display', 'display', 'thumbnail', 'thumbnail'])
  })
}

test('簽名過期不發出 PUT', async () => {
  intent.expires_at = new Date(0).toISOString()
  await assert.rejects(run(), /過期/)
  assert.equal(puts.length, 0)
})
test('兩份標頭必須在第一份傳輸前通過檢查', async () => {
  intent.thumbnail.headers.Authorization = '不可轉送'
  await assert.rejects(run(), /標頭/)
  assert.equal(puts.length, 0)
})
test('縮圖失敗不回傳完成憑證或自動重傳', async () => {
  status = [200, 403]
  await assert.rejects(run(), /403/)
  assert.equal(puts.length, 2)
  assert.equal(requests.length, 1)
})
test('取消第一份即停止後續傳輸', async () => {
  status = ['cancel']
  await assert.rejects(run(), { name: 'AbortError' })
  assert.equal(puts.length, 1)
})
test('未登入不申請', async () => {
  token = ''
  await assert.rejects(run(), /登入/)
  assert.equal(requests.length, 0)
})

test('主圖完成只送 upload_id，不附帶簽名網址與 ETag', async () => {
  await saveCover(7, 'example')
  assert.equal(requests.length, 1)
  assert.ok(requests[0].url.endsWith('/places/7/cover-photo'))
  assert.equal(requests[0].method, 'PUT')
  assert.deepEqual(requests[0].body, { upload_id: 'example' })
  assert.equal(requests[0].headers.authorization, 'Bearer mock')
  assert.equal(puts.length, 0)
})

test('刪除只呼叫地點主圖 API，不刪除地點或直連 R2', async () => {
  await deleteCover(7)
  assert.equal(requests.length, 1)
  assert.ok(requests[0].url.endsWith('/places/7/cover-photo'))
  assert.equal(requests[0].method, 'DELETE')
  assert.equal(requests[0].body, undefined)
  assert.equal(puts.length, 0)
})

test('單筆地點讀取只投影主圖縮圖及期限，區分缺欄位與明確移除', async () => {
  const cover = { thumbnail_url: 'https://photos.example/test', url_expires_at: '2026-12-22T08:00:00Z' }
  intent = { id: 7, cover_photo: { ...cover, object_key: '忽略' } }
  assert.deepEqual(await fetchCover(7), cover)
  assert.equal(requests[0].cache, 'no-store')
  assert.equal(readCover({ cover_photo: null }), null)
  assert.equal(readCover({}), undefined)
  await assert.rejects(fetchCover(8), /無法取得/)
})

test('打卡只提交成功的兩張，跳過中間失敗項並連續排序', async () => {
  await completeCheckInPhotos(22, [{ upload_id: 'first', etags: {} }, { upload_id: 'third' }])
  assert.equal(requests.length, 1)
  assert.ok(requests[0].url.endsWith('/check-ins/22/photos'))
  assert.equal(requests[0].method, 'POST')
  assert.equal(requests[0].headers.authorization, 'Bearer mock')
  assert.deepEqual(requests[0].body, { uploads: [
    { upload_id: 'first', sort_order: 1 }, { upload_id: 'third', sort_order: 2 }
  ] })
})

test('已有兩張的打卡追加一張，不重送建立打卡請求', async () => {
  await completeCheckInPhotos(22, [{ upload_id: 'retry' }], 2)
  assert.equal(requests.length, 1)
  assert.deepEqual(requests[0].body.uploads, [{ upload_id: 'retry', sort_order: 3 }])
})

test('照片全部失敗、超額、重複或無打卡編號時，不呼叫完成 API', async () => {
  const one = { upload_id: 'one' }
  await assert.rejects(completeCheckInPhotos(22, []))
  await assert.rejects(completeCheckInPhotos(22, [one], 3))
  await assert.rejects(completeCheckInPhotos(22, [one, one]))
  await assert.rejects(completeCheckInPhotos(0, [one]))
  assert.equal(requests.length, 0)
})

test('打卡照片依排序讀取，忽略物件鍵與多餘欄位', async () => {
  const row = { display_url: target('display').url, thumbnail_url: target('thumbnail').url, object_key: 'private' }
  intent = { photos: [{ ...row, id: 9, sort_order: 2 }, { ...row, id: 8, sort_order: 1 }] }
  const rows = await fetchCheckInPhotos(22, controller.signal)
  assert.deepEqual(rows.map(item => item.id), ['8', '9'])
  assert.equal(rows[0].object_key, undefined)
  assert.equal(requests[0].cache, 'no-store')
  assert.ok(requests[0].url.endsWith('/check-ins/22/photos'))
})

test('打卡照片區分空清單與錯誤回應', async () => {
  intent = []
  assert.deepEqual(await fetchCheckInPhotos(22, controller.signal), [])
  intent = [{ id: 1, display_url: 'http://example.com' }]
  await assert.rejects(fetchCheckInPhotos(22, controller.signal))
})

test('單張刪除只送指定打卡及照片 ID', async () => {
  assert.throws(() => deleteCheckInPhoto(22, '../3'))
  await deleteCheckInPhoto(22, 'photo-3')
  assert.equal(requests.length, 1)
  assert.ok(requests[0].url.endsWith('/check-ins/22/photos/photo-3'))
  assert.equal(requests[0].method, 'DELETE')
})
