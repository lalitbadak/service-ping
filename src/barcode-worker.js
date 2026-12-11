import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'
import readerWasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

prepareZXingModule({
  overrides: {
    locateFile: (path, prefix) => path.endsWith('.wasm') ? readerWasmUrl : prefix + path,
  },
})

self.onmessage = async ({ data: image }) => {
  try {
    const results = await readBarcodes(image, {
      tryHarder: true,
      tryRotate: true,
      tryInvert: true,
      maxNumberOfSymbols: 5,
      textMode: 'Plain',
    })
    const codes = new Map()
    for (const result of results) {
      const text = result.text.trim()
      if (result.isValid && text) codes.set(text, { text, format: result.format })
    }
    self.postMessage({ codes: [...codes.values()] })
  } catch {
    self.postMessage({ error: 'The barcode reader could not start. Reload the app and try again.' })
  }
}
