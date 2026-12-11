import { useState } from 'react'
import {
  ArrowRight, Bell, CalendarClock, CalendarDays, CircleAlert,
  HardDrive, LayoutGrid, Package, Plus, Settings, ShieldCheck, Sparkles,
} from 'lucide-react'
import { formatDate, relativeDate, todayInIndia } from './dates.js'
import { allReminders } from './reminders.js'
import { ApplianceList } from './ApplianceList.jsx'
import { ReminderList } from './ReminderList.jsx'
import { Brand } from './ui.jsx'
import { AccountControls } from './AccountControls.jsx'

const navigation = [
  ['overview', 'Overview', LayoutGrid],
  ['appliances', 'Appliances', Package],
  ['reminders', 'Reminders', Bell],
  ['settings', 'Settings', Settings],
]

function Navigation({ view, onNavigate }) {
  return (
    <nav className="navigation" aria-label="Main navigation">
      {navigation.map(([value, label, Icon]) => (
        <button type="button" key={value} aria-current={view === value ? 'page' : undefined} onClick={() => onNavigate(value)}>
          <Icon size={20} aria-hidden="true" /><span>{label}</span>
        </button>
      ))}
    </nav>
  )
}

function DashboardHero({ next, hasAppliances, onOpen, onPick }) {
  return (
    <section className="dashboard-hero">
      <img src="/utility-room.webp" alt="" className="hero-photo" fetchPriority="high" />
      <div className="dashboard-hero-content">
        <div className="hero-label"><CalendarClock size={16} aria-hidden="true" />{next?.days < 0
          ? 'Needs attention' : next ? 'Next reminder' : 'Home maintenance'}</div>
        <h2>{next ? next.appliance.name : hasAppliances ? 'No dates to track yet' : 'Set up your appliances'}</h2>
        <p>{next ? next.title + ' · ' + formatDate(next.date) + ' · ' + relativeDate(next.days)
          : 'Add a warranty or service date to get a reminder.'}</p>
        <button className="button hero-button button-small" type="button"
          onClick={next ? () => onOpen(next.appliance.id) : onPick}>
          {next ? 'View appliance' : 'Choose appliances'}<ArrowRight size={17} aria-hidden="true" />
        </button>
      </div>
    </section>
  )
}

function Stats({ count, reminders, onFilter }) {
  const uniqueCount = list => new Set(list.map(reminder => reminder.appliance.id)).size
  const metrics = [
    ['all', 'Appliances', count, Package],
    ['soon', 'Due soon', uniqueCount(reminders.filter(reminder => reminder.days >= 0 && reminder.days <= 30)), CalendarClock],
    ['overdue', 'Overdue', uniqueCount(reminders.filter(reminder => reminder.days < 0)), CircleAlert],
  ]
  return (
    <div className="stats" aria-label="Appliance overview">
      {metrics.map(([filter, title, number, Icon]) => (
        <button type="button" key={filter} className="stat-card" data-filter={filter} onClick={() => onFilter(filter)}>
          <span className="stat-icon"><Icon size={20} aria-hidden="true" /></span>
          <span className="stat-copy"><span>{title}</span><strong>{number}</strong></span>
          <ArrowRight size={17} className="stat-arrow" aria-hidden="true" />
        </button>
      ))}
    </div>
  )
}

function SettingsPanel({ account }) {
  return (
    <div className="settings-grid">
      {account && (
        <section className="panel settings-card">
          <h2>Account</h2>
          <AccountControls account={account} />
        </section>
      )}
      <section className="panel settings-card">
        <span className="setting-icon"><Sparkles size={23} aria-hidden="true" /></span>
        <h2>Free plan</h2>
        <p>Free access is available during the beta.</p>
      </section>
      <section className="panel settings-card">
        <span className="setting-icon"><HardDrive size={23} aria-hidden="true" /></span>
        <h2>{account ? 'Saved to your account' : 'On this device'}</h2>
        <p>{account ? 'Appliances and saved photos sync to your Service Ping account. Photo reading happens on your device.'
          : 'Your records and photos are saved in this browser. Photo reading happens on your device.'}</p>
      </section>
    </div>
  )
}

export function Dashboard({ account, appliances, onPick, onOpen }) {
  const [view, setView] = useState('overview')
  const [filter, setFilter] = useState('all')
  const active = appliances.filter(appliance => !appliance.archived)
  const reminders = allReminders(active)
  const title = navigation.find(([value]) => value === view)[1]

  function navigate(nextView) {
    setView(nextView)
    setFilter('all')
    window.scrollTo(0, 0)
  }

  function filterAppliances(nextFilter) {
    setFilter(nextFilter)
    setView('appliances')
    window.scrollTo(0, 0)
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <Navigation view={view} onNavigate={navigate} />
        <button type="button" className="plan-link" onClick={() => navigate('settings')}>
          <ShieldCheck size={18} aria-hidden="true" /><span>Free plan available</span><ArrowRight size={15} aria-hidden="true" />
        </button>
      </aside>
      <main className="dashboard-main">
        <div className="mobile-header"><Brand /></div>
        <header className="page-header">
          <div>
            <p className="page-date"><CalendarDays size={15} aria-hidden="true" />{formatDate(todayInIndia())}</p>
            <h1>{title}</h1>
          </div>
          {(view === 'overview' || view === 'appliances') && (
            <div className="header-actions">
              <button type="button" className="button button-primary" onClick={onPick}>
                <Plus size={20} aria-hidden="true" />Add appliance
              </button>
            </div>
          )}
        </header>
        {view === 'overview' && (
          <>
            <DashboardHero next={reminders[0]} hasAppliances={active.length > 0} onOpen={onOpen} onPick={onPick} />
            <Stats count={active.length} reminders={reminders} onFilter={filterAppliances} />
            <div className="dashboard-grid">
              <ApplianceList appliances={appliances} filter={filter} onFilter={setFilter} onOpen={onOpen} onPick={onPick} />
              <ReminderList reminders={reminders} onOpen={onOpen} onViewAll={() => navigate('reminders')} />
            </div>
          </>
        )}
        {view === 'appliances' && <ApplianceList appliances={appliances} filter={filter} onFilter={setFilter} onOpen={onOpen} onPick={onPick} />}
        {view === 'reminders' && <ReminderList reminders={reminders} onOpen={onOpen} />}
        {view === 'settings' && <SettingsPanel account={account} />}
      </main>
      <div className="mobile-navigation"><Navigation view={view} onNavigate={navigate} /></div>
    </div>
  )
}
