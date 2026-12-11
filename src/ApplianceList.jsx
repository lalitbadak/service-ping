import { useState } from 'react'
import { ChevronDown, ChevronRight, Image, PackageOpen, Plus, Search } from 'lucide-react'
import { applianceType, rooms } from './catalog.js'
import { formatDate, relativeDate } from './dates.js'
import { applianceReminders } from './reminders.js'
import { ApplianceIcon, EmptyState } from './ui.jsx'

const filters = [
  ['all', 'All appliances'],
  ['soon', 'Due soon'],
  ['overdue', 'Overdue'],
  ['archived', 'Archived'],
]

function ApplianceRow({ appliance, onOpen }) {
  const upcoming = applianceReminders(appliance)[0]
  const attributes = [appliance.brand, appliance.model].filter(Boolean).join(' ')
  const caption = [appliance.room, attributes].filter(Boolean).join(' · ')
    || (appliance.type !== 'other' && applianceType(appliance.type).name !== appliance.name ? applianceType(appliance.type).name : 'Add details')
  const status = upcoming ? relativeDate(upcoming.days) : appliance.archived ? 'Archived' : ''
  const tone = upcoming?.days < 0 ? ' overdue' : upcoming?.days <= 30 ? ' soon' : ''
  return (
    <li>
      <button className="appliance-row" type="button" onClick={() => onOpen(appliance.id)}>
        <ApplianceIcon type={appliance.type} />
        <span className="appliance-row-main">
          <strong>{appliance.name}</strong>
          <span>{caption}{appliance.hasPhoto && <Image size={13} aria-label="Has photo" />}</span>
        </span>
        {status && <span className={'status-chip' + tone} title={upcoming ? formatDate(upcoming.date) : undefined}>{status}</span>}
        <ChevronRight size={18} className="row-chevron" aria-hidden="true" />
      </button>
    </li>
  )
}

export function ApplianceList({ appliances, filter, onFilter, onOpen, onPick }) {
  const [query, setQuery] = useState('')
  const [room, setRoom] = useState('')
  const search = query.trim().toLowerCase()
  const shown = appliances.filter(appliance => {
    if (filter === 'archived' ? !appliance.archived : appliance.archived) return false
    if (room && appliance.room !== room) return false
    const content = [appliance.name, appliance.brand, appliance.model, appliance.room, applianceType(appliance.type).name]
    if (search && !content.some(value => value.toLowerCase().includes(search))) return false
    if (filter === 'all' || filter === 'archived') return true
    return applianceReminders(appliance).some(reminder =>
      filter === 'overdue' ? reminder.days < 0 : reminder.days >= 0 && reminder.days <= 30,
    )
  })

  const hasAppliances = appliances.some(appliance => !appliance.archived)
  const title = filter === 'all' && !hasAppliances ? 'Add your first appliance'
    : filter === 'archived' ? 'No archived appliances' : 'No appliances found'

  return (
    <section className="panel appliance-panel" aria-label="My appliances">
      <div className="panel-heading"><h2>My appliances</h2><span className="panel-count">{shown.length}</span></div>
      <div className="list-controls">
        <div className="filter-tabs" aria-label="Filter appliances">
          {filters.map(([value, label]) => (
            <button type="button" key={value} aria-pressed={filter === value} onClick={() => onFilter(value)}>{label}</button>
          ))}
        </div>
        <div className="list-search">
          <label className="search-box">
            <Search size={17} aria-hidden="true" />
            <input type="search" value={query} onChange={event => setQuery(event.target.value)}
              placeholder="Search saved appliances" aria-label="Search saved appliances" />
          </label>
          <label className="select-shell">
            <select value={room} aria-label="Filter by room" onChange={event => setRoom(event.target.value)}>
              <option value="">All rooms</option>
              {rooms.map(name => <option key={name} value={name}>{name}</option>)}
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </label>
        </div>
      </div>
      {shown.length > 0 ? (
        <ul className="appliance-list">
          {shown.map(appliance => <ApplianceRow key={appliance.id} appliance={appliance} onOpen={onOpen} />)}
        </ul>
      ) : (
        <EmptyState icon={PackageOpen} title={title} action={filter === 'all' && !hasAppliances &&
          <button className="button button-secondary button-small" type="button" onClick={onPick}><Plus size={17} aria-hidden="true" />Add appliance</button>}>
          {filter === 'archived' ? 'Archived appliances stay here until you restore or delete them.'
            : !hasAppliances ? 'Choose the type of appliance you own.'
              : filter === 'soon' ? 'Nothing due in the next 30 days.'
                : filter === 'overdue' ? 'Your service dates are up to date.' : 'Try a different name or room.'}
        </EmptyState>
      )}
    </section>
  )
}
