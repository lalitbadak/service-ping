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
  const [loadError, setLoadError] = useState('')
  const refreshVersion = useRef(0)
  const [overlay, setOverlay] = useState(() => readOverlay(accountId))
  const [pickerError, setPickerError] = useState('')
  const [needsSaveCheck, setNeedsSaveCheck] = useState(false)
  const [picking, setPicking] = useState(false)
  const pickLock = useRef(false)
  const [toast, setToast] = useState('')
  const toastTimer = useRef(null)

  async function refresh() {
    const version = ++refreshVersion.current
    try {
      const loadedHome = await loadHome()
      if (version !== refreshVersion.current) return
      setHome(loadedHome)
      setLoadError('')
      return loadedHome
    } catch (error) {
      if (version === refreshVersion.current) setLoadError(error?.message || 'Check your connection and try again.')
    }
  }

  function updateHome(update) {
    refreshVersion.current += 1
    setHome(update)
    setLoadError('')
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
      refreshVersion.current += 1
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

  const onPick = () => {
    if (!pickLock.current) showOverlay({ kind: 'picker' })
  }
  const onOpen = id => showOverlay({ kind: 'detail', id })

  async function saveSelection(selection) {
    if (pickLock.current) return
    pickLock.current = true
    setPicking(true)
    setPickerError('')
    try {
      if (needsSaveCheck) {
        const checked = await refresh()
        if (!checked) {
          setPickerError('Reconnect and check your saved appliances again.')
          return
        }
        setNeedsSaveCheck(false)
        if (readOverlay(accountId)?.kind === 'picker') closeOverlay()
        announce(checked.needsSetup ? 'Your appliance list is empty. You can try saving again.'
          : 'Appliance list refreshed. Check it before adding again.')
        return
      }

      const records = selection.map(({ type, name }) => prepareAppliance(newAppliance(type, name)))
      const saved = (await addAppliances(records, { finishSetup: home.needsSetup })) ?? records
      const savedIds = new Set(saved.map(record => record.id))
      updateHome(current => ({
        needsSetup: false,
        appliances: [...saved, ...current.appliances.filter(record => !savedIds.has(record.id))],
      }))
      if (readOverlay(accountId)?.kind === 'picker') closeOverlay()
      if (saved.length) announce(saved.length === 1 ? 'Appliance added' : saved.length + ' appliances added')
    } catch (error) {
      if (error?.name === 'UnconfirmedSaveError') setNeedsSaveCheck(true)
      setPickerError(error?.name === 'QuotaExceededError' ? 'There is no space left in this browser.'
        : error?.message || 'Could not save. Try again.')
    } finally {
      setPicking(false)
      pickLock.current = false
    }
  }

  async function saveDetails(record, photo) {
    const { archived: _archived, ...details } = record
    await updateAppliance(details, photo)
    updateHome(current => ({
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
    updateHome(current => ({
      ...current,
      appliances: current.appliances.map(item => item.id === record.id ? { ...item, archived } : item),
    }))
    if (readOverlay(accountId)?.id === record.id) closeOverlay()
    announce(archived ? 'Appliance archived' : 'Appliance restored')
  }

  async function removeRecord(record) {
    await deleteAppliance(record.id)
    updateHome(current => ({ ...current, appliances: current.appliances.filter(item => item.id !== record.id) }))
    if (readOverlay(accountId)?.id === record.id) closeOverlay()
    announce('Appliance deleted')
  }

  if (!home) {
    return (
      <main className="loading-home">
        {loadError ? (
          <EmptyState icon={CircleAlert} title="Could not open saved appliances"
            action={<button className="button button-primary" onClick={refresh}>Try again</button>}>
            {accountId ? loadError : 'Check that this browser allows local storage.'}
          </EmptyState>
        ) : <p role="status"><LoaderCircle size={21} className="spinner" aria-hidden="true" />Opening your appliances…</p>}
      </main>
    )
  }

  const record = overlay?.id ? home.appliances.find(item => item.id === overlay.id) : undefined
  return (
    <>
      {home.needsSetup
        ? <Onboarding account={account} onSave={saveSelection} onSkip={() => saveSelection([])}
            loading={picking} error={pickerError} needsSaveCheck={needsSaveCheck} />
        : <Dashboard account={account} appliances={home.appliances} onPick={onPick} onOpen={onOpen} />}
      {overlay?.kind === 'picker' && (
        <Modal title="Choose an appliance" description="Add a type now and fill in details anytime." onClose={closeOverlay} busy={picking}>
          <CatalogPicker onSave={saveSelection} loading={picking} error={pickerError} needsSaveCheck={needsSaveCheck} />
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
