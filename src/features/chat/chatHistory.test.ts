import { expect, test, vi } from 'vitest'

vi.mock('../../lib/supabase', () => ({ supabase: null }))
const { groupByDay } = await import('./chatHistory')

test('groups past chats by day, newest first', () => {
  const now = new Date(2026, 11, 16, 9, 0)
  const at = (d: number, h: number) => new Date(2026, 11, d, h).toISOString()
  const chat = (id: string, when: string) => ({ id, name: id, at: when })
  const groups = groupByDay([chat('old', at(1, 8)), chat('late last night', at(15, 23)), chat('this morning', at(16, 7)), chat('last week', at(11, 12)), chat('just now', at(16, 8))], now)
  expect(groups.map((g) => [g.label, g.chats.map((c) => c.id)])).toEqual([
    ['Today', ['just now', 'this morning']],
    ['Yesterday', ['late last night']],
    ['Previous 7 days', ['last week']],
    ['Older', ['old']],
  ])
})
