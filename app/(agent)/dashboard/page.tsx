import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { AutoRefresh } from '@/components/AutoRefresh'
import { PageHead } from '@/components/PageHead'
import { ViewingRow } from '@/components/ViewingRow'
import { Plus } from '@/components/icons'
import { addDays, dayKey, firstName, formatDay, formatDayLong } from '@/lib/format'
import { isOpen } from '@/lib/labels'
import { agentRpc } from '@/lib/session'
import type { Agent, Viewing } from '@/lib/types'

export const metadata: Metadata = { title: 'Viewings' }

export default function Page() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Dashboard />
    </Suspense>
  )
}

async function Dashboard() {
  const data = await agentRpc<{ agent: Agent; upcoming: Viewing[]; past: Viewing[] }>('vp_dashboard')
  const now = new Date()
  const today = dayKey(now)
  const tomorrow = addDays(now, 1)

  const days = new Map<string, Viewing[]>()
  for (const viewing of data.upcoming) {
    const key = dayKey(viewing.starts_at)
    days.set(key, [...(days.get(key) ?? []), viewing])
  }
  // The header counts what is still ahead: open viewings, how many of those
  // are confirmed, and how many clients are waiting for a new time.
  const ahead = data.upcoming.filter((v) => isOpen(v.status))
  const confirmed = ahead.filter((v) => v.status === 'confirmed').length
  const waiting = ahead.filter((v) => v.status === 'reschedule_requested').length

  const empty = data.upcoming.length === 0 && data.past.length === 0

  return (
    <>
      <AutoRefresh />
      <PageHead>
        <h1 className="mt-2 text-[32px] leading-tight font-extrabold tracking-[-0.02em]">
          {empty ? `Welcome, ${firstName(data.agent.full_name)}` : 'Viewings'}
        </h1>
        {empty ? (
          <p className="mt-2 max-w-[46ch] text-[17px] text-white/75">
            Add a viewing and you get one link to send on WhatsApp. It carries the time, the pin, parking and the
            meeting point, and your client confirms with one tap.
          </p>
        ) : (
          <dl className="mt-4 grid grid-cols-3 divide-x divide-white/15">
            <Count value={ahead.length} label="Upcoming" />
            <Count value={confirmed} label="Confirmed" />
            <Count value={waiting} label="To reschedule" alert={waiting > 0} />
          </dl>
        )}
      </PageHead>

      {empty && (
        <Link href="/viewings/new" className="btn btn-sign mt-6">
          <Plus size={18} />
          Add your first viewing
        </Link>
      )}

      {[...days.entries()].map(([key, viewings]) => {
        const near = key === today ? 'Today' : key === tomorrow ? 'Tomorrow' : null
        return (
          <section key={key} className="mt-7">
            <h2 className="flex items-baseline justify-between gap-3 px-1 pb-2.5">
              <span className="text-[19px] font-extrabold">{near ?? formatDayLong(viewings[0].starts_at)}</span>
              {near && <span className="text-[14px] font-semibold text-slate">{formatDay(viewings[0].starts_at)}</span>}
            </h2>
            <ul className="panel">
              {viewings.map((viewing) => (
                <ViewingRow key={viewing.id} viewing={viewing} />
              ))}
            </ul>
          </section>
        )
      })}

      {!empty && data.upcoming.length === 0 && (
        <p className="mt-8 text-[17px] text-slate">
          No viewings coming up.{' '}
          <Link className="link" href="/viewings/new">
            Add one
          </Link>
        </p>
      )}

      {data.past.length > 0 && (
        <details className="mt-9">
          <summary className="link cursor-pointer px-1 text-[17px]">Earlier viewings ({data.past.length})</summary>
          <ul className="panel mt-3">
            {data.past.map((viewing) => (
              <ViewingRow key={viewing.id} viewing={viewing} showDay />
            ))}
          </ul>
        </details>
      )}
    </>
  )
}

// One figure on the board header.
function Count({ value, label, alert = false }: { value: number; label: string; alert?: boolean }) {
  return (
    <div className="flex flex-col-reverse px-4 first:ps-0">
      <dt className="text-[13px] leading-snug font-semibold text-white/70">{label}</dt>
      <dd className={`text-[34px] leading-none font-extrabold tabular-nums ${alert ? 'text-caution' : ''}`}>{value}</dd>
    </div>
  )
}

function ListSkeleton() {
  return (
    <div aria-hidden="true">
      <PageHead>
        <div className="skeleton mt-2 h-10 w-44" />
        <div className="skeleton mt-4 h-[52px] w-full max-w-[420px]" />
      </PageHead>
      <div className="skeleton mt-8 h-6 w-28" />
      <div className="skeleton mt-3 h-[268px] !rounded-[16px]" />
    </div>
  )
}
