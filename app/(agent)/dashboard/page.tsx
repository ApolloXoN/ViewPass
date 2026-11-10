import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { AutoRefresh } from '@/components/AutoRefresh'
import { ViewingRow } from '@/components/ViewingRow'
import { Plus } from '@/components/icons'
import { addDays, dayKey, firstName, formatDayLong } from '@/lib/format'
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
  const todays = (days.get(today) ?? []).filter((v) => v.status !== 'cancelled')
  const confirmed = todays.filter((v) => v.status === 'confirmed' || v.status === 'completed').length
  const waiting = data.upcoming.filter((v) => v.status === 'reschedule_requested').length

  const summary =
    todays.length === 0
      ? 'Nothing booked today.'
      : `${todays.length} ${todays.length === 1 ? 'viewing' : 'viewings'} today, ${confirmed} confirmed.`

  const empty = data.upcoming.length === 0 && data.past.length === 0

  return (
    <>
      <AutoRefresh />
      <h1 className="mt-4 text-[34px] leading-tight font-extrabold tracking-tight">
        {empty ? `Welcome, ${firstName(data.agent.full_name)}` : 'Viewings'}
      </h1>
      {!empty && (
        <p className="mt-1 text-[17px] font-semibold text-slate">
          {summary}
          {waiting > 0 && ` ${waiting} ${waiting === 1 ? 'client wants' : 'clients want'} another time.`}
        </p>
      )}

      {empty && (
        <div className="mt-4">
          <p className="max-w-[46ch] text-[17px] font-semibold text-slate">
            Add a viewing and you get one link to send on WhatsApp. It carries the time, the pin, parking and the
            meeting point, and your client confirms with one tap.
          </p>
          <Link href="/viewings/new" className="btn btn-sign mt-5">
            <Plus size={18} />
            Add your first viewing
          </Link>
        </div>
      )}

      {[...days.entries()].map(([key, viewings]) => (
        <section key={key} className="mt-8">
          <h2 className="border-b-2 border-navy px-1 pb-2 text-[19px] font-extrabold">
            {key === today ? 'Today' : key === tomorrow ? 'Tomorrow' : formatDayLong(viewings[0].starts_at)}
          </h2>
          <ul>
            {viewings.map((viewing) => (
              <ViewingRow key={viewing.id} viewing={viewing} />
            ))}
          </ul>
        </section>
      ))}

      {!empty && data.upcoming.length === 0 && (
        <p className="mt-8 text-[17px] font-semibold text-slate">
          No viewings coming up.{' '}
          <Link className="link" href="/viewings/new">
            Add one
          </Link>
        </p>
      )}

      {data.past.length > 0 && (
        <details className="mt-10">
          <summary className="link cursor-pointer text-[17px]">Earlier viewings ({data.past.length})</summary>
          <ul className="mt-3 border-t-2 border-sand-line">
            {data.past.map((viewing) => (
              <ViewingRow key={viewing.id} viewing={viewing} showDay />
            ))}
          </ul>
        </details>
      )}
    </>
  )
}

function ListSkeleton() {
  return (
    <div className="mt-4" aria-hidden="true">
      <div className="skeleton h-10 w-44" />
      <div className="skeleton mt-3 h-5 w-64" />
      <div className="skeleton mt-9 h-7 w-28" />
      <div className="skeleton mt-4 h-[76px]" />
      <div className="skeleton mt-3 h-[76px]" />
      <div className="skeleton mt-3 h-[76px]" />
    </div>
  )
}
