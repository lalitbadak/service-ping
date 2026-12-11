import { prepareBarcodeImage } from './photos.js'

export const maxBarcodeLength = 500

export async function readBarcodePhoto(file, signal) {
  const image = await prepareBarcodeImage(file)
  signal.throwIfAborted()
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./barcode-worker.js', import.meta.url), { type: 'module' })
    const timeout = setTimeout(() => fail('Barcode reading took too long. Try a closer photo.'), 30_000)

    function cleanUp() {
      clearTimeout(timeout)
      signal.removeEventListener('abort', cancel)
      worker.terminate()
    }

    function cancel() {
      cleanUp()
      reject(signal.reason)
    }

    function fail(message) {
      cleanUp()
      reject(new Error(message))
    }

    worker.onmessage = ({ data }) => {
      if (data.error) {
        fail(data.error)
        return
      }
      cleanUp()
      resolve(data.codes)
    }
    worker.onerror = () => fail('The barcode reader could not start. Reload the app and try again.')
    signal.addEventListener('abort', cancel, { once: true })
    worker.postMessage(image, [image.data.buffer])
  })
}
