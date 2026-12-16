import { expect, test } from 'vitest'
import { hijriDate } from '../../lib/hijri'
import { atTime, formatCountdown, nextPrayer, type DayTimings } from './prayerTimes'

const makkah: DayTimings = {
  date: '2026-12-15', timeZone: 'Asia/Riyadh', gregorian: '', hijri: hijriDate(new Date(2026, 11, 15, 12)),
  timings: { Imsak: '05:19', Fajr: '05:29', Sunrise: '06:51', Dhuhr: '12:16', Asr: '15:20', Maghrib: '17:41', Isha: '19:11', Midnight: '00:00' },
}
test('Makkah times count down correctly from India (was 3h 49m)', () => {
  const now = new Date('2026-12-15T08:27:00+05:30')
  const next = nextPrayer(makkah, now)
  expect(next.name).toBe('Dhuhr')
  expect(next.at.toISOString()).toBe('2026-12-15T09:16:00.000Z')
  expect(formatCountdown(next.at.getTime() - now.getTime())).toBe('6h 19m')
})
test("after Isha the next prayer is tomorrow's Fajr", () => {
  const next = nextPrayer(makkah, new Date('2026-12-15T22:00:00+03:00'))
  expect([next.name, next.at.toISOString()]).toEqual(['Fajr', '2026-12-16T02:29:00.000Z'])
})
test('handles places whose clocks change', () => {
  expect(atTime('2026-07-01', '05:00', 'Europe/London').toISOString()).toBe('2026-07-01T04:00:00.000Z')
  expect(atTime('2026-12-01', '05:00', 'Europe/London').toISOString()).toBe('2026-12-01T05:00:00.000Z')
})
test('Islamic date is Umm al-Qura', () => {
  expect(hijriDate(new Date(2026, 11, 15, 12))).toEqual({ day: 6, month: 'Rajab', monthNumber: 7, year: 1448 })
})
