import { identifyAppliance } from './catalog.js'
import { addMonths, isDate } from './dates.js'
import { readPrintedDate, uniqueValue } from './printed-date.js'

const labels = {
  type: /(?:appliance(?: type)?|product(?: name| type)?|item(?: name)?|description)\b/i,
  brand: /(?:manufactured by|manufacturer|brand(?: name)?)\b/i,
  model: /(?:model(?:\s*(?:no\.?|number|#))?|m\/n)(?=\s|:|#|$)/i,
  serial: /(?:serial(?:\s*(?:no\.?|number|#))?|s\.?\s*\/\s*n\.?|sl\.?\s*no\.?)(?=\s|:|#|$)/i,
  purchase: /(?:purchase(?:d)? (?:date|on)|date of purchase)\b/i,
  invoice: /(?:(?:invoice|bill) dat(?:e|ed))\b/i,
  installation: /(?:installation date|date of installation|installed on|commissioned on)\b/i,
  returnBy: /(?:return by|return deadline|return window ends|replacement (?:deadline|by))\b/i,
  lastService: /(?:last servic(?:e|ed)(?: date| on)?|serviced on)\b/i,
  nextService: /(?:next service(?: date| due)?|service due(?: date| on)?)(?: on)?\b/i,
}

const parts = 'compressor|motor|battery|pcb|pump|drum|heating element|heating coil|inverter'
const part = '(?:' + parts + ')'
const mainWarranty = /^(?:(?:main|product|standard|comprehensive|manufacturer)\s+)?warranty\b/i
const secondaryWarranty = new RegExp(
  '^(?:(' + part + ')\\s+(?:warranty|coverage)|(?:warranty|coverage)\\s+(?:for|on)\\s+(?:the\\s+)?('
  + part + ')|(component|secondary|extended)\\s+warranty|(amc|annual maintenance contract))\\b',
  'i',
)
const expiry = /^(?:expir(?:y|ation|es)(?: date)?|ends?(?: date)?|valid(?:ity)?\s*(?:until|through|thru|till|up\s*to|to))(?: on)?\b/i
const start = /^(?:start(?:s| date)?(?: on)?|valid from|from)\b/i
const durationLabel = /^(?:period|duration|coverage)\b/i
const fieldPattern = Object.values(labels).map(label => label.source).join('|')
const inlineField = new RegExp('\\s+(?:' + fieldPattern + ')\\s*[:#]', 'i')
const startsField = new RegExp('^(?:' + fieldPattern + ')(?=\\s|:|#|$)', 'i')

function isField(line) {
  return startsField.test(line) || mainWarranty.test(line) || secondaryWarranty.test(line)
}

function stripSeparator(value) {
  return value.trim().replace(/^[:#=–—-]\s*/, '').trim()
}

function fieldValue(lines, index, afterLabel) {
  const value = stripSeparator(afterLabel).split(inlineField)[0].trim()
  if (value) return value
  const next = lines[index + 1]
  return next && !isField(next) ? next.split(inlineField)[0].trim() : ''
}

function labeledValues(lines, label) {
  const beginning = new RegExp('^' + label.source, 'i')
  const inline = new RegExp('\\s+' + label.source + '\\s*[:#]', 'i')
  return lines.flatMap((line, index) => {
    const match = line.match(beginning) ?? line.match(inline)
    if (!match) return []
    const value = fieldValue(lines, index, line.slice(match.index + match[0].length))
    return value ? [value] : []
  })
}

function extraCoverageName(match) {
  if (match[4]) return 'AMC'
  const name = (match[1] || match[2] || match[3]).toLowerCase()
  const capitalized = name === 'pcb' ? 'PCB' : name[0].toUpperCase() + name.slice(1)
  return capitalized + ' warranty'
}

function collectCoverage(lines) {
  const groups = new Map()
  lines.forEach((line, index) => {
    const extra = line.match(secondaryWarranty)
    const label = extra ?? line.match(mainWarranty)
    if (!label) return
    const name = extra ? extraCoverageName(extra) : 'main'
    const entries = groups.get(name) ?? []
    const suffix = stripSeparator(line.slice(label[0].length))
    const range = suffix.match(/^valid from\s+(.+?)\s+(?:to|until|through)\s+(.+)$/i)
    if (range) {
      entries.push({ kind: 'start', value: range[1] }, { kind: 'end', value: range[2] })
    } else {
      const endLabel = suffix.match(expiry)
      const startLabel = suffix.match(start)
      const qualifier = endLabel ?? startLabel ?? suffix.match(durationLabel)
      const kind = endLabel ? 'end' : startLabel ? 'start' : 'term'
      const value = fieldValue(lines, index, suffix.slice(qualifier?.[0].length ?? 0))
      if (value || kind === 'end') entries.push({ kind, value })
    }
    if (entries.length) groups.set(name, entries)
  })
  return groups
}

function monthsIn(value) {
  if (readPrintedDate(value) || /\b(?:or|whichever|up to|maximum|limited to|parts only and)\b/i.test(value)) return 0
  const amounts = [...value.matchAll(/\b(\d{1,3})\s*[-–]?\s*(years?|yrs?|months?|mos?)\b/gi)]
  const units = amounts.map(([, , unit]) => /^y/i.test(unit) ? 12 : 1)
  if (new Set(units).size !== units.length) return 0
  const months = amounts.reduce((total, [, number], index) => total + Number(number) * units[index], 0)
  return months > 0 && months <= 120 ? months : 0
}

function resolveCoverage(rows = [], anchors, isMain) {
  const ends = rows.filter(entry => entry.kind === 'end')
  if (ends.length) {
    const candidates = ends.map(entry => readPrintedDate(entry.value)).filter(Boolean)
    const date = uniqueValue(candidates)
    return { date, needsReview: !date || candidates.length !== ends.length }
  }

  const starts = rows.filter(entry => entry.kind === 'start').map(entry => readPrintedDate(entry.value)).filter(Boolean)
  const statedStart = uniqueValue(starts)
  if (starts.length && !statedStart) return { date: '', needsReview: true }
  const dates = rows.flatMap(({ kind, value }) => {
    if (kind !== 'term' || (isMain && new RegExp('\\b' + part + '\\b', 'i').test(value))) return []
    const months = monthsIn(value)
    if (!months) return []
    if (/\b(?:delivery|activation|manufactur\w*)\b/i.test(value) && !statedStart) return []
    const anchor = statedStart || (/\b(?:installation|installed|commissioning)\b/i.test(value)
      ? anchors.installationDate : anchors.purchaseDate)
    return anchor ? [addMonths(anchor, months)] : []
  }).filter(Boolean)
  const date = uniqueValue(dates)
  return { date, calculated: Boolean(date), needsReview: dates.length > 0 && !date }
}

export function extractDetails(text, knownPurchaseDate = '') {
  const lines = text.normalize('NFKC').split(/\r?\n|[|;\t]| {4,}/).map(line => line.trim()).filter(Boolean)
  const valuesFor = key => labeledValues(lines, labels[key])
  const datesFor = key => valuesFor(key).map(readPrintedDate).filter(Boolean)
  const fields = {}
  const calculatedDates = []
  const reviewNotes = []

  for (const key of ['brand', 'model', 'serial']) {
    const value = uniqueValue(valuesFor(key))
    if (value && value.length <= 80 && /[a-z0-9]/i.test(value)) fields[key] = value
  }

  const purchaseDates = datesFor('purchase')
  const printedPurchaseDate = uniqueValue(purchaseDates.length ? purchaseDates : datesFor('invoice'))
  if (printedPurchaseDate) fields.purchaseDate = printedPurchaseDate
  for (const key of ['returnBy', 'lastService', 'nextService']) {
    const date = uniqueValue(datesFor(key))
    if (date) fields[key] = date
  }

  const type = uniqueValue(valuesFor('type').map(value => identifyAppliance(value)?.id))
  if (type) fields.type = type

  const purchaseDate = isDate(knownPurchaseDate) ? knownPurchaseDate : printedPurchaseDate
  const anchors = { purchaseDate, installationDate: uniqueValue(datesFor('installation')) }
  const groups = collectCoverage(lines)
  const main = resolveCoverage(groups.get('main'), anchors, true)
  if (main.needsReview) reviewNotes.push('Check the main warranty date on the document.')
  if (main.date && (!purchaseDate || main.date >= purchaseDate) && !main.needsReview) {
    fields.warrantyEnd = main.date
    if (main.calculated) calculatedDates.push('warrantyEnd')
  }

  const extras = [...groups].filter(([name]) => name !== 'main')
  if (extras.length === 1) {
    const [[name, rows]] = extras
    const extra = resolveCoverage(rows, anchors, false)
    if (extra.needsReview) reviewNotes.push('Check the extra warranty date on the document.')
    if (extra.date && (!purchaseDate || extra.date >= purchaseDate) && !extra.needsReview) {
      fields.secondaryName = name
      fields.secondaryEnd = extra.date
      if (extra.calculated) calculatedDates.push('secondaryEnd')
    }
  }
  if (extras.length > 1) reviewNotes.push('Multiple extra warranties found. Choose which one to track.')
  if (fields.returnBy && purchaseDate && fields.returnBy < purchaseDate) delete fields.returnBy
  return { fields, calculatedDates, reviewNotes }
}
