import { copyFile, mkdir, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
const core = new URL('node_modules/tesseract.js-core/', root)
const destination = new URL('public/ocr/', root)

await mkdir(destination, { recursive: true })
const localAssets = (await readdir(core))
  .filter(name => /-lstm\.wasm(?:\.js)?$/.test(name) || name === 'LICENSE')
  .map(name => [new URL(name, core), name])

localAssets.push(
  [new URL('node_modules/tesseract.js/dist/worker.min.js', root), 'worker.min.js'],
  [new URL('node_modules/tesseract.js/dist/worker.min.js.LICENSE.txt', root), 'worker.min.js.LICENSE.txt'],
  [new URL('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', root), 'eng.traineddata.gz'],
)

await Promise.all(localAssets.map(([source, name]) =>
  copyFile(fileURLToPath(source), fileURLToPath(new URL(name, destination))),
))
