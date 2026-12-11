const imageTypes = ['image/jpeg', 'image/png', 'image/webp']
export const photoAccept = imageTypes.join(',')
const maxUploadBytes = 15_000_000
const maxStoredBytes = 150_000

function drawImage(bitmap, longestSide) {
  const scale = Math.min(1, longestSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d', { alpha: false })
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas
}

function toJpeg(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob?.type === 'image/jpeg') resolve(blob)
      else reject(new Error('This image could not be saved. Try another photo.'))
    }, 'image/jpeg', quality)
  })
}

async function checkPhoto(file) {
  if (!imageTypes.includes(file.type)) throw new Error('Choose a JPG, PNG or WebP photo.')
  if (file.size > maxUploadBytes) throw new Error('Choose a photo smaller than 15 MB.')
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const signature = Array.from(bytes).map(byte => byte.toString(16).padStart(2, '0')).join('')
  const valid = {
    'image/jpeg': signature.startsWith('ffd8ff'),
    'image/png': signature.startsWith('89504e470d0a1a0a'),
    'image/webp': signature.startsWith('52494646') && signature.slice(16, 24) === '57454250',
  }[file.type]
  if (!valid) throw new Error('This file is not a supported photo.')
}

async function openPhoto(file) {
  await checkPhoto(file)
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('This photo could not be opened. Try taking it again.')
  }
}

export async function prepareBarcodeImage(file) {
  const bitmap = await openPhoto(file)
  try {
    const canvas = drawImage(bitmap, 2400)
    return canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
  } finally {
    bitmap.close()
  }
}

export async function preparePhoto(file) {
  const bitmap = await openPhoto(file)
  try {
    const scanImage = await toJpeg(drawImage(bitmap, 2400), 0.94)
    for (const [size, quality] of [[1200, 0.76], [1200, 0.65], [1024, 0.68], [880, 0.63], [640, 0.55], [480, 0.5]]) {
      const photo = await toJpeg(drawImage(bitmap, size), quality)
      if (photo.size <= maxStoredBytes) return { photo, scanImage }
    }
    throw new Error('This photo could not be compressed enough. Try a closer crop.')
  } finally {
    bitmap.close()
  }
}

export async function recognizePhoto(photo, signal, onProgress) {
  const { createWorker, OEM, PSM } = await import('tesseract.js')
  signal.throwIfAborted()
  const base = new URL(import.meta.env.BASE_URL + 'ocr/', location.origin).href
  let rejectStopped
  const stopped = new Promise((_, reject) => { rejectStopped = reject })
  const abort = () => rejectStopped(signal.reason)
  signal.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(() => rejectStopped(new Error('Photo reading took too long.')), 60_000)
  let worker
  const initialization = createWorker('eng', OEM.LSTM_ONLY, {
    workerPath: base + 'worker.min.js',
    corePath: base,
    langPath: base,
    workerBlobURL: false,
    errorHandler: error => rejectStopped(new Error(String(error))),
    logger: step => {
      if (step.status === 'recognizing text') onProgress(Math.round(step.progress * 100))
    },
  })

  try {
    worker = await Promise.race([initialization, stopped])
    await Promise.race([worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO }), stopped])
    const result = await Promise.race([worker.recognize(photo, { rotateAuto: true }), stopped])
    return result.data.text
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', abort)
    if (worker) await worker.terminate()
    else void initialization.then(lateWorker => lateWorker.terminate()).catch(() => {})
  }
}
