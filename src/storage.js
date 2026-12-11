const maximumAppliances = 40

function finishTransaction(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error ?? new Error('Storage operation was interrupted.'))
  })
}

export function createHomeStorage(accountId) {
  const databaseName = accountId ? 'home-appliances-account:' + accountId : 'home-appliances-local-preview'
  const draftKey = accountId ? 'home-appliances.account-draft:' + accountId : 'home-appliances.setup-draft'
  let dbPromise

  function openDatabase() {
    dbPromise ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1)
      request.onupgradeneeded = () => {
        request.result.createObjectStore('appliances', { keyPath: 'id' })
        request.result.createObjectStore('photos')
        request.result.createObjectStore('settings')
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    }).catch(error => {
      dbPromise = undefined
      throw error
    })
    return dbPromise
  }

  async function loadHome() {
    const db = await openDatabase()
    const transaction = db.transaction(['appliances', 'settings'])
    const records = transaction.objectStore('appliances').getAll()
    const setup = transaction.objectStore('settings').get('setup-complete')
    await finishTransaction(transaction)
    return {
      appliances: records.result.sort((first, second) => second.createdAt.localeCompare(first.createdAt)),
      needsSetup: !setup.result,
    }
  }

  async function loadPhoto(id) {
    const db = await openDatabase()
    const transaction = db.transaction('photos')
    const request = transaction.objectStore('photos').get(id)
    await finishTransaction(transaction)
    return request.result ?? null
  }

  async function addAppliances(records, { photo, finishSetup = false } = {}) {
    const db = await openDatabase()
    const transaction = db.transaction(['appliances', 'photos', 'settings'], 'readwrite')
    const appliances = transaction.objectStore('appliances')
    const count = appliances.count()
    let overLimit = false
    count.onsuccess = () => {
      overLimit = records.length > 0 && count.result + records.length > maximumAppliances
      if (overLimit) {
        transaction.abort()
        return
      }
      for (const record of records) {
        appliances.add({ ...record, hasPhoto: Boolean(photo) })
        if (photo) transaction.objectStore('photos').put(photo, record.id)
      }
      if (finishSetup) transaction.objectStore('settings').put(true, 'setup-complete')
    }
    try {
      await finishTransaction(transaction)
    } catch (error) {
      if (overLimit) throw new Error('You can save up to 40 appliances on this device.')
      throw error
    }
  }

  async function updateAppliance(record, photo) {
    const db = await openDatabase()
    const transaction = db.transaction(['appliances', 'photos'], 'readwrite')
    const appliances = transaction.objectStore('appliances')
    const current = appliances.get(record.id)
    let missing = false
    current.onsuccess = () => {
      if (!current.result) {
        missing = true
        transaction.abort()
        return
      }
      const hasPhoto = photo === undefined ? current.result.hasPhoto : Boolean(photo)
      appliances.put({ ...current.result, ...record, hasPhoto })
      if (photo) transaction.objectStore('photos').put(photo, record.id)
      if (photo === null) transaction.objectStore('photos').delete(record.id)
    }
    try {
      await finishTransaction(transaction)
    } catch (error) {
      if (missing) throw new Error('This appliance was removed in another tab.')
      throw error
    }
  }

  async function deleteAppliance(id) {
    const db = await openDatabase()
    const transaction = db.transaction(['appliances', 'photos'], 'readwrite')
    transaction.objectStore('appliances').delete(id)
    transaction.objectStore('photos').delete(id)
    await finishTransaction(transaction)
  }

  function readDraft(context) {
    try {
      return JSON.parse(localStorage.getItem(draftKey + ':' + context)) ?? {}
    } catch {
      return {}
    }
  }

  function writeDraft(context, fields) {
    try {
      if (fields) localStorage.setItem(draftKey + ':' + context, JSON.stringify(fields))
      else localStorage.removeItem(draftKey + ':' + context)
    } catch {
      // The current form remains usable when browser storage is restricted.
    }
  }

  function clearDrafts() {
    try {
      const prefix = draftKey + ':'
      for (let index = localStorage.length - 1; index >= 0; index -= 1) {
        const key = localStorage.key(index)
        if (key?.startsWith(prefix)) localStorage.removeItem(key)
      }
    } catch {
      // Restricted browser storage can be unavailable.
    }
  }

  return { loadHome, loadPhoto, addAppliances, updateAppliance, deleteAppliance, readDraft, writeDraft, clearDrafts }
}

export const previewStorage = createHomeStorage()
