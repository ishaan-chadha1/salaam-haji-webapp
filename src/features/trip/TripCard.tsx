import { ChevronRight, Plane } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../store/auth'
import { cachedTrip, loadTrip } from './tripApi'
import { momentAt, nextUp, until } from './tripTime'

/** Home: what comes next, or an invitation to add the trip. */
export function TripCard() {
  const navigate = useNavigate()
  const userId = useAuth((s) => s.user?.id ?? '')
  const [saved, setSaved] = useState(() => cachedTrip(userId))
  useEffect(() => {
    if (userId) loadTrip(userId).then(setSaved).catch(() => {})
  }, [userId])
  const next = saved && nextUp(saved.trip.items)
  return (
    <button onClick={() => navigate('/trip')} className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-left transition hover:border-primary/60">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary"><Plane className="size-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-ink">{next ? next.title : saved ? saved.trip.title : 'Add your trip'}</span>
        <span className="block text-sm text-muted">{next ? `Next, ${until(momentAt(next.start, '09:00'))}` : saved ? 'Open My Trip' : 'Upload your itinerary and get reminders'}</span>
      </span>
      <ChevronRight className="size-5 text-muted" />
    </button>
  )
}
