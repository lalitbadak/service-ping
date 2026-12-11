import { useEffect, useId, useRef } from 'react'
import {
  AirVent, BatteryCharging, BrushCleaning, Cctv, CookingPot, Droplets,
  Flame, HeartPulse, House, Laptop, Microwave, Package, Refrigerator, Trees,
  Tv, WashingMachine, X,
} from 'lucide-react'
import { applianceType } from './catalog.js'

const categoryIcons = {
  air: AirVent,
  kitchen: CookingPot,
  water: Droplets,
  laundry: BrushCleaning,
  heating: Flame,
  power: BatteryCharging,
  entertainment: Tv,
  computing: Laptop,
  security: Cctv,
  care: HeartPulse,
  garden: Trees,
  fitness: HeartPulse,
  other: Package,
}

const typeIcons = {
  refrigerator: Refrigerator,
  'washing-machine': WashingMachine,
  microwave: Microwave,
}

export function ApplianceIcon({ type, size = 23 }) {
  const { category } = applianceType(type)
  const Icon = typeIcons[type] ?? categoryIcons[category]
  return <span className="appliance-icon" data-category={category}><Icon size={size} aria-hidden="true" /></span>
}

export function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark"><House size={21} strokeWidth={2.1} aria-hidden="true" /></span>
      <span>Service <span className="brand-secondary">Ping</span></span>
    </div>
  )
}

export function Modal({ title, description, onClose, children, narrow = false, busy = false }) {
  const dialog = useRef(null)
  const titleId = useId()
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className={'dialog' + (narrow ? ' dialog-narrow' : '')}
      aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); if (!busy) onClose() }}
    >
      <div className="dialog-header">
        <div>
          <h2 id={titleId}>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close" disabled={busy}>
          <X size={21} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  )
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><Icon size={24} aria-hidden="true" /></span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}
