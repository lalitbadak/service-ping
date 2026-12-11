import { authClient } from './neon-auth.js'
import { createHomeStorage as createExistingStorage } from './storage.js'

const apiUrl = import.meta.env.VITE_NEON_DATA_API_URL?.trim().replace(/\/+$/, '')

const applianceFields = {
  type: 'category',
  name: 'name',
  room: 'room',
  brand: 'brand',
  model: 'model',
  serial: 'serial_number',
  barcode: 'barcode',
  description: 'description',
  purchaseDate: 'purchase_date',
  returnBy: 'return_window_end',
  warrantyEnd: 'main_warranty_expiry',
  secondaryName: 'component_warranty_label',
  secondaryEnd: 'component_warranty_expiry',
  lastService: 'last_service_date',
  interval: 'service_interval_months',
  nextService: 'next_service_due',
  archived: 'is_archived',
}

const dateFields = new Set(['purchaseDate', 'returnBy', 'warrantyEnd', 'secondaryEnd', 'lastService', 'nextService'])

function toApplianceRow(record) {
  const row = {}
  for (const [field, column] of Object.entries(applianceFields)) {
    const value = record[field]
    if (value === undefined) continue
    if (field === 'interval') {
      const months = value === '' || value === null ? null : Number(value)
      if (months !== null && (!Number.isInteger(months) || months < 1 || months > 60)) {
        throw new Error('Enter a service interval from 1 to 60 months.')
      }
      row[column] = months
    } else {
      row[column] = dateFields.has(field) && value === '' ? null : value
    }
  }
  return row
}

function fromApplianceRow(row) {
  const record = {
    id: row.id,
    createdAt: row.created_at,
    hasPhoto: row.has_photo,
  }
  for (const [field, column] of Object.entries(applianceFields)) {
    record[field] = row[column] ?? ''
  }
  record.interval = String(record.interval)
  return record
}

function encodePhoto(photo) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) || photo.size < 1 || photo.size > 150_000) {
    throw new Error('Choose a JPG, PNG or WebP photo up to 150 KB.')
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve({ mime_type: photo.type, data_base64: reader.result.split(',')[1] })
    reader.onerror = () => reject(new Error('Could not read this photo.'))
    reader.readAsDataURL(photo)
  })
}

export function createHomeStorage(accountId) {
  const existing = createExistingStorage(accountId)
  const setupKey = 'service-ping.setup-complete:' + accountId

  async function request(table, { method = 'GET', query, body, prefer } = {}) {
    if (!apiUrl) throw new Error('The Neon Data API URL is missing from this beta session.')
    const result = await authClient?.getSession()
    const { session, user } = result?.data ?? {}
    if (!session?.token || user?.id !== accountId) throw new Error('Sign in again to open your saved appliances.')

    const url = new URL(apiUrl + '/' + table)
    for (const [key, value] of Object.entries(query ?? {})) url.searchParams.set(key, value)

    const headers = { Authorization: 'Bearer ' + session.token }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (prefer) headers.Prefer = prefer
    const response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    })

    if (response.status === 401) throw new Error('Your session expired. Sign in again.')
    const data = await response.json().catch(() => null)
    if (!response.ok) throw new Error(data?.message || 'Could not reach saved appliances. Try again.')
    return data
  }

  function finishSetup() {
    try {
      localStorage.setItem(setupKey, '1')
    } catch {
      // The saved appliances still determine whether onboarding is needed.
    }
  }

  function hasCompletedSetup() {
    try {
      return localStorage.getItem(setupKey) === '1'
    } catch {
      return false
    }
  }

  async function loadHome() {
    const rows = await request('appliances', { query: { order: 'created_at.desc,id.asc' } })
    if (rows.length) finishSetup()
    return { appliances: rows.map(fromApplianceRow), needsSetup: !hasCompletedSetup() && !rows.length }
  }

  async function loadPhoto(id) {
    const [photo] = await request('appliance_photos', {
      query: { appliance_id: 'eq.' + id, select: 'mime_type,data_base64' },
    })
    if (!photo) return null
    const bytes = Uint8Array.from(atob(photo.data_base64), character => character.charCodeAt(0))
    return new Blob([bytes], { type: photo.mime_type })
  }

  async function savePhotos(ids, photo) {
    await request('appliance_photos', {
      method: 'POST',
      query: { on_conflict: 'appliance_id' },
      body: ids.map(appliance_id => ({ appliance_id, ...photo })),
      prefer: 'resolution=merge-duplicates,return=minimal',
    })
  }

  async function addAppliances(records, { photo, finishSetup: completingSetup = false } = {}) {
    if (!records.length) {
      if (completingSetup) finishSetup()
      return []
    }

    const photoRow = photo ? await encodePhoto(photo) : null
    const rows = await request('appliances', {
      method: 'POST',
      body: records.map(toApplianceRow),
      prefer: 'return=representation',
    })
    finishSetup()
    if (photoRow) {
      try {
        await savePhotos(rows.map(row => row.id), photoRow)
      } catch {
        throw new Error('Appliances saved. Open each appliance to attach its photo again.')
      }
    }
    return rows.map(row => fromApplianceRow({ ...row, has_photo: photoRow ? true : row.has_photo }))
  }

  async function updateAppliance(record, photo) {
    const body = toApplianceRow(record)
    const photoRow = photo ? await encodePhoto(photo) : null
    const rows = await request('appliances', {
      method: 'PATCH',
      query: { id: 'eq.' + record.id, select: 'id' },
      body,
      prefer: 'return=representation',
    })
    if (!rows.length) throw new Error('This appliance is no longer available.')

    try {
      if (photoRow) await savePhotos([record.id], photoRow)
      else if (photo === null) {
        await request('appliance_photos', { method: 'DELETE', query: { appliance_id: 'eq.' + record.id } })
      }
    } catch {
      throw new Error('Appliance details saved. The photo change could not be saved. Try again.')
    }
  }

  async function deleteAppliance(id) {
    await request('appliances', { method: 'DELETE', query: { id: 'eq.' + id } })
  }

  return { ...existing, loadHome, loadPhoto, addAppliances, updateAppliance, deleteAppliance }
}
