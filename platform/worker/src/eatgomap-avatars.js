import { requireWebUser } from './eatgomap-partner.js'
import { HttpError, json } from './response.js'

const limit = 500000
function invalid() {
  throw new HttpError(422, 'INVALID_AVATAR', '請使用 1024 像素以內的正方形 JPEG。')
}

// 只收瀏覽器重新編碼的單次掃描 JPEG，拒絕 EXIF、註解及尾隨資料。
function validate(bytes) {
  const word = i => bytes[i] * 256 + bytes[i + 1]
  if (word(0) !== 0xffd8) invalid()
  let frame = false
  for (let i = 2; i + 4 < bytes.length;) {
    if (bytes[i++] !== 255) invalid()
    const marker = bytes[i++]
    const length = word(i)
    if (length < 2 || i + length > bytes.length) invalid()
    if (marker === 0xc0) {
      const edge = word(i + 3)
      if (frame || length !== 17 || bytes[i + 2] !== 8 || bytes[i + 7] !== 3 ||
          !edge || edge > 1024 || edge !== word(i + 5)) invalid()
      frame = true
    } else if (marker === 0xda) {
      if (!frame || length !== 12 || i + length + 2 >= bytes.length) invalid()
      for (let j = i + length; j < bytes.length; j++) {
        if (bytes[j] !== 255) continue
        const code = bytes[++j]
        if (code === 217 && j === bytes.length - 1) return
        if (code !== 0 && !(code >= 208 && code <= 215)) invalid()
      }
      invalid()
    } else if (marker === 0xe0) {
      if (length !== 16 || word(i + 2) !== 0x4a46 || word(i + 4) !== 0x4946) invalid()
    } else if (![0xdb, 0xc4, 0xdd].includes(marker)) invalid()
    i += length
  }
  invalid()
}

async function readImage(request) {
  if (request.headers.get('content-type') !== 'image/jpeg') throw new HttpError(415, 'JPEG_REQUIRED', '只接受 JPEG 頭像。')
  const tooLarge = () => new HttpError(413, 'AVATAR_TOO_LARGE', '頭像不可超過 500 KB。')
  if (Number(request.headers.get('content-length')) > limit * 2) throw tooLarge()
  if (!request.body) invalid()
  const reader = request.body.getReader()
  const bytes = new Uint8Array(limit)
  let size = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    if (size + value.length > limit) {
      await reader.cancel()
      throw tooLarge()
    }
    bytes.set(value, size)
    size += value.length
  }
  validate(bytes.subarray(0, size))
  return bytes.buffer.slice(0, size)
}

export async function listAvatars(request, env) {
  const viewer = await requireWebUser(request, env)
  const { results } = await env.DB.prepare('SELECT user_id, version, image IS NOT NULL AS present FROM eatgomap_member_avatars').all()
  return json({ viewer: viewer.id, items: results })
}

export async function avatarImage(request, env) {
  await requireWebUser(request, env)
  const params = new URL(request.url).searchParams
  const bytes = await env.DB.prepare('SELECT image FROM eatgomap_member_avatars WHERE user_id = ? AND version = ?')
    .bind(params.get('id'), params.get('v')).first('image')
  if (!bytes) throw new HttpError(404, 'AVATAR_MISSING', '找不到此版本的頭像。')
  return new Response(new Uint8Array(bytes), { headers: {
    'content-type': 'image/jpeg', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff'
  } })
}

export async function saveAvatar(request, env) {
  const { id } = await requireWebUser(request, env)
  const params = new URL(request.url).searchParams
  const version = Number(params.get('v'))
  if (!params.has('v') || !Number.isSafeInteger(version) || version < 0 || Number(params.get('id')) !== id) {
    throw new HttpError(400, 'INVALID_AVATAR_TARGET', '請重新確認目前會員及頭像版本。')
  }
  const image = request.method === 'DELETE' ? null : await readImage(request)
  const result = version === 0
    ? await env.DB.prepare('INSERT OR IGNORE INTO eatgomap_member_avatars VALUES (?, 1, ?)').bind(id, image).run()
    : await env.DB.prepare('UPDATE eatgomap_member_avatars SET image = ?, version = version + 1 WHERE user_id = ? AND version = ?')
      .bind(image, id, version).run()
  if (!result.meta.changes) throw new HttpError(409, 'AVATAR_CONFLICT', '頭像已更新，請重新確認後再試。')
  return json({ user_id: id, version: version + 1, present: image !== null })
}
