import { Bell, ClipboardPaste, FileUp, PencilLine, Trash2, Users } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button, Card, Notice, Page, PageHeader, Sheet, Spinner } from '../../components/ui'
import { useAuth } from '../../store/auth'
import { useSettings } from '../../store/settings'
import { useFamily } from '../family/familyStore'
import { Timeline } from './Timeline'
import { ALL_ALERTS, cachedTrip, deleteTrip, loadFamilyTrips, loadTrip, readDocument, saveTrip, type Draft, type FamilyTrip, type SavedTrip } from './tripApi'
import { TripEditor } from './TripEditor'
import { alertLabel, momentAt, nextUp, until } from './tripTime'

const EMPTY: Draft = { trip: { title: 'My trip', umrahOnArrival: null, items: [] }, skipped: 0, checks: [] }

export function TripScreen() {
  const user = useAuth((s) => s.user)
  const use24h = useSettings((s) => s.use24h)
  const members = useFamily((s) => s.members)
  const userId = user?.id ?? ''
  const [saved, setSaved] = useState<SavedTrip | null>(() => cachedTrip(userId))
  const [loading, setLoading] = useState(!saved)
  const [offline, setOffline] = useState(false)
  const [draft, setDraft] = useState<(Draft & { fromDocument: boolean }) | null>(null)
  const [family, setFamily] = useState<FamilyTrip[]>([])
  const [reading, setReading] = useState(false)
  const [pasting, setPasting] = useState(false)
  const [text, setText] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!userId) return
    let live = true
    loadTrip(userId).then((t) => { if (live) { setSaved(t); setOffline(false) } }).catch(() => { if (live) setOffline(true) }).finally(() => { if (live) setLoading(false) })
    loadFamilyTrips(userId).then((t) => { if (live) setFamily(t) })
    return () => { live = false }
  }, [userId, attempt])

  async function read(source: File | string) {
    setPasting(false)
    setReading(true)
    setError(null)
    try {
      setDraft({ ...(await readDocument(source)), fromDocument: true })
      setText('')
      window.scrollTo(0, 0)
    } catch (e) { setError((e as Error).message) }
    setReading(false)
  }

  if (loading) return <Page><PageHeader title="My Trip" /><Spinner /></Page>
  if (reading) {
    return (
      <Page>
        <PageHeader title="My Trip" />
        <div role="status"><Spinner label="Reading your itinerary. This can take up to a minute…" /></div>
      </Page>
    )
  }
  if (draft) {
    return (
      <Page>
        <PageHeader title={draft.fromDocument ? 'Check your trip' : saved ? 'Edit trip' : 'New trip'} back={false} />
        <TripEditor
          initial={{ trip: draft.trip, prefs: saved?.prefs ?? ALL_ALERTS, shareFamily: saved?.shareFamily ?? false }}
          checks={draft.checks} skipped={draft.skipped} fromDocument={draft.fromDocument} onCancel={() => setDraft(null)}
          onSave={async (v) => { setSaved(await saveTrip(userId, v)); setOffline(false); setDraft(null); window.scrollTo(0, 0) }}
        />
      </Page>
    )
  }

  const next = saved && nextUp(saved.trip.items)
  const coming = saved?.alerts.filter((a) => +new Date(a.at) > Date.now()) ?? []
  return (
    <Page>
      <PageHeader title="My Trip" subtitle={saved?.trip.title} />
      <input ref={fileInput} type="file" aria-label="Choose itinerary" accept="application/pdf,image/*" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) read(f) }} />
      <div className="space-y-5">
        {error && <div role="alert"><Notice tone="error">{error}</Notice></div>}
        {offline && <Notice tone="warn">{saved ? 'Showing the copy saved on this device. Connect to the internet to make changes.' : 'Could not load your trip. Please check your internet and try again.'}</Notice>}

        {offline && <Button variant="secondary" className="w-full" onClick={() => { setLoading(!saved); setAttempt((n) => n + 1) }}>Try again</Button>}

        {saved ? (
          <>
            {next && (
              <section className="rounded-3xl border border-[#eab308]/25 bg-gradient-to-br from-[#065f46] to-[#022c22] p-5 text-white">
                <p className="text-sm text-white/70">Next, {until(momentAt(next.start, '09:00'))}</p>
                <p className="text-xl font-bold">{next.title}</p>
                {next.from && next.to && <p className="text-white/80">{next.from} → {next.to}</p>}
              </section>
            )}
            <Timeline items={saved.trip.items} />
            {coming.length > 0 && (
              <section>
                <h2 className="mb-2 flex items-center gap-2 font-semibold text-ink"><Bell className="size-4 text-primary" /> Your reminders</h2>
                <p className="mb-2 text-sm text-muted">Listed here for now. Pop-up alerts are coming to the phone app.</p>
                <Card className="divide-y divide-line py-1">
                  {coming.map((a) => (
                    <div key={a.id} className="py-3">
                      <p className="text-xs font-medium text-primary">{alertLabel(a.at, a.tz, use24h)}</p>
                      <p className="font-medium text-ink">{a.title}</p>
                      <p className="text-sm text-muted">{a.body}</p>
                    </div>
                  ))}
                </Card>
              </section>
            )}
            <div className="grid gap-2 sm:grid-cols-3">
              <Button onClick={() => { setDraft({ trip: saved.trip, skipped: 0, checks: [], fromDocument: false }); window.scrollTo(0, 0) }}><PencilLine className="size-4" /> Edit trip</Button>
              <Button variant="secondary" onClick={() => fileInput.current?.click()}><FileUp className="size-4" /> Upload a new one</Button>
              <Button variant="ghost" className="text-danger" onClick={() => setConfirming(true)}><Trash2 className="size-4" /> Delete trip</Button>
            </div>
          </>
        ) : !offline && (
          <section>
            <p className="mb-4 text-ink">Add your itinerary and see your flights, hotels and ziyarat in one place, with reminders at the right time.</p>
            <div className="space-y-2">
              {([
                [<FileUp />, 'Upload a PDF or photo', 'Your ticket, voucher or agent’s itinerary', () => fileInput.current?.click()],
                [<ClipboardPaste />, 'Paste the text', 'From WhatsApp or an email', () => setPasting(true)],
                [<PencilLine />, 'Fill it in myself', 'Add each flight and hotel', () => setDraft({ ...EMPTY, fromDocument: false })],
              ] as const).map(([icon, title, hint, go]) => (
                <Card key={title} onClick={go}>
                  <span className="flex items-center gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">{icon}</span>
                    <span><span className="block font-semibold text-ink">{title}</span><span className="block text-sm text-muted">{hint}</span></span>
                  </span>
                </Card>
              ))}
            </div>
            <p className="mt-4 text-sm text-muted">Your document is sent to Google’s AI to be read. We don’t keep the file, and we leave out passport numbers.</p>
          </section>
        )}

        {family.map((f) => (
          <details key={f.userId} className="rounded-2xl border border-line bg-surface p-4">
            <summary className="flex cursor-pointer items-center gap-2 font-semibold text-ink"><Users className="size-4 text-primary" /> {members.find((m) => m.userId === f.userId)?.name ?? 'Family member'}: {f.trip.title}</summary>
            <div className="mt-3"><Timeline items={f.trip.items} /></div>
          </details>
        ))}
      </div>

      <Sheet open={pasting} onClose={() => setPasting(false)} title="Paste your itinerary">
        <textarea autoFocus aria-label="Itinerary text" value={text} maxLength={20000} onChange={(e) => setText(e.target.value)} rows={9} placeholder="Flights, hotels, dates and times…"
          className="w-full rounded-xl border border-line bg-surface-2 p-3 text-ink outline-none focus:border-primary" />
        <Button className="mt-3 w-full" disabled={text.trim().length < 20} onClick={() => read(text)}>Read it</Button>
      </Sheet>
      <Sheet open={confirming} onClose={() => setConfirming(false)} title="Delete this trip?">
        <p className="text-ink">Your trip and its reminders will be removed. This cannot be undone.</p>
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirming(false)}>Keep</Button>
          <Button variant="danger" className="flex-1" onClick={async () => {
            setConfirming(false)
            setError(null)
            try { await deleteTrip(userId); setSaved(null) } catch (e) { setError((e as Error).message) }
          }}>Delete</Button>
        </div>
      </Sheet>
    </Page>
  )
}
