import { describe, expect, it } from 'vitest'
import type { TripItem } from './tripApi'
import { byTime, dayLabel, isOver, momentAt, nextUp, until } from './tripTime'

const item = (id: string, date: string, time: string | null, end?: string): TripItem => ({
  id, kind: 'hotel', title: id, city: 'makkah', start: { date, time, tz: 'Asia/Riyadh' }, end: end ? { date: end, time: null, tz: 'Asia/Riyadh' } : null,
  from: '', to: '', place: '', terminal: '', notes: '',
})

describe('trip times', () => {
  it('uses the clock of the place', () => {
    expect(momentAt({ date: '2027-03-05', time: '06:25', tz: 'Asia/Riyadh' }).toISOString()).toBe('2027-03-05T03:25:00.000Z')
    expect(dayLabel('2027-03-05')).toBe('Fri 5 Mar')
  })
  it('finds what is next and what is over', () => {
    const items = [item('b', '2027-03-08', '07:30'), item('a', '2027-03-05', '16:00', '2027-03-10')]
    const now = new Date('2027-03-06T00:00:00Z')
    expect(nextUp(items, now)?.id).toBe('b')
    expect(isOver(items[1], now)).toBe(false)
    expect(isOver(items[0], new Date('2027-03-09T00:00:00Z'))).toBe(true)
  })
  it('puts a hotel without a time after the journey to it', () => {
    const train = { ...item('train', '2027-03-10', '14:00'), kind: 'transfer' as const }
    expect(byTime([item('hotel', '2027-03-10', null), train]).map((i) => i.id)).toEqual(['train', 'hotel'])
  })
  it('counts down in plain words', () => {
    const now = new Date('2027-03-01T00:00:00Z')
    expect(until(new Date('2027-03-01T01:00:00Z'), now)).toBe('in 1 hour')
    expect(until(new Date('2027-03-04T00:00:00Z'), now)).toBe('in 3 days')
  })
})
