import clsx from 'clsx'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Button, Field, Notice, Sheet } from '../../components/ui'
import { FeatureFlags } from '../../lib/featureFlags'
import { blankItem, ItemSheet, KIND_NAMES } from './ItemSheet'
import { KIND_ICONS, Timeline } from './Timeline'
import type { AlertGroup, Kind, Prefs, SavedTrip, Trip, TripCheck, TripItem } from './tripApi'

const ALL_GROUPS: [AlertGroup, string, string][] = [
  ['prepare', 'Getting ready', 'A week before: visa, vaccines, Ihram'],
  ['flights', 'Flights', 'The day before, before leaving, and on landing'],
  ['hotels', 'Hotels', 'The evening before checkout'],
  ['outings', 'Transfers and ziyarat', 'Pickup time and place'],
  ['worship', 'Umrah reminders', 'Ihram, starting Umrah, Farewell Tawaf'],
]
const GROUPS = ALL_GROUPS.filter(([g]) => g !== 'worship' || FeatureFlags.umrahReminders)

function Switch({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
      <span className="flex-1"><span className="block font-medium text-ink">{label}</span><span className="block text-sm text-muted">{hint}</span></span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className={clsx('flex h-7 w-12 items-center rounded-full p-1 transition peer-focus-visible:ring-2 peer-focus-visible:ring-primary', checked ? 'bg-primary' : 'bg-line')}>
        <span className={clsx('size-5 rounded-full bg-white transition', checked && 'translate-x-5')} />
      </span>
    </label>
  )
}

type Value = Pick<SavedTrip, 'trip' | 'prefs' | 'shareFamily'>

/** Check, correct and save: used for a new draft and for later changes. */
export function TripEditor({ initial, checks, skipped, fromDocument, onSave, onCancel }: {
  initial: Value; checks: TripCheck[]; skipped: number; fromDocument: boolean; onSave: (v: Value) => Promise<void>; onCancel: () => void
}) {
  const [trip, setTrip] = useState<Trip>(initial.trip)
  const [prefs, setPrefs] = useState<Prefs>(initial.prefs)
  const [shareFamily, setShareFamily] = useState(initial.shareFamily)
  const [fixed, setFixed] = useState<string[]>([])
  const [editing, setEditing] = useState<TripItem | null>(null)
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const open = checks.filter((c) => !c.itemId || (!fixed.includes(c.itemId) && trip.items.some((i) => i.id === c.itemId)))
  const asksUmrah = FeatureFlags.umrahReminders && trip.items.some((i) => i.kind === 'flight')
  const isNew = editing != null && !trip.items.some((i) => i.id === editing.id)

  async function submit() {
    if (asksUmrah && trip.umrahOnArrival == null) return setError('Please answer the Umrah question above, so we know whether to remind you about Ihram.')
    setBusy(true)
    setError(null)
    try { await onSave({ trip: { ...trip, title: trip.title.trim() || 'My trip' }, prefs, shareFamily }) } catch (e) { setError((e as Error).message); setBusy(false) }
  }

  return (
    <div className="space-y-5">
      {fromDocument && (
        <Notice tone="warn"><b>Please check every date and time.</b> This was read by AI and can have mistakes. Tap anything to correct it.</Notice>
      )}
      {skipped > 0 && <Notice tone="error">{skipped} {skipped === 1 ? 'entry was' : 'entries were'} left out because the date was not clear. Please add {skipped === 1 ? 'it' : 'them'} below.</Notice>}
      {open.length > 0 && (
        <Notice tone="warn"><b>These need a look</b><ul className="mt-1 list-disc space-y-1 pl-5">{open.map((c) => <li key={c.message}>{c.message}</li>)}</ul></Notice>
      )}
      <Field label="Trip name" value={trip.title} maxLength={80} onChange={(e) => setTrip({ ...trip, title: e.target.value })} />

      <section>
        {trip.items.length > 0 && <Timeline items={trip.items} problems={new Set(open.map((c) => c.itemId))} onEdit={setEditing} />}
        <Button variant="secondary" className="mt-3 w-full" onClick={() => setAdding(true)}><Plus className="size-4" /> Add to trip</Button>
      </section>

      {asksUmrah && (
        <fieldset className="rounded-2xl border border-line bg-surface p-4">
          <legend className="sr-only">Umrah on arrival</legend>
          <p className="font-semibold text-ink">Will you do Umrah straight after landing?</p>
          <p className="mb-3 text-sm text-muted">If yes, we remind you about Ihram before you fly.</p>
          <div className="grid grid-cols-2 gap-2">
            {([[true, 'Yes'], [false, 'No, later']] as const).map(([v, label]) => (
              <button key={label} type="button" aria-pressed={trip.umrahOnArrival === v} onClick={() => { setTrip({ ...trip, umrahOnArrival: v }); setError(null) }}
                className={clsx('min-h-11 rounded-full border text-sm font-semibold', trip.umrahOnArrival === v ? 'border-primary bg-primary text-on-primary' : 'border-line bg-surface-2 text-ink')}>{label}</button>
            ))}
          </div>
        </fieldset>
      )}

      <section className="rounded-2xl border border-line bg-surface px-4 py-2">
        <h2 className="pt-2 font-semibold text-ink">Alerts</h2>
        <p className="text-sm text-muted">No alerts at night, except when you land.</p>
        <div className="divide-y divide-line">
          {GROUPS.map(([g, label, hint]) => <Switch key={g} label={label} hint={hint} checked={prefs[g]} onChange={(v) => setPrefs({ ...prefs, [g]: v })} />)}
        </div>
      </section>
      <section className="rounded-2xl border border-line bg-surface px-4 py-1">
        <Switch label="Share with my family" hint="Your family group can see this trip. They can't change it." checked={shareFamily} onChange={setShareFamily} />
      </section>

      {error && <div role="alert"><Notice tone="error">{error}</Notice></div>}
      <div className="flex gap-2">
        <Button variant="secondary" disabled={busy} onClick={onCancel}>Cancel</Button>
        <Button className="flex-1" loading={busy} disabled={!trip.items.length} onClick={submit}>Save trip</Button>
      </div>

      <Sheet open={adding} onClose={() => setAdding(false)} title="What would you like to add?">
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(KIND_NAMES) as Kind[]).map((k) => (
            <button key={k} onClick={() => { setAdding(false); setEditing(blankItem(k)) }} className="flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-surface-2 px-4 font-medium text-ink [&>svg]:size-5 [&>svg]:text-primary">
              {KIND_ICONS[k]} {KIND_NAMES[k]}
            </button>
          ))}
        </div>
      </Sheet>
      {editing && (
        <ItemSheet key={editing.id} item={editing} isNew={isNew} onClose={() => setEditing(null)}
          onRemove={() => { setTrip({ ...trip, items: trip.items.filter((i) => i.id !== editing.id) }); setEditing(null) }}
          onSave={(i) => {
            setTrip({ ...trip, items: isNew ? [...trip.items, i] : trip.items.map((x) => (x.id === i.id ? i : x)) })
            setFixed((f) => [...f, i.id])
            setEditing(null)
          }} />
      )}
    </div>
  )
}
