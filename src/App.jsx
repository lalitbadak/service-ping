import { useEffect, useRef, useState } from 'react'
import { Check, CircleAlert, LoaderCircle, X } from 'lucide-react'
import { newAppliance, prepareAppliance } from './appliances.js'
import { previewStorage } from './storage.js'
import { ApplianceEditor } from './ApplianceEditor.jsx'
import { CatalogPicker, Onboarding } from './CatalogPicker.jsx'
import { Dashboard } from './Dashboard.jsx'
import { EmptyState, Modal } from './ui.jsx'

function readOverlay(accountId) {
  const overlay = window.history.state?.applianceDialog
  if ((overlay?.accountId ?? null) !== accountId) return null
  return overlay?.kind === 'picker' || overlay?.kind === 'detail' ? overlay : null
}

export default function App({ storage = previewStorage, account }) {
  const { addAppliances, deleteAppliance, loadHome, updateAppliance } = storage
  const accountId = account?.id ?? null
  const [home, setHome] = useState(null)
  const [loadError, setLoadError] = useState(false)
  const [overlay, setOverlay] = useState(() => readOverlay(accountId))
  const [pickerError, setPickerError] = useState('')
  const [picking, setPicking] = useState(false)
  const pickLock = useRef(false)
  const [toast, setToast] = useState('')
  const toastTimer = useRef(null)

  async function refresh() {
    try {
      setHome(await loadHome())
      setLoadError(false)
    } catch {
      setLoadError(true)
    }
  }

  useEffect(() => {
    void refresh()
    function handleVisibility() {
      if (document.visibilityState === 'visible') void refresh()
    }
    function handleBack() {
      setOverlay(readOverlay(accountId))
      setPickerError('')
    }
    window.addEventListener('popstate', handleBack)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.removeEventListener('popstate', handleBack)
      document.removeEventListener('visibilitychange', handleVisibility)
      clearTimeout(toastTimer.current)
    }
  }, [accountId])

  function announce(message) {
    clearTimeout(toastTimer.current)
    setToast(message)
    toastTimer.current = setTimeout(() => setToast(''), 4400)
  }

  function showOverlay(next) {
    const action = readOverlay(accountId) ? 'replaceState' : 'pushState'
    window.history[action]({ ...window.history.state, applianceDialog: { ...next, accountId } }, '')
    setPickerError('')
    setOverlay(next)
  }

  function closeOverlay() {
    if (readOverlay(accountId)) window.history.back()
    else setOverlay(null)
  }

  const onPick = () => showOverlay({ kind: 'picker' })
  const onOpen = id => showOverlay({ kind: 'detail', id })

  async function saveSelection(selection) {
    if (pickLock.current) return
    pickLock.current = true
    setPicking(true)
    setPickerError('')
    const records = selection.map(({ type, name }) => prepareAppliance(newAppliance(type, name)))
    try {
      const saved = await addAppliances(records, { finishSetup: home.needsSetup })
      setHome(current => ({ needsSetup: false, appliances: [...(saved ?? records), ...current.appliances] }))
      if (readOverlay(accountId)?.kind === 'picker') closeOverlay()
      if (records.length) announce(records.length === 1 ? 'Appliance added' : records.length + ' appliances added')
    } catch (error) {
      setPickerError(error.name === 'QuotaExceededError' ? 'There is no space left in this browser.' : 'Could not save. ' + error.message)
    } finally {
      setPicking(false)
      pickLock.current = false
    }
  }

  async function saveDetails(record, photo) {
    const { archived: _archived, ...details } = record
    await updateAppliance(details, photo)
    setHome(current => ({
      ...current,
      appliances: current.appliances.map(item => item.id === record.id
        ? { ...item, ...details, hasPhoto: photo === undefined ? item.hasPhoto : Boolean(photo) }
        : item),
    }))
    if (readOverlay(accountId)?.id === record.id) closeOverlay()
    announce('Changes saved')
  }

  async function archiveRecord(record) {
    const archived = !record.archived
    await updateAppliance({ id: record.id, archived })
    setHome(current => ({
      ...current,
      appliances: current.appliances.map(item => item.id === record.id ? { ...item, archived } : item),
    }))
    if (readOverlay(accountId)?.id === record.id) closeOverlay()
    announce(archived ? 'Appliance archived' : 'Appliance restored')
  }

  async function removeRecord(record) {
    await deleteAppliance(record.id)
    setHome(current => ({ ...current, appliances: current.appliances.filter(item => item.id !== record.id) }))
    if (readOverlay(accountId)?.id === record.id) closeOverlay()
    announce('Appliance deleted')
  }

  if (!home) {
    return (
      <main className="loading-home">
        {loadError ? (
          <EmptyState icon={CircleAlert} title="Could not open saved appliances"
            action={<button className="button button-primary" onClick={refresh}>Try again</button>}>
            {accountId ? 'Check your connection and try again.' : 'Check that this browser allows local storage.'}
          </EmptyState>
        ) : <p role="status"><LoaderCircle size={21} className="spinner" aria-hidden="true" />Opening your appliances…</p>}
      </main>
    )
  }

  const record = overlay?.id ? home.appliances.find(item => item.id === overlay.id) : undefined
  return (
    <>
      {home.needsSetup
        ? <Onboarding account={account} onSave={saveSelection} onSkip={() => saveSelection([])} loading={picking} error={pickerError} />
        : <Dashboard account={account} appliances={home.appliances} onPick={onPick} onOpen={onOpen} />}
      {overlay?.kind === 'picker' && (
        <Modal title="Choose an appliance" description="Add a type now and fill in details anytime." onClose={closeOverlay}>
          <CatalogPicker onSave={saveSelection} loading={picking} error={pickerError} />
        </Modal>
      )}
      {overlay?.kind === 'detail' && record && (
        <Modal title={record.name} onClose={closeOverlay}>
          <ApplianceEditor key={record.id} record={record} storage={storage} onSave={saveDetails}
            onArchive={archiveRecord} onDelete={removeRecord} />
        </Modal>
      )}
      {overlay?.kind === 'detail' && !record && (
        <Modal title="Appliance unavailable" description="It may have been deleted in another tab." onClose={closeOverlay} narrow />
      )}
      {toast && <div className="toast" role="status"><Check size={18} aria-hidden="true" />{toast}
        <button type="button" className="icon-button" aria-label="Dismiss message" onClick={() => setToast('')}><X size={17} /></button>
      </div>}
    </>
  )
}
