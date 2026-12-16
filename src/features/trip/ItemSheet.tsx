import { useState } from 'react'
import { Button, Field, Notice, Sheet } from '../../components/ui'
import type { City, Kind, Moment, TripItem } from './tripApi'
import { momentAt } from './tripTime'

const SAUDI = 'Asia/Riyadh'
const ZONES: [string, string][] = [
  ['Asia/Kolkata', 'India'], [SAUDI, 'Saudi Arabia'], ['Asia/Dubai', 'UAE'], ['Asia/Qatar', 'Qatar'], ['Asia/Muscat', 'Oman'],
  ['Asia/Kuwait', 'Kuwait'], ['Asia/Bahrain', 'Bahrain'], ['Asia/Karachi', 'Pakistan'], ['Asia/Dhaka', 'Bangladesh'], ['Asia/Colombo', 'Sri Lanka'],
  ['Asia/Kuala_Lumpur', 'Malaysia'], ['Asia/Jakarta', 'Indonesia (Jakarta)'], ['Europe/Istanbul', 'Turkey'], ['Africa/Cairo', 'Egypt'], ['Europe/London', 'UK'],
]
export const KIND_NAMES: Record<Kind, string> = { flight: 'Flight', hotel: 'Hotel', transfer: 'Transfer', ziyarat: 'Ziyarat', other: 'Other' }
const CITIES: [City, string][] = [['makkah', 'Makkah'], ['madinah', 'Madinah'], ['jeddah', 'Jeddah'], ['other', 'Somewhere else']]
const select = 'w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-ink outline-none focus:border-primary'

export function blankItem(kind: Kind): TripItem {
  return {
    id: crypto.randomUUID().slice(0, 8), kind, title: '', city: kind === 'flight' ? 'jeddah' : 'makkah',
    start: { date: '', time: null, tz: kind === 'flight' ? 'Asia/Kolkata' : SAUDI },
    end: kind === 'flight' || kind === 'hotel' ? { date: '', time: null, tz: SAUDI } : null,
    from: '', to: '', place: '', terminal: '', notes: '',
  }
}

function When({ label, value, zones, onChange }: { label: string; value: Moment; zones: boolean; onChange: (m: Moment) => void }) {
  return (
    <fieldset className="rounded-2xl border border-line p-3">
      <legend className="px-1 text-sm font-semibold text-ink">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Date" type="date" value={value.date} onChange={(e) => onChange({ ...value, date: e.target.value })} />
        <Field label="Time" type="time" value={value.time ?? ''} onChange={(e) => onChange({ ...value, time: e.target.value || null })} />
      </div>
      {zones && (
        <label className="mt-2 block">
          <span className="mb-1 block text-sm font-medium text-ink">Local time in</span>
          <select className={select} value={value.tz} onChange={(e) => onChange({ ...value, tz: e.target.value })}>
            {!ZONES.some(([z]) => z === value.tz) && <option value={value.tz}>{value.tz.split('/').pop()?.replace(/_/g, ' ')}</option>}
            {ZONES.map(([z, name]) => <option key={z} value={z}>{name}</option>)}
          </select>
        </label>
      )}
    </fieldset>
  )
}

export function ItemSheet({ item, isNew, onSave, onRemove, onClose }: {
  item: TripItem; isNew: boolean; onSave: (i: TripItem) => void; onRemove: () => void; onClose: () => void
}) {
  const [i, setI] = useState(item)
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<TripItem>) => { setI((x) => ({ ...x, ...patch })); setError(null) }
  const ranged = i.kind === 'flight' || i.kind === 'hotel'
  const end = i.end ?? { date: '', time: null, tz: i.start.tz }

  function submit() {
    if (!i.title.trim()) return setError('Please add a name.')
    if (!i.start.date) return setError(i.kind === 'hotel' ? 'Please add the check-in date.' : 'Please add the date.')
    const done = { ...i, title: i.title.trim(), end: i.end?.date ? i.end : null }
    if (done.end && +momentAt(done.end, '23:59') < +momentAt(done.start, '00:00')) return setError(i.kind === 'hotel' ? 'Check-out is before check-in.' : 'It ends before it starts. Check both dates.')
    onSave(done)
  }

  return (
    <Sheet open onClose={onClose} title={`${isNew ? 'Add' : 'Edit'} ${KIND_NAMES[i.kind].toLowerCase()}`}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <Field label={i.kind === 'flight' ? 'Airline and flight number' : i.kind === 'hotel' ? 'Hotel name' : 'Name'} value={i.title} maxLength={120} onChange={(e) => set({ title: e.target.value })}
          placeholder={{ flight: 'Saudia SV751', hotel: 'Hotel name', transfer: 'Airport to Makkah', ziyarat: 'Makkah ziyarat', other: 'Group briefing' }[i.kind]} />
        {(i.kind === 'flight' || i.kind === 'transfer') && (
          <div className="grid grid-cols-2 gap-2">
            <Field label="From" value={i.from} maxLength={120} onChange={(e) => set({ from: e.target.value })} />
            <Field label="To" value={i.to} maxLength={120} onChange={(e) => set({ to: e.target.value })} />
          </div>
        )}
        <When label={i.kind === 'flight' ? 'Departure' : i.kind === 'hotel' ? 'Check-in' : 'When'} value={i.start} zones={i.kind === 'flight' || i.kind === 'other'} onChange={(start) => set({ start })} />
        {ranged && <When label={i.kind === 'flight' ? 'Arrival' : 'Check-out'} value={end} zones={i.kind === 'flight'} onChange={(e) => set({ end: e })} />}
        {i.kind === 'flight' ? (
          <Field label="Departure terminal" value={i.terminal} maxLength={40} onChange={(e) => set({ terminal: e.target.value })} />
        ) : (
          <>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-ink">City</span>
              <select className={select} value={i.city} onChange={(e) => set({ city: e.target.value as City })}>
                {CITIES.map(([c, name]) => <option key={c} value={c}>{name}</option>)}
              </select>
            </label>
            <Field label={i.kind === 'hotel' ? 'Address or area' : 'Pickup or meeting place'} value={i.place} maxLength={200} onChange={(e) => set({ place: e.target.value })} />
          </>
        )}
        <Field label="Notes" value={i.notes} maxLength={400} onChange={(e) => set({ notes: e.target.value })} hint="Please don't add passport or card numbers." />
        {error && <div role="alert"><Notice tone="error">{error}</Notice></div>}
        <div className="flex gap-2 pt-1">
          {!isNew && <Button type="button" variant="secondary" className="text-danger" onClick={onRemove}>Remove</Button>}
          <Button type="submit" className="flex-1">{isNew ? 'Add' : 'Done'}</Button>
        </div>
      </form>
    </Sheet>
  )
}
