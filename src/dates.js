const millisecondsPerDay = 86_400_000
const indiaDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' })
const friendlyDate = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
})

export function todayInIndia() {
  return indiaDate.format(new Date())
}

export function dateFromParts(year, month, day) {
  if (year < 1900 || year > 2199 || month < 1 || month > 12 || day < 1 || day > 31) return ''
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return ''
  return date.toISOString().slice(0, 10)
}

export function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) return false
  return value === dateFromParts(...value.split('-').map(Number))
}

export function addMonths(value, months) {
  if (!isDate(value) || !Number.isSafeInteger(months) || months < 1) return ''
  const [year, month, day] = value.split('-').map(Number)
  const start = new Date(Date.UTC(year, month - 1 + months, 1))
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0))
  return dateFromParts(start.getUTCFullYear(), start.getUTCMonth() + 1, Math.min(day, end.getUTCDate()))
}

export function addDays(value, days) {
  if (!isDate(value)) return ''
  return new Date(Date.parse(value) + days * millisecondsPerDay).toISOString().slice(0, 10)
}

export function daysUntil(value, reference = todayInIndia()) {
  return Math.round((Date.parse(value) - Date.parse(reference)) / millisecondsPerDay)
}

export function formatDate(value) {
  return isDate(value) ? friendlyDate.format(new Date(value)) : ''
}

export function relativeDate(days) {
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  if (days < 0) return Math.abs(days) + (days === -1 ? ' day overdue' : ' days overdue')
  return 'In ' + days + ' days'
}
