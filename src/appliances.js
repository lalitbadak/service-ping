import { applianceType } from './catalog.js'
import { addMonths, formatDate, isDate, todayInIndia } from './dates.js'

export const emptyDetails = {
  type: 'other',
  name: '',
  brand: '',
  model: '',
  serial: '',
  barcode: '',
  room: '',
  description: '',
  purchaseDate: '',
  returnBy: '',
  warrantyEnd: '',
  secondaryName: '',
  secondaryEnd: '',
  lastService: '',
  interval: '',
  nextService: '',
}

export function newAppliance(type, name = '') {
  return {
    ...emptyDetails,
    type,
    name: name || (type !== 'other' ? applianceType(type).name : ''),
  }
}

export function validateAppliance(fields, { maxServiceInterval = 120, maxCoverageLabelLength = 80 } = {}) {
  for (const key of ['purchaseDate', 'returnBy', 'warrantyEnd', 'secondaryEnd', 'lastService', 'nextService']) {
    if (fields[key] && !isDate(fields[key])) return 'Enter a valid date between 1900 and 2199.'
  }
  if (fields.purchaseDate &&
    [fields.warrantyEnd, fields.secondaryEnd, fields.returnBy].some(date => date && date < fields.purchaseDate)) {
    return 'Warranty and return dates must be on or after the purchase date.'
  }
  if (fields.nextService && fields.lastService && fields.nextService < fields.lastService) {
    return 'The next service cannot come before the last service.'
  }
  if (fields.interval !== '' && (!/^\d+$/.test(fields.interval) || Number(fields.interval) < 1 || Number(fields.interval) > maxServiceInterval)) {
    return 'Enter a service interval from 1 to ' + maxServiceInterval + ' months.'
  }
  if (fields.secondaryName && [...fields.secondaryName.trim()].length > maxCoverageLabelLength) {
    return 'Keep the extra coverage name within ' + maxCoverageLabelLength + ' characters.'
  }
  return ''
}

export function prepareAppliance(fields, existing) {
  const details = Object.fromEntries(
    Object.keys(emptyDetails).map(key => [key, String(fields[key] ?? '').trim()]),
  )
  details.name = details.name || (details.type !== 'other'
    ? applianceType(details.type).name
    : 'Untitled appliance · ' + formatDate(todayInIndia()))
  details.nextService ||= addMonths(details.lastService, Number(details.interval))
  return {
    ...existing,
    ...details,
    id: existing?.id ?? crypto.randomUUID(),
    archived: existing?.archived ?? false,
    hasPhoto: existing?.hasPhoto ?? false,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  }
}
