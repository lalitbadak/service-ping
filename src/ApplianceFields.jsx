import { ChevronDown } from 'lucide-react'
import { applianceTypes, categories, rooms } from './catalog.js'
import { todayInIndia } from './dates.js'
import { maxBarcodeLength } from './read-barcode.js'

function Field({ name, label, values, onChange, scannedFields, maxLength, type = 'text', placeholder, hint }) {
  return (
    <label className="field" data-scan-filled={scannedFields.includes(name) || undefined}>
      <span>{label}</span>
      <input name={name} value={values[name]} onChange={onChange}
        type={type} maxLength={maxLength} placeholder={placeholder} inputMode={name === 'interval' ? 'numeric' : undefined} />
      {hint && <small>{hint}</small>}
    </label>
  )
}

export function ApplianceFields({ fields, onChange, scannedFields }) {
  const values = { values: fields, onChange, scannedFields }
  const today = todayInIndia()
  return (
    <>
      <section className="form-section">
        <h3>Appliance details</h3>
        <div className="form-grid">
          <label className="field" data-scan-filled={scannedFields.includes('type') || undefined}>
            <span>Appliance type</span>
            <select name="type" aria-label="Appliance type" value={fields.type} onChange={onChange}>
              <option value="other">Other</option>
              {categories.map(group => (
                <optgroup key={group.id} label={group.name}>
                  {applianceTypes.filter(type => type.category === group.id).map(type => (
                    <option key={type.id} value={type.id}>{type.name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <Field {...values} name="name" label="Name" placeholder="e.g. Bedroom AC" maxLength={100} />
          <Field {...values} name="brand" label="Brand" maxLength={80} />
          <Field {...values} name="model" label="Model" maxLength={80} />
          <Field {...values} name="serial" label="Serial number" maxLength={80} />
          <label className="field">
            <span>Room</span>
            <select name="room" aria-label="Room" value={fields.room} onChange={onChange}>
              <option value="">Select room</option>
              {rooms.map(room => <option key={room}>{room}</option>)}
            </select>
          </label>
        </div>
        <label className="field description-field" data-scan-filled={scannedFields.includes('barcode') || undefined}>
          <span>Barcode / QR value</span>
          <textarea name="barcode" aria-label="Barcode / QR value" value={fields.barcode}
            onChange={onChange} rows={1} maxLength={maxBarcodeLength} spellCheck={false} />
        </label>
        <label className="field description-field">
          <span>Description</span>
          <textarea name="description" aria-label="Description" value={fields.description} onChange={onChange}
            rows={3} maxLength={500} placeholder="Add specs, spare parts or service notes" />
        </label>
      </section>
      <section className="form-section">
        <h3>Warranty & service</h3>
        <div className="form-grid">
          <Field {...values} name="purchaseDate" label="Purchase date" type="date" />
          <Field {...values} name="warrantyEnd" label="Warranty ends" type="date"
            hint={fields.warrantyEnd && fields.warrantyEnd < today ? 'Warranty expired' : ''} />
          <Field {...values} name="nextService" label="Next service" type="date" />
          <Field {...values} name="secondaryEnd" label="Extra warranty / AMC ends" type="date"
            hint={[fields.secondaryName, fields.secondaryEnd && fields.secondaryEnd < today ? 'Coverage expired' : '']
              .filter(Boolean).join(' · ')} />
        </div>
        <details className="more-dates">
          <summary>More dates & coverage <ChevronDown size={16} aria-hidden="true" /></summary>
          <div className="form-grid">
            <Field {...values} name="secondaryName" label="Extra coverage name" placeholder="e.g. Compressor warranty" maxLength={80} />
            <Field {...values} name="returnBy" label="Return by" type="date" />
            <Field {...values} name="lastService" label="Last service" type="date" />
            <Field {...values} name="interval" label="Service interval (months)" maxLength={3} />
          </div>
        </details>
      </section>
    </>
  )
}
