import Link from 'next/link'
import { Chevron } from '@/components/icons'
import { formatDay, formatMinutes, formatTime } from '@/lib/format'
import { RATING_LABEL, statusLabel } from '@/lib/labels'
import type { Viewing } from '@/lib/types'

// One viewing on the agent's board: time, place, client, and where things
// stand. The coloured edge repeats the state, so a day can be read at a glance.
export function ViewingRow({ viewing, showDay = false }: { viewing: Viewing; showDay?: boolean }) {
  const p = viewing.property
  const place = [p.title, p.unit].filter(Boolean).join(', ')
  const who = `${viewing.client_name}, ${viewing.client_type}`
  return (
    <li>
      <Link
        href={`/viewings/${viewing.id}`}
        prefetch={false}
        className="relative grid grid-cols-[80px_1fr_16px] items-center gap-x-2.5 py-3.5 ps-4 pe-2.5 hover:bg-canvas"
      >
        <span className="rail" data-state={viewing.status} />
        <div className="self-start">
          {showDay && <p className="text-[13px] font-bold text-slate">{formatDay(viewing.starts_at)}</p>}
          <p className="text-[19px] leading-tight font-extrabold tabular-nums">{formatTime(viewing.starts_at)}</p>
          <p className="text-[13px] font-medium text-slate">{formatMinutes(viewing.duration_min, 'en', 'short')}</p>
        </div>
        <div className="min-w-0">
          <p className="line-clamp-2 text-[17px] leading-snug font-bold break-words">{place}</p>
          <p className="truncate text-[15px] text-slate">{who}</p>
          <p className="mt-1.5 flex flex-wrap gap-1.5">
            <span className="chip" data-state={viewing.status}>
              {statusLabel(viewing)}
            </span>
            {viewing.status === 'confirmed' && viewing.arrived_at && (
              <span className="chip" data-state="confirmed">
                Arrived
              </span>
            )}
            {viewing.status === 'confirmed' && !viewing.arrived_at && viewing.late_minutes && (
              <span className="chip" data-state="late">
                {viewing.late_minutes} min late
              </span>
            )}
            {viewing.feedback_rating && (
              <span className="chip" data-state="quiet">
                {RATING_LABEL[viewing.feedback_rating]}
              </span>
            )}
            {viewing.status === 'scheduled' && (
              <span className="chip" data-state="quiet">
                {viewing.first_opened_at ? 'Opened' : 'Not opened yet'}
              </span>
            )}
          </p>
          {viewing.status === 'reschedule_requested' && viewing.reschedule_note && (
            <p className="mt-1.5 text-[15px] font-semibold break-words">&ldquo;{viewing.reschedule_note}&rdquo;</p>
          )}
        </div>
        <Chevron size={16} className="text-line-strong" />
      </Link>
    </li>
  )
}
