// 先修正方向再裁切。座標以短邊為單位，縮放後仍須填滿方形。
export function avatarCrop(width, height, zoom = 1, x = 0, y = 0) {
  const short = Math.min(width, height)
  const size = Math.max(1, Math.floor(short / Math.max(1, zoom)))
  const offset = (length, delta) => Math.max(0, Math.min(length - size, Math.floor((length - size) / 2 + short * delta)))
  return { left: offset(width, x), top: offset(height, y), size }
}

export async function decodeAvatar(file) {
  if (file.size > 20000000) throw new Error('請選擇 20 MB 以內的原圖。')
  if (!/^image\/(jpeg|webp|png|heic|heif)$/i.test(file.type) && !/\.hei[cf]$/i.test(file.name)) {
    throw new Error('請選擇 JPG、PNG、WebP 或裝置支援的 HEIC 照片。')
  }
  const header = new Uint8Array(await file.slice(0, 32).arrayBuffer())
  const tag = String.fromCharCode(...header)
  if (!(header[0] === 255 && header[1] === 216 || tag.startsWith('\x89PNG') || tag.slice(8,12) === 'WEBP' || tag.slice(4,8) === 'ftyp')) {
    throw new Error('無法辨識圖片內容。')
  }
  if (tag.slice(12,16) === 'VP8X' && (header[20] & 2)) throw new Error('請選擇靜態照片。')
  if (tag.startsWith('\x89PNG')) {
    const data = new DataView(await file.arrayBuffer())
    for (let i = 8; i + 8 <= data.byteLength; i += 12 + data.getUint32(i)) {
      if (data.getUint32(i + 4) === 0x6163544c) throw new Error('請選擇靜態照片。')
      if (data.getUint32(i + 4) === 0x49444154) break
    }
  }
  let image
  try { image = await createImageBitmap(file, { imageOrientation: 'from-image' }) }
  catch { throw new Error('裝置無法讀取照片，請改用 JPG 或 PNG。') }
  if (image.width * image.height > 50000000) {
    image.close()
    throw new Error('原圖超過 5,000 萬像素，請換一張照片。')
  }
  return image
}

export function paintAvatar(canvas, image, crop, edge) {
  canvas.width = canvas.height = edge
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, edge, edge)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, crop.left, crop.top, crop.size, crop.size, 0, 0, edge, edge)
}

// 部分瀏覽器會附加色彩描述與拍攝資訊，只保留解碼所需區段。
async function stripMetadata(blob) {
  const data = new Uint8Array(await blob.arrayBuffer())
  const parts = [data.slice(0, 2)]
  for (let i = 2; i + 3 < data.length;) {
    const marker = data[i + 1]
    if (marker === 0xda) {
      parts.push(data.subarray(i))
      return new Blob(parts, { type: 'image/jpeg' })
    }
    const next = i + 2 + data[i + 2] * 256 + data[i + 3]
    if (!(marker >= 224 && marker <= 239) && marker !== 254) parts.push(data.subarray(i, next))
    i = next
  }
  throw new Error('無法處理 JPEG，請重新選圖。')
}

export async function encodeAvatar(image, crop) {
  const canvas = document.createElement('canvas')
  try {
    for (let edge = Math.min(crop.size, 1024); edge > 0; edge = Math.floor(edge * .8)) {
      paintAvatar(canvas, image, crop, edge)
      for (const quality of [.92, .84, .74, .62, .5]) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
        if (!blob || blob.type !== 'image/jpeg') throw new Error('無法產生頭像，請換一張照片。')
        if (blob.size <= 500000) return stripMetadata(blob)
      }
    }
    throw new Error('圖片壓縮失敗。')
  } finally { canvas.width = canvas.height = 0 }
}
