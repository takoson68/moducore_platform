// 容量單位待合作方確認，先採十進位上限。兩版統一使用 JPEG。
const mime = 'image/jpeg'
const qualities = [0.88, 0.8, 0.7, 0.58, 0.45]

function encode(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob?.type === mime && blob.size) resolve(blob)
      else reject(new Error('無法產生 JPEG，請改選其他照片。'))
    }, mime, quality)
  })
}

async function resize(image, maxEdge, maxBytes, signal) {
  const canvas = document.createElement('canvas')
  const longest = Math.max(image.width, image.height)
  try {
    for (let edge = Math.min(maxEdge, longest); edge > 0; edge = Math.floor(edge * 0.85)) {
      signal.throwIfAborted()
      canvas.width = Math.max(1, Math.round(image.width * edge / longest))
      canvas.height = Math.max(1, Math.round(image.height * edge / longest))
      const context = canvas.getContext('2d')
      if (!context) throw new Error('裝置記憶體不足，請改選較小的照片。')
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.imageSmoothingQuality = 'high'
      // 只重繪校正方向後的像素，不複製原檔的 EXIF 或 GPS。
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      for (const quality of qualities) {
        const blob = await encode(canvas, quality)
        signal.throwIfAborted()
        if (blob.size <= maxBytes) {
          return { blob, metadata: { file_size: blob.size, width: canvas.width, height: canvas.height } }
        }
      }
    }
    throw new Error('壓縮後仍超過容量限制，請換一張照片。')
  } finally {
    canvas.width = canvas.height = 0
  }
}

export async function preparePhoto(file, signal = new AbortController().signal) {
  signal.throwIfAborted()
  const heic = /\.(heic|heif)$/i.test(file.name) || /^image\/hei[cf]/i.test(file.type)
  if (!heic && !/^image\/(jpeg|png|webp)$/i.test(file.type)) {
    throw new Error('請選擇 JPEG、PNG、WebP 或裝置支援的 HEIC／HEIF 照片。')
  }
  let image
  try {
    image = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error(heic ? '裝置無法解碼這張 HEIC／HEIF，請先轉成 JPEG 再選取。' : '無法讀取照片，請確認檔案完整或改選其他照片。')
  }
  try {
    const display = await resize(image, 1600, 2000000, signal)
    const thumbnail = await resize(image, 480, 300000, signal)
    return {
      display: display.blob,
      thumbnail: thumbnail.blob,
      metadata: { mime_type: mime, display: display.metadata, thumbnail: thumbnail.metadata }
    }
  } finally {
    image.close()
  }
}
