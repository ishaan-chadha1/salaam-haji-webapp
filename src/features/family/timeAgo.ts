/** Phones on app 6.1.5 and older saved local time as if it were UTC, so from
 *  India a position looks 5.5 hours in the future. Its real age is unknown. */
export const timeUnclear = (iso: string, now = Date.now()) => new Date(iso).getTime() - now > 2 * 60_000

export function timeAgo(iso: string | null, now = Date.now()): string {
  if (!iso) return 'never'
  if (timeUnclear(iso, now)) return 'at an unknown time'
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  return `${Math.floor(s / 86400)} d ago`
}

/** Seen in the last 10 minutes: only then may a position be called live. */
export const isLive = (iso: string, now = Date.now()) => !timeUnclear(iso, now) && now - new Date(iso).getTime() < 10 * 60_000

/** Newest position per member. One with a believable time beats one from the future. */
export function latestPerMember<T extends { user_id: string; timestamp: string }>(rows: T[], now = Date.now()): T[] {
  const best = new Map<string, T>()
  for (const r of [...rows].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))) {
    const had = best.get(r.user_id)
    if (!had || (timeUnclear(had.timestamp, now) && !timeUnclear(r.timestamp, now) && isLive(r.timestamp, now))) best.set(r.user_id, r)
  }
  return [...best.values()]
}
