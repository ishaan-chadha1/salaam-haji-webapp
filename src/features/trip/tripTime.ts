import { atTime, formatTime } from '../prayer/prayerTimes'
import type { Moment, TripItem } from './tripApi'

export const momentAt = (m: Moment, fallback = '12:00') => atTime(m.date, m.time ?? fallback, m.tz)
// With no check-in time, the hotel goes after that day's journey to it.
const order = (i: TripItem) => +momentAt(i.start, i.kind === 'hotel' ? '23:59' : '12:00')
export const byTime = (items: TripItem[]) => [...items].sort((a, b) => order(a) - order(b))

/** "Fri 5 Mar" for a YYYY-MM-DD date. */
export const dayLabel = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))

export const momentLabel = (m: Moment, use24h: boolean) => dayLabel(m.date) + (m.time ? `, ${formatTime(m.time, use24h)}` : '')

export function alertLabel(at: string, tz: string, use24h: boolean): string {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: !use24h, timeZone: tz }).format(new Date(at))
}

/** Over once it has ended, or at the end of its day when no time is known. */
export const isOver = (i: TripItem, now = new Date()) => {
  const last = i.end ?? i.start
  return +momentAt(last, '23:59') < +now
}

/** The next thing to happen; a hotel stay in progress does not hide what follows it. */
export const nextUp = (items: TripItem[], now = new Date()) => byTime(items).find((i) => +momentAt(i.start, '23:59') > +now)

/** "in 3 days", "in 5 hours", "now" */
export function until(at: Date, now = new Date()): string {
  const min = Math.round((+at - +now) / 60_000)
  if (min <= 1) return 'now'
  if (min < 60) return `in ${min} minutes`
  const h = Math.round(min / 60)
  if (h < 36) return `in ${h} hour${h === 1 ? '' : 's'}`
  return `in ${Math.round(h / 24)} days`
}
