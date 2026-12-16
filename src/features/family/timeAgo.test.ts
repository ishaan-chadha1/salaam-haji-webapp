import { expect, test } from 'vitest'
import { isLive, latestPerMember, timeAgo } from './timeAgo'

const now = Date.parse('2026-12-15T03:13:00Z')
test('a position saved hours ahead by an old app is never "just now" or live', () => {
  expect(timeAgo('2026-12-15T08:43:00Z', now)).toBe('at an unknown time')
  expect(isLive('2026-12-15T08:43:00Z', now)).toBe(false)
  expect(isLive('2026-12-15T03:10:00Z', now)).toBe(true)
  expect(timeAgo('2026-12-15T01:13:00Z', now)).toBe('2 h ago')
})
test('a live position beats an older one with a future time', () => {
  const rows = [{ user_id: 'a', timestamp: '2026-12-15T08:00:00Z' }, { user_id: 'a', timestamp: '2026-12-15T03:12:00Z' }, { user_id: 'b', timestamp: '2026-12-15T08:00:00Z' }]
  expect(latestPerMember(rows, now).map((r) => [r.user_id, r.timestamp])).toEqual([['a', '2026-12-15T03:12:00Z'], ['b', '2026-12-15T08:00:00Z']])
})
