import { addDays, daysUntil, isDate, todayInIndia } from './dates.js'

const reminderFields = [
  ['nextService', 'Service due'],
  ['warrantyEnd', 'Warranty ends'],
  ['secondaryEnd', 'Extra warranty ends'],
  ['returnBy', 'Return window ends'],
]

export function applianceReminders(appliance, reference = todayInIndia()) {
  if (appliance.archived) return []
  return reminderFields.flatMap(([key, label]) => {
    const date = appliance[key]
    if (!isDate(date)) return []
    const days = daysUntil(date, reference)
    if (days < 0 && key !== 'nextService') return []
    const title = key === 'secondaryEnd' && appliance.secondaryName
      ? appliance.secondaryName + ' ends'
      : label
    return [{ key, id: appliance.id + '-' + key, title, date, days, appliance }]
  }).sort((first, second) => first.date.localeCompare(second.date))
}

export function allReminders(appliances, reference = todayInIndia()) {
  return appliances.flatMap(appliance => applianceReminders(appliance, reference))
    .sort((first, second) => first.date.localeCompare(second.date))
}

const compactDate = date => date.replaceAll('-', '')
const reminderName = reminder => reminder.appliance.name + ' · ' + reminder.title

export function googleCalendarUrl(reminder) {
  const parameters = new URLSearchParams({
    action: 'TEMPLATE',
    text: reminderName(reminder),
    dates: compactDate(reminder.date) + '/' + compactDate(addDays(reminder.date, 1)),
    ctz: 'Asia/Kolkata',
  })
  return 'https://calendar.google.com/calendar/render?' + parameters
}

function calendarText(value) {
  return value.replaceAll('\\', '\\\\').replace(/\r?\n/g, '\\n')
    .replaceAll(',', '\\,').replaceAll(';', '\\;')
}

function foldLine(line) {
  const encoder = new TextEncoder()
  let result = ''
  let length = 0
  for (const character of line) {
    const bytes = encoder.encode(character).length
    if (length + bytes > 75) {
      result += '\r\n '
      length = 1
    }
    result += character
    length += bytes
  }
  return result
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadReminder(reminder) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Service Ping//Reminders//EN',
    'BEGIN:VEVENT',
    'UID:' + reminder.id + '@home-appliances.local',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d{3}/g, ''),
    'DTSTART;VALUE=DATE:' + compactDate(reminder.date),
    'DTEND;VALUE=DATE:' + compactDate(addDays(reminder.date, 1)),
    'SUMMARY:' + calendarText(reminderName(reminder)),
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    'DESCRIPTION:' + calendarText(reminderName(reminder)),
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  downloadBlob(new Blob([lines.map(foldLine).join('\r\n') + '\r\n'], {
    type: 'text/calendar;charset=utf-8',
  }), 'appliance-reminder.ics')
}
