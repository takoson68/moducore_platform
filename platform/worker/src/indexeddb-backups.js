const MAX_BYTES = 16 * 1024 * 1024
const CHUNK_BYTES = 96 * 1024

export function isLocalBackupRequest(request) {
  const hostname = new URL(request.url).hostname.toLowerCase()
  if (hostname === 'localhost' || hostname === '0.0.0.0' || hostname === '::1' || hostname === '[::1]') return true
  if (/^127\./.test(hostname) || /^10\./.test(hostname) || /^192\.168\./.test(hostname)) return true
  const match = /^172\.(\d+)\./.exec(hostname)
  return Boolean(match && Number(match[1]) >= 16 && Number(match[1]) <= 31)
}

function json(value, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } })
}

// 只保存原始備份與伺服器來源資訊，不解析 IndexedDB 的業務資料。
export class ProjectIndexedDbBackups {
  constructor(state) { this.state = state }

  async fetch(request) {
    if (request.headers.get('X-Backup-Internal') !== '1') return json({ success: false }, 404)
    const storage = this.state.storage
    const url = new URL(request.url)
    if (request.method === 'GET') {
      const id = url.searchParams.get('id')
      if (!id) {
        const entries = await storage.list({ prefix: 'entry:', reverse: true })
        return json({ success: true, backups: [...entries.values()] })
      }
      if (!/^\d{13}-[a-f0-9-]{36}$/.test(id)) return json({ success: false, error: { message: '備份識別無效。' } }, 400)
      const entry = await storage.get(`entry:${id}`)
      if (!entry) return json({ success: false, error: { message: '找不到備份。' } }, 404)
      const bytes = new Uint8Array(entry.size)
      for (let index = 0; index < entry.chunks; index += 1) {
        const chunk = await storage.get(`file:${id}:${index}`)
        if (!chunk) return json({ success: false, error: { message: '備份檔案不完整。' } }, 503)
        bytes.set(new Uint8Array(chunk), index * CHUNK_BYTES)
      }
      return new Response(bytes, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
    }
    if (request.method !== 'POST') return json({ success: false }, 405)
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return json({ success: false, error: { message: '請上傳 JSON 備份。' } }, 415)
    const reader = request.body?.getReader()
    if (!reader) return json({ success: false }, 400)
    const chunks = []
    let size = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_BYTES) {
        await reader.cancel()
        return json({ success: false, error: { message: '整包備份上限為 16 MiB。' } }, 413)
      }
      chunks.push(value)
    }
    if (!size) return json({ success: false }, 400)
    const bytes = new Uint8Array(size)
    let offset = 0
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
    const savedAt = new Date().toISOString()
    const id = `${Date.now()}-${crypto.randomUUID()}`
    const entry = {
      id, savedAt, size, chunks: Math.ceil(size / CHUNK_BYTES),
      uploader: request.headers.get('X-Backup-Uploader')
    }
    const keys = []
    try {
      // metadata 最後提交，清單只會出現完整寫入的檔案。
      for (let index = 0; index < entry.chunks; index += 1) {
        const key = `file:${id}:${index}`
        keys.push(key)
        await storage.put(key, bytes.slice(index * CHUNK_BYTES, (index + 1) * CHUNK_BYTES))
      }
      await storage.put(`entry:${id}`, entry)
      return json({ success: true, ...entry })
    } catch {
      await storage.delete(keys)
      return json({ success: false, error: { message: '備份儲存失敗。' } }, 503)
    }
  }
}

export async function handleIndexedDbBackups(request, env, { project, username }) {
  if (!env.IDB_BACKUPS) return json({ success: false, error: { message: '此環境尚未啟用平台備份儲存。' } }, 503)
  const headers = new Headers({ 'X-Backup-Internal': '1', 'X-Backup-Uploader': username })
  if (request.headers.has('Content-Type')) headers.set('Content-Type', request.headers.get('Content-Type'))
  const object = env.IDB_BACKUPS.get(env.IDB_BACKUPS.idFromName(`project:${project}`))
  return object.fetch(new Request(`https://backup/${new URL(request.url).search}`, {
    method: request.method, headers, body: request.body, duplex: 'half'
  }))
}
