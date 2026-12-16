import { create } from 'zustand'
import { hijriDate } from '../../lib/hijri'
import { load, save } from '../../lib/storage'

// Prayer times from Aladhan (the Flutter app's legacy source; free, no key).

export const PRAYERS = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const
export type PrayerName = (typeof PRAYERS)[number]

export type DayTimings = {
  date: string // yyyy-mm-dd at the place
  timeZone: string // the place's, e.g. "Asia/Riyadh": the times below are on ITS clock
  timings: Record<PrayerName | 'Imsak' | 'Midnight', string> // "HH:mm"
  hijri: { day: number; month: string; monthNumber: number; year: number }
  gregorian: string
}

export const CALC_METHODS: { id: number; name: string }[] = [
  { id: 4, name: 'Umm al-Qura, Makkah' },
  { id: 3, name: 'Muslim World League' },
  { id: 2, name: 'ISNA (North America)' },
  { id: 5, name: 'Egyptian General Authority' },
  { id: 1, name: 'University of Islamic Sciences, Karachi' },
  { id: 8, name: 'Gulf Region' },
  { id: 9, name: 'Kuwait' },
  { id: 10, name: 'Qatar' },
  { id: 11, name: 'Singapore (MUIS)' },
  { id: 13, name: 'Diyanet, Turkey' },
  { id: 15, name: 'Moonsighting Committee' },
]

export function ymd(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export async function fetchTimings(date: Date, lat: number, lng: number, method: number, school: number): Promise<DayTimings> {
  const key = `timings2_${ymd(date)}_${lat.toFixed(2)}_${lng.toFixed(2)}_${method}_${school}`
  const cached = load<DayTimings | null>(key, null)
  if (cached) return cached
  const dd = `${String(date.getDate()).padStart(2, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${date.getFullYear()}`
  const res = await fetch(`https://api.aladhan.com/v1/timings/${dd}?latitude=${lat}&longitude=${lng}&method=${method}&school=${school}`)
  if (!res.ok) throw new Error('Could not load prayer times')
  const j = (await res.json()).data
  const strip = (s: string) => s.slice(0, 5)
  const t = j.timings
  const out: DayTimings = {
    date: ymd(date),
    timeZone: j.meta.timezone,
    timings: {
      Imsak: strip(t.Imsak),
      Fajr: strip(t.Fajr),
      Sunrise: strip(t.Sunrise),
      Dhuhr: strip(t.Dhuhr),
      Asr: strip(t.Asr),
      Maghrib: strip(t.Maghrib),
      Isha: strip(t.Isha),
      Midnight: strip(t.Midnight),
    },
    hijri: hijriDate(new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12)),
    gregorian: j.date.readable,
  }
  save(key, out)
  return out
}

/** Wall-clock date and time at [timeZone] right now. */
function partsIn(timeZone: string, at: Date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
      .formatToParts(at).map((x) => [x.type, Number(x.value)]),
  )
  return { y: p.year, m: p.month, d: p.day, asUtc: Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) }
}

/** The calendar day it is at [timeZone], as a plain local Date. */
export function dayIn(timeZone: string, at = new Date()): Date {
  const p = partsIn(timeZone, at)
  return new Date(p.y, p.m - 1, p.d, 12)
}

/** The moment it is "HH:mm" on [day] (yyyy-mm-dd) at [timeZone]. Prayer times
 *  for Makkah must not be read on the phone's own clock. */
export function atTime(day: string, hhmm: string, timeZone: string): Date {
  const [y, mo, d] = day.split('-').map(Number)
  const [h, m] = hhmm.split(':').map(Number)
  const wall = Date.UTC(y, mo - 1, d, h, m)
  const offset = (at: number) => partsIn(timeZone, new Date(at)).asUtc - Math.floor(at / 1000) * 1000
  const guess = wall - offset(wall)
  return new Date(wall - offset(guess)) // second pass settles days when clocks change
}

/** "Makkah time" style note when the place is not on the device's clock. */
export function otherClock(timeZone: string, at = new Date()): boolean {
  return Math.abs(partsIn(timeZone, at).asUtc + at.getTimezoneOffset() * 60_000 - at.getTime()) > 60_000
}

export function formatTime(hhmm: string, use24h: boolean): string {
  if (use24h) return hhmm
  const [h, m] = hhmm.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`
}

export function nextPrayer(t: DayTimings, now = new Date()): { name: PrayerName; at: Date } {
  for (const name of PRAYERS) {
    if (name === 'Sunrise') continue
    const at = atTime(t.date, t.timings[name], t.timeZone)
    if (at > now) return { name, at }
  }
  // After Isha: tomorrow's Fajr, within a minute or so of today's.
  const [y, m, d] = t.date.split('-').map(Number)
  return { name: 'Fajr', at: atTime(ymd(new Date(y, m - 1, d + 1, 12)), t.timings.Fajr, t.timeZone) }
}

export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

type TimingsState = {
  today: DayTimings | null
  error: string | null
  loading: boolean
  refresh: (lat: number, lng: number, method: number, school: number) => Promise<void>
}

export const useTimings = create<TimingsState>((set) => ({
  today: null,
  error: null,
  loading: false,
  refresh: async (lat, lng, method, school) => {
    set({ loading: true, error: null })
    try {
      let today = await fetchTimings(new Date(), lat, lng, method, school)
      // It may already be tomorrow (or still yesterday) there.
      const there = dayIn(today.timeZone)
      if (ymd(there) !== today.date) today = await fetchTimings(there, lat, lng, method, school)
      set({ today, loading: false })
    } catch {
      set({ error: 'Could not load prayer times. Check your connection and try again.', loading: false })
    }
  },
}))
