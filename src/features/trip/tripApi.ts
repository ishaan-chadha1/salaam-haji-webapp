import { load, remove, save } from '../../lib/storage'
import { supabase } from '../../lib/supabase'
import { HAJJ_BOT_URL } from '../chat/hajjBot'

/** My Trip runs on the Hajj GPT server (hajj-bot/lib/trip): it reads the
 *  document, saves the trip and works out the alerts, for this app and the phone app. */
const URL_BASE = HAJJ_BOT_URL.replace(/\/chat$/, '/trip')

export type Kind = 'flight' | 'hotel' | 'transfer' | 'ziyarat' | 'other'
export type City = 'makkah' | 'madinah' | 'jeddah' | 'other'
/** Date and time on the clock of the place where it happens. */
export type Moment = { date: string; time: string | null; tz: string }
export type TripItem = {
  id: string; kind: Kind; title: string; city: City; start: Moment; end: Moment | null
  from: string; to: string; place: string; terminal: string; notes: string
}
export type Trip = { title: string; umrahOnArrival: boolean | null; items: TripItem[] }
export type AlertGroup = 'prepare' | 'flights' | 'hotels' | 'outings' | 'worship'
export type Prefs = Record<AlertGroup, boolean>
export type TripAlert = { id: string; at: string; tz: string; group: AlertGroup; title: string; body: string; link: 'trip' | 'ritual' | 'chat' }
export type TripCheck = { itemId: string | null; message: string }
export type SavedTrip = { trip: Trip; prefs: Prefs; alerts: TripAlert[]; shareFamily: boolean; updatedAt: string }
export type FamilyTrip = { userId: string; trip: Trip }

export const ALL_ALERTS: Prefs = { prepare: true, flights: true, hotels: true, outings: true, worship: true }

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = (await supabase?.auth.getSession())?.data.session?.access_token
  if (!token) throw new Error('Please sign in to use My Trip.')
  let res: Response
  try {
    res = await fetch(URL_BASE + path, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(70_000) })
  } catch (e) {
    throw new Error((e as Error).name === 'TimeoutError' ? 'That took too long. Please try again.' : 'No connection. Please check your internet and try again.')
  }
  const body = await res.json().catch(() => null)
  if (!res.ok || !body) throw new Error(body?.error ?? 'Something went wrong. Please try again.')
  return body as T
}

// A copy stays on the device, so the trip opens without internet.
const key = (userId: string) => `trip_v1_${userId}`
export const cachedTrip = (userId: string) => load<SavedTrip | null>(key(userId), null)
const keep = (userId: string, t: SavedTrip | null) => (t ? save(key(userId), t) : remove(key(userId)))

export async function loadTrip(userId: string): Promise<SavedTrip | null> {
  const r = await call<SavedTrip | { trip: null }>('')
  const t = r.trip ? (r as SavedTrip) : null
  keep(userId, t)
  return t
}

export async function saveTrip(userId: string, t: Pick<SavedTrip, 'trip' | 'prefs' | 'shareFamily'>): Promise<SavedTrip> {
  const r = await call<SavedTrip>('', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(t) })
  keep(userId, r)
  return r
}

export async function deleteTrip(userId: string): Promise<void> {
  await call('', { method: 'DELETE' })
  keep(userId, null)
}

export type Draft = { trip: Trip; skipped: number; checks: TripCheck[] }
export async function readDocument(source: File | string): Promise<Draft> {
  const form = new FormData()
  if (typeof source === 'string') form.set('text', source)
  else {
    const file = source.type.startsWith('image/') ? await shrink(source) : source
    if (file.size > 4 * 1024 * 1024) throw new Error('That file is too big. Please use one under 4 MB, or paste the text instead.')
    form.set('file', file)
  }
  return call<Draft>('/read', { method: 'POST', body: form })
}

/** Phone photos are far bigger than needed to read them; redrawing also drops the photo's location data. */
async function shrink(file: File): Promise<File> {
  let bmp: ImageBitmap
  try { bmp = await createImageBitmap(file) } catch { throw new Error('That photo could not be opened. Please use a JPG or PNG.') }
  const scale = Math.min(1, 2400 / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85))
  if (!blob) throw new Error('That photo could not be opened. Please use a JPG or PNG.')
  return new File([blob], 'photo.jpg', { type: 'image/jpeg' })
}

/** Trips family members chose to share. Row level security decides what comes back. */
export async function loadFamilyTrips(userId: string): Promise<FamilyTrip[]> {
  if (!supabase) return []
  const { data, error } = await supabase.from('trips').select('user_id, trip').eq('share_family', true).neq('user_id', userId)
  if (error) return []
  return data.map((r) => ({ userId: r.user_id as string, trip: r.trip as Trip }))
}
