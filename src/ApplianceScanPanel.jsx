import { useEffect, useRef, useState } from 'react'
import { Camera, Download, ImagePlus, ScanBarcode, ScanText } from 'lucide-react'
import { photoAccept } from './photos.js'
import { downloadBlob } from './reminders.js'

const scanModes = [
  { key: 'document', title: 'Scan photo', Icon: ScanText },
  { key: 'barcode', title: 'Scan barcode', Icon: ScanBarcode },
]

export function ApplianceScanPanel({
  mode, onMode, photo, onFile, onRemove, onCancel, status, progress, barcodeChoices, onCode, saving,
}) {
  const cameraInput = useRef(null)
  const uploadInput = useRef(null)
  const [url, setUrl] = useState('')
  const [zoomed, setZoomed] = useState(false)
  const reading = status.kind === 'reading'
  const barcodeMode = mode === 'barcode'
  const cameraLabel = barcodeMode ? 'Scan with camera' : 'Take photo'
  const uploadLabel = barcodeMode ? 'Upload barcode photo' : 'Upload photo'

  useEffect(() => {
    const nextUrl = photo ? URL.createObjectURL(photo) : ''
    setUrl(nextUrl)
    setZoomed(false)
    return () => { if (nextUrl) URL.revokeObjectURL(nextUrl) }
  }, [photo])

  function picked(event) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (file) onFile(file)
  }

  return (
    <section className="photo-panel" aria-label="Appliance scanner">
      <div className="scan-modes" role="group" aria-label="Scan method">
        {scanModes.map(({ key, title, Icon }) => (
          <button key={key} type="button" aria-pressed={mode === key}
            disabled={reading || saving} onClick={() => onMode(key)}>
            <Icon size={17} aria-hidden="true" />{title}
          </button>
        ))}
      </div>
      {barcodeMode ? (
        <p>Fit one barcode or QR code in the photo, with the whole code visible.</p>
      ) : (
        <div className="photo-panel-intro">
          {url && (
            <button type="button" className="photo-preview" onClick={() => setZoomed(value => !value)}
              aria-label={zoomed ? 'Close photo preview' : 'Zoom photo'} aria-expanded={zoomed}>
              <img src={url} alt="Attached appliance document" />
            </button>
          )}
          <p>Take or upload a bill, warranty card or label to fill in readable details.</p>
        </div>
      )}
      {!barcodeMode && zoomed && url && <img className="photo-zoom" src={url} alt="Enlarged appliance document" />}
      <input ref={cameraInput} type="file" className="visually-hidden" tabIndex={-1}
        accept={photoAccept} capture="environment" onChange={picked} aria-label={cameraLabel} aria-hidden="true" />
      <input ref={uploadInput} type="file" className="visually-hidden" tabIndex={-1}
        accept={photoAccept} onChange={picked} aria-label={uploadLabel} aria-hidden="true" />
      <div className="photo-buttons">
        <button type="button" className="button button-primary button-small" disabled={reading || saving}
          onClick={() => cameraInput.current.click()}>
          <Camera size={17} aria-hidden="true" />{cameraLabel}
        </button>
        <button type="button" className="button button-secondary button-small" disabled={reading || saving}
          onClick={() => uploadInput.current.click()}>
          <ImagePlus size={17} aria-hidden="true" />{uploadLabel}
        </button>
      </div>
      {reading && (
        <div className="scan-progress">
          <p role="status">{barcodeMode ? 'Reading code…' : progress === null ? 'Preparing photo…' : 'Reading photo… ' + progress + '%'}</p>
          <button className="text-button" type="button" onClick={onCancel}>Stop reading</button>
        </div>
      )}
      {status.message && <p role={status.kind === 'error' ? 'alert' : 'status'}
        className={status.kind === 'error' ? 'error-message' : 'scan-note'}>{status.message}</p>}
      {barcodeMode && barcodeChoices.length > 0 && (
        <ul className="barcode-results" aria-label="Detected codes">
          {barcodeChoices.map(({ text, format }) => (
            <li key={text}>
              <div><span>{format}</span><code>{text}</code></div>
              <button className="button button-secondary button-small" type="button"
                onClick={() => onCode(text)} disabled={saving}>Use code</button>
            </li>
          ))}
        </ul>
      )}
      {!barcodeMode && photo && !reading && (
        <div className="photo-buttons photo-tools">
          <button type="button" className="text-button" onClick={() => downloadBlob(photo, 'appliance-photo.jpg')}>
            <Download size={16} aria-hidden="true" />Download photo
          </button>
          <button type="button" className="text-button" disabled={saving} onClick={onRemove}>Remove photo</button>
        </div>
      )}
    </section>
  )
}
