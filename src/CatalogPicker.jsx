import { useState } from 'react'
import { ArrowRight, Check, ChevronDown, Plus, Search } from 'lucide-react'
import { applianceType, applianceTypes, categories, matchesAppliance, otherType, popularTypes } from './catalog.js'
import { ApplianceIcon, Brand } from './ui.jsx'
import { AccountControls } from './AccountControls.jsx'

export function CatalogPicker({ multiple = false, onSave, onSkip, loading, error, needsSaveCheck = false }) {
  const [selected, setSelected] = useState([])
  const [customName, setCustomName] = useState('')
  const [category, setCategory] = useState('popular')
  const [query, setQuery] = useState('')

  function selectType(id) {
    setSelected(previous => {
      if (previous.includes(id)) return previous.filter(value => value !== id)
      return multiple ? [...previous, id] : [id]
    })
  }

  const searchText = query.trim()
  let shown = popularTypes
  if (searchText) shown = applianceTypes.filter(type => matchesAppliance(type, searchText))
  else if (category === 'all') shown = applianceTypes
  else if (category !== 'popular') shown = applianceTypes.filter(type => type.category === category)

  const addingCustom = selected.includes(otherType.id)
  const blocked = loading || needsSaveCheck
  const buttonLabel = needsSaveCheck ? (loading ? 'Checking…' : 'Check saved appliances')
    : loading ? 'Saving…' : multiple ? (selected.length ? 'Save ' + selected.length : 'Continue') : 'Add appliance'

  function saveSelection(event) {
    event.preventDefault()
    if (loading) return
    if (needsSaveCheck) {
      onSave([])
      return
    }
    if (!selected.length) return
    onSave(selected.map(id => ({
      type: id,
      name: id === otherType.id ? customName.trim() : applianceType(id).name,
    })))
  }

  return (
    <form className="picker-form" onSubmit={saveSelection}>
      <div className="picker-body">
        <div className="picker-filters">
          <label className="search-box">
            <Search size={18} aria-hidden="true" />
            <input type="search" value={query} disabled={blocked} onChange={event => setQuery(event.target.value)}
              placeholder="Search appliances" aria-label="Search appliances" />
          </label>
          <label className="select-shell">
            <select value={searchText ? 'all' : category} aria-label="Appliance category" disabled={blocked}
              onChange={event => { setCategory(event.target.value); setQuery('') }}>
              <option value="popular">Popular</option>
              <option value="all">All types</option>
              {categories.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </label>
        </div>
        <div className="picker-list-title">
          <h3>{searchText ? 'Search results' : category === 'popular' ? 'Popular appliances'
            : category === 'all' ? 'All appliances' : categories.find(group => group.id === category)?.name}</h3>
          {!searchText && category === 'popular' && (
            <button type="button" className="text-button" disabled={blocked}
              onClick={() => setCategory('all')}>Browse {applianceTypes.length} types</button>
          )}
        </div>
        {!shown.length && <p className="picker-no-results">No matches. Choose Other to add your own.</p>}
        <div className="type-grid">
          {[...shown, otherType].map(type => {
            const chosen = selected.includes(type.id)
            return (
              <button type="button" key={type.id} className="type-card" aria-pressed={chosen} disabled={blocked}
                onClick={() => selectType(type.id)}>
                <ApplianceIcon type={type.id} size={20} />
                <span className="type-name">{type.name}</span>
                <span className="type-check" aria-hidden="true">{chosen && <Check size={12} strokeWidth={3} />}</span>
              </button>
            )
          })}
        </div>
        {addingCustom && (
          <label className="field custom-field">
            <span>Appliance name (optional)</span>
            <input value={customName} maxLength={100} disabled={blocked} onChange={event => setCustomName(event.target.value)}
              placeholder="e.g. Soda maker" />
          </label>
        )}
      </div>
      <div className="picker-footer">
        {error && <p className="error-message" role="alert">{error}</p>}
        <div className="picker-actions">
          <button className="button button-primary" disabled={loading || (!selected.length && !needsSaveCheck)} type="submit">
            {buttonLabel}
            {multiple ? <ArrowRight size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
          </button>
        </div>
        {onSkip && <button type="button" className="text-button skip-button" onClick={onSkip} disabled={blocked}>Skip for now</button>}
      </div>
    </form>
  )
}

export function Onboarding({ account, onSave, onSkip, loading, error, needsSaveCheck }) {
  return (
    <main className="onboarding">
      <aside className="onboarding-photo">
        <Brand />
        <div className="onboarding-photo-copy">
          <h2>Appliance care<br />made simple.</h2>
          <p>Keep warranties, photos and service dates together.</p>
        </div>
      </aside>
      <section className="onboarding-main">
        <div className="onboarding-title">
          <div className="onboarding-mobile-brand"><Brand /></div>
          <h1>Choose appliances</h1>
          <p>Select what you own. Add details anytime.</p>
          <AccountControls account={account} />
        </div>
        <CatalogPicker multiple onSave={onSave} onSkip={onSkip} loading={loading} error={error} needsSaveCheck={needsSaveCheck} />
      </section>
    </main>
  )
}
