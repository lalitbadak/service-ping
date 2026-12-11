import { ArrowUpRight, CalendarDays, CalendarPlus, ChevronRight, Download } from 'lucide-react'
import { formatDate, relativeDate } from './dates.js'
import { downloadReminder, googleCalendarUrl } from './reminders.js'
import { EmptyState } from './ui.jsx'

const dateNumber = new Intl.DateTimeFormat('en-IN', { day: 'numeric', timeZone: 'UTC' })
const dateMonth = new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' })

export function ReminderActions({ reminder, showDate = false }) {
  return (
    <div className="reminder-actions">
      {showDate && <div className="reminder-action-label"><strong>{reminder.title}</strong><span>{formatDate(reminder.date)}</span></div>}
      <a className="button button-secondary button-small" href={googleCalendarUrl(reminder)} target="_blank" rel="noreferrer">
        <CalendarPlus size={16} aria-hidden="true" />Google Calendar<ArrowUpRight size={13} aria-hidden="true" />
      </a>
      <button className="button button-secondary button-small" type="button" onClick={() => downloadReminder(reminder)}
        aria-label={'Download calendar event for ' + reminder.appliance.name + ' ' + reminder.title}>
        <Download size={16} aria-hidden="true" />.ics
      </button>
    </div>
  )
}

function ReminderRow({ reminder, onOpen }) {
  const date = new Date(reminder.date)
  return (
    <button type="button" className="reminder-row" onClick={() => onOpen(reminder.appliance.id)}>
      <span className={'date-chip' + (reminder.days < 0 ? ' date-chip-overdue' : '')} aria-hidden="true">
        <strong>{dateNumber.format(date)}</strong><small>{dateMonth.format(date)}</small>
      </span>
      <span className="reminder-info">
        <strong>{reminder.appliance.name}</strong>
        <span>{reminder.title} · {relativeDate(reminder.days)}</span>
      </span>
      <ChevronRight size={18} aria-hidden="true" />
    </button>
  )
}

export function ReminderList({ reminders, onOpen, onViewAll }) {
  const visible = onViewAll ? reminders.slice(0, 4) : reminders
  return (
    <section className="panel reminders-panel" aria-label="Reminders">
      <div className="panel-heading">
        <h2>{onViewAll ? 'Reminders' : 'Scheduled reminders'}</h2>
        {onViewAll && reminders.length > 0 &&
          <button className="text-button" type="button" onClick={onViewAll}>View all <ArrowUpRight size={15} aria-hidden="true" /></button>}
        {!onViewAll && <span className="panel-count">{reminders.length}</span>}
      </div>
      {visible.length ? (
        <ul className="reminder-list">
          {visible.map(reminder => (
            <li key={reminder.id}>
              <ReminderRow reminder={reminder} onOpen={onOpen} />
              {!onViewAll && <ReminderActions reminder={reminder} />}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={CalendarDays} title="No reminders yet">
          Add a warranty or service date on an appliance.
        </EmptyState>
      )}
    </section>
  )
}
