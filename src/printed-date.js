import { dateFromParts } from './dates.js'

const monthNames = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
const monthPattern = '(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)'
const dayMonthYear = new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s./-]+' + monthPattern + '[\\s,./-]+(\\d{4}|\\d{2})\\b', 'gi')
const monthDayYear = new RegExp('\\b' + monthPattern + '[\\s./-]+(\\d{1,2})(?:st|nd|rd|th)?[\\s,./-]+(\\d{4}|\\d{2})\\b', 'gi')

const calendarYear = year => Number(year) + (year.length === 2 ? 2000 : 0)

export function uniqueValue(values) {
  const distinct = [...new Set(values.filter(Boolean))]
  return distinct.length === 1 ? distinct[0] : ''
}

export function readPrintedDate(text) {
  const dates = []
  const yearFirst = /\b(\d{4})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})\b/g
  for (const [, year, month, day] of text.matchAll(yearFirst)) {
    dates.push(dateFromParts(Number(year), Number(month), Number(day)))
  }

  const dayFirst = /\b(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{4}|\d{2})\b/g
  for (const [, day, month, year] of text.replace(yearFirst, ' ').matchAll(dayFirst)) {
    dates.push(dateFromParts(calendarYear(year), Number(month), Number(day)))
  }

  for (const [, first, second, year] of [...text.matchAll(dayMonthYear), ...text.matchAll(monthDayYear)]) {
    const [day, month] = /^\d/.test(first) ? [first, second] : [second, first]
    const monthNumber = monthNames.indexOf(month.toLowerCase().slice(0, 3)) + 1
    dates.push(dateFromParts(calendarYear(year), monthNumber, Number(day)))
  }
  return uniqueValue(dates)
}
