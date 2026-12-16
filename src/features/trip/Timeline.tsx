import clsx from 'clsx'
import { Building2, Bus, CalendarDays, MapPinned, Pencil, Plane } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { useSettings } from '../../store/settings'
import { formatTime } from '../prayer/prayerTimes'
import type { Kind, TripItem } from './tripApi'
import { byTime, dayLabel, isOver, momentLabel } from './tripTime'

export const KIND_ICONS: Record<Kind, ReactNode> = { flight: <Plane />, hotel: <Building2 />, transfer: <Bus />, ziyarat: <MapPinned />, other: <CalendarDays /> }

/** The trip day by day. With `onEdit`, each entry opens for editing. */
export function Timeline({ items, problems, onEdit }: { items: TripItem[]; problems?: Set<string | null>; onEdit?: (i: TripItem) => void }) {
  const use24h = useSettings((s) => s.use24h)
  const sorted = byTime(items)
  return (
    <ol className="space-y-2">
      {sorted.map((i, n) => {
        const Tag = onEdit ? 'button' : 'div'
        const route = i.from && i.to ? `${i.from} → ${i.to}` : ''
        return (
          <Fragment key={i.id}>
            {sorted[n - 1]?.start.date !== i.start.date && <li className="pt-3 text-sm font-bold text-primary first:pt-0">{dayLabel(i.start.date)}</li>}
            <li>
              <Tag onClick={onEdit && (() => onEdit(i))} aria-label={onEdit && `Edit ${i.title}`}
                className={clsx('flex w-full items-start gap-3 rounded-2xl border bg-surface p-3 text-left', problems?.has(i.id) ? 'border-danger' : 'border-line', onEdit && 'transition hover:border-primary/60', !onEdit && isOver(i) && 'opacity-55')}>
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary [&>svg]:size-5">{KIND_ICONS[i.kind]}</span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block text-base font-semibold break-words text-ink">{i.title}</span>
                  {route && <span className="block break-words text-ink">{route}</span>}
                  <span className="block text-muted">
                    {i.kind === 'hotel' ? (i.start.time ? `Check-in ${formatTime(i.start.time, use24h)}` : 'Check-in') : i.start.time ? formatTime(i.start.time, use24h) : 'Time not set'}
                    {i.end && (i.kind === 'hotel' ? ` · Check-out ${momentLabel(i.end, use24h)}` : i.kind === 'flight' ? ` · Lands ${i.end.date === i.start.date && i.end.time ? formatTime(i.end.time, use24h) : momentLabel(i.end, use24h)}` : '')}
                    {i.terminal && ` · Terminal ${i.terminal.replace(/^(terminal\s*|T(?=\d))/i, '')}`}
                  </span>
                  {i.place && <span className="block break-words text-muted">{i.place}</span>}
                  {i.notes && <span className="block break-words text-muted">{i.notes}</span>}
                </span>
                {onEdit && <Pencil className="mt-1 size-4 shrink-0 text-muted" />}
              </Tag>
            </li>
          </Fragment>
        )
      })}
    </ol>
  )
}
