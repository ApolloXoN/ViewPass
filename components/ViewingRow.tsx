import Link from 'next/link'
import { formatDay, formatMinutes, formatTime } from '@/lib/format'
import { RATING_LABEL, statusLabel } from '@/lib/labels'
import type { Viewing } from '@/lib/types'

// One viewing in the agent's list: time, place, client, and where things stand.
export function ViewingRow({ viewing, showDay = false }: { viewing: Viewing; showDay?: boolean }) {
  const p = viewing.property
  const place = [p.title, p.unit].filter(Boolean).join(', ')
  const who = `${viewing.client_name}, ${viewing.client_type}`
  return (
    <li className="border-b-2 border-sand-line">
      <Link
        href={`/viewings/${viewing.id}`}
        prefetch={false}
        className="grid grid-cols-[88px_1fr] gap-x-3 px-1 py-3.5 hover:bg-navy/[0.04]"
      >
        <div>
          {showDay && <p className="text-[13px] font-bold text-slate">{formatDay(viewing.starts_at)}</p>}
          <p className="text-[19px] leading-tight font-extrabold tabular-nums">{formatTime(viewing.starts_at)}</p>
          <p className="text-[13px] font-semibold text-slate">{formatMinutes(viewing.duration_min, 'en', 'short')}</p>
        </div>
        <div className="min-w-0">
          <p className="truncate text-[17px] leading-snug font-bold">{place}</p>
          <p className="truncate text-[15px] font-semibold text-slate">{who}</p>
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
      </Link>
    </li>
  )
}
