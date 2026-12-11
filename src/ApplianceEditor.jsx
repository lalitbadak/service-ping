import { useEffect, useRef, useState } from 'react'
import { Archive, ArchiveRestore, CircleAlert, Trash2 } from 'lucide-react'
import { emptyDetails, prepareAppliance, validateAppliance } from './appliances.js'
import { applianceReminders } from './reminders.js'
import { extractDetails } from './read-document.js'
import { preparePhoto, recognizePhoto } from './photos.js'
import { maxBarcodeLength, readBarcodePhoto } from './read-barcode.js'
import { ApplianceFields } from './ApplianceFields.jsx'
import { ApplianceScanPanel } from './ApplianceScanPanel.jsx'
import { ReminderActions } from './ReminderList.jsx'

export function ApplianceEditor({ record, storage, onSave, onArchive, onDelete }) {
  const { loadPhoto, readDraft, writeDraft } = storage
  const context = record.id
  const [fields, setFields] = useState(() => ({ ...emptyDetails, ...record, ...readDraft(context) }))
  const fieldsRef = useRef(fields)
  const [originalPhoto, setOriginalPhoto] = useState(null)
  const [photoChange, setPhotoChange] = useState(undefined)
  const [scanMode, setScanMode] = useState('document')
  const [status, setStatus] = useState({ kind: 'idle' })
  const [progress, setProgress] = useState(null)
  const [scannedFields, setScannedFields] = useState([])
  const [barcodeChoices, setBarcodeChoices] = useState([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const processing = useRef(null)
  const pendingSave = useRef(false)

  useEffect(() => {
    fieldsRef.current = fields
    const textFields = Object.fromEntries(Object.keys(emptyDetails).map(key => [key, fields[key]]))
    writeDraft(context, textFields)
  }, [fields, context, writeDraft])

  useEffect(() => {
    let current = true
    if (record.hasPhoto) {
      loadPhoto(record.id)
        .then(photo => { if (current) setOriginalPhoto(photo) })
        .catch(() => {
          if (current && !processing.current) setStatus({ kind: 'error', message: 'Could not load the saved photo.' })
        })
    }
    return () => { current = false; processing.current?.abort() }
  }, [record.id, record.hasPhoto, loadPhoto])

  function changeField(event) {
    const { name, value } = event.target
    setFields(previous => ({ ...previous, [name]: value }))
    setScannedFields(previous => previous.filter(key => key !== name))
    setError('')
  }

  function onMode(mode) {
    if (mode === scanMode) return
    setScanMode(mode)
    setStatus({ kind: 'idle' })
    setBarcodeChoices([])
  }

  function fillFields(entries) {
    setFields(previous => ({ ...previous, ...Object.fromEntries(entries) }))
    setScannedFields(previous => [...new Set([...previous, ...entries.map(([key]) => key)])])
  }

  function useCode(text) {
    fillFields([['barcode', text]])
    setBarcodeChoices([])
    setStatus({ kind: 'done', message: 'Barcode value filled in the form. Review it before saving.' })
  }

  async function scanCode(file, signal) {
    setBarcodeChoices([])
    const found = await readBarcodePhoto(file, signal)
    if (signal.aborted) return
    const choices = found.filter(code => code.text.length <= maxBarcodeLength)
    if (!choices.length) {
      setStatus({
        kind: 'error',
        message: found.length ? 'This code is too long to save.' : 'No barcode or QR code found. Try a closer, clear photo.',
      })
      return
    }
    const savedCode = fieldsRef.current.barcode
    if (choices.length === 1 && (!savedCode || savedCode === choices[0].text)) {
      useCode(choices[0].text)
      return
    }
    setBarcodeChoices(choices)
    setStatus({ kind: 'done', message: choices.length > 1 ? 'Choose the code for this appliance.' : 'Confirm the code to replace the existing value.' })
  }

  function applyDocument(text) {
    const current = fieldsRef.current
    const { fields: detected, calculatedDates, reviewNotes } = extractDetails(text, current.purchaseDate)
    if (current.purchaseDate && detected.purchaseDate && current.purchaseDate !== detected.purchaseDate) {
      for (const key of calculatedDates) delete detected[key]
      if (!detected.secondaryEnd) delete detected.secondaryName
      reviewNotes.push('The photo shows a different purchase date. Check it before updating the warranties.')
    }
    const otherCoverage = current.secondaryName && detected.secondaryName
      && current.secondaryName.toLowerCase() !== detected.secondaryName.toLowerCase()
    if (otherCoverage || (current.secondaryEnd && detected.secondaryEnd && current.secondaryEnd !== detected.secondaryEnd)) {
      delete detected.secondaryName
      delete detected.secondaryEnd
      reviewNotes.push('Extra coverage differs from the saved record. Check it before making changes.')
    }
    const entries = Object.entries(detected)
      .filter(([key]) => key === 'type' ? current.type === 'other' : !current[key])
    const inferred = entries.some(([key]) => calculatedDates.includes(key))
    if (entries.length) fillFields(entries)
    let message = entries.length ? 'Review the fields highlighted from this photo.' : 'Photo attached. Add any details you can read.'
    if (inferred) message += ' Warranty end dates estimated from the printed period are highlighted for review.'
    if (reviewNotes.length) message += ' ' + reviewNotes.join(' ')
    setStatus({ kind: 'done', message })
  }

  async function scanFile(file) {
    processing.current?.abort()
    const controller = new AbortController()
    processing.current = controller
    setStatus({ kind: 'reading' })
    setProgress(null)
    let attached = false
    try {
      if (scanMode === 'barcode') {
        await scanCode(file, controller.signal)
        return
      }
      const { photo, scanImage } = await preparePhoto(file)
      if (controller.signal.aborted) return
      setPhotoChange(photo)
      attached = true
      const text = await recognizePhoto(scanImage, controller.signal, setProgress)
      if (controller.signal.aborted) return
      applyDocument(text)
    } catch (scanError) {
      if (controller.signal.aborted) return
      const message = attached
        ? 'Could not read this photo. You can still save it and enter details manually.'
        : scanError.message
      setStatus({ kind: 'error', message })
    } finally {
      if (processing.current === controller) processing.current = null
    }
  }

  function stopReading() {
    processing.current?.abort()
    setStatus({ kind: 'idle' })
  }

  async function takeAction(action, fallback) {
    if (pendingSave.current) return
    pendingSave.current = true
    setSaving(true)
    setError('')
    try {
      await action()
    } catch (storageError) {
      setError(storageError.message || fallback)
    } finally {
      pendingSave.current = false
      setSaving(false)
    }
  }

  function saveForm(event) {
    event.preventDefault()
    if (status.kind === 'reading') return
    const problem = validateAppliance(fields, storage)
    if (problem) {
      setError(problem)
      return
    }
    void takeAction(async () => {
      await onSave(prepareAppliance(fields, record), photoChange)
      writeDraft(context, null)
    }, 'Could not save the appliance. Try again.')
  }

  const photo = photoChange === undefined ? originalPhoto : photoChange
  const reminders = applianceReminders(record)
  return (
    <form className="editor-form" onSubmit={saveForm}>
      <div className="editor-body">
        <ApplianceScanPanel mode={scanMode} onMode={onMode} photo={photo} onFile={scanFile}
          status={status} progress={progress} barcodeChoices={barcodeChoices} onCode={useCode}
          saving={saving} onCancel={stopReading}
          onRemove={() => { setPhotoChange(null); setStatus({ kind: 'idle' }) }} />
        <ApplianceFields fields={fields} onChange={changeField} scannedFields={scannedFields} />
        {reminders.length > 0 && (
          <section className="form-section">
            <h3>Calendar reminders</h3>
            {reminders.map(reminder => <ReminderActions key={reminder.id} reminder={reminder} showDate />)}
          </section>
        )}
        <section className="manage-appliance">
          <button className="button button-secondary button-small" type="button" disabled={saving}
            onClick={() => takeAction(() => onArchive(record), 'Could not update the appliance.')}>
            {record.archived ? <ArchiveRestore size={16} aria-hidden="true" /> : <Archive size={16} aria-hidden="true" />}
            {record.archived ? 'Restore appliance' : 'Archive'}
          </button>
          <button className="button button-danger-text button-small" type="button" disabled={saving}
            onClick={() => setConfirmDelete(true)}><Trash2 size={16} aria-hidden="true" />Delete</button>
        </section>
        {confirmDelete && (
          <div className="delete-confirm" role="alert">
            <div><CircleAlert size={18} aria-hidden="true" /><strong>Delete this appliance?</strong></div>
            <p>The appliance, its photo and its in-app reminders will be permanently removed.</p>
            <button type="button" className="button button-secondary button-small" onClick={() => setConfirmDelete(false)}>Cancel</button>
            <button type="button" className="button button-danger button-small" disabled={saving}
              onClick={() => takeAction(async () => { await onDelete(record); writeDraft(context, null) }, 'Could not delete the appliance.')}>
              Delete permanently
            </button>
          </div>
        )}
      </div>
      <div className="editor-footer">
        {error && <p className="error-message" role="alert">{error}</p>}
        <button className="button button-primary" type="submit" disabled={saving || status.kind === 'reading' || confirmDelete}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}
