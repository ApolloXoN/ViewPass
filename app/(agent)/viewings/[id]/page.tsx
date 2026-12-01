import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { deleteViewing, setStatus } from '@/app/actions/viewings'
import { AutoRefresh } from '@/components/AutoRefresh'
import { PageHead } from '@/components/PageHead'
import { ShareBlock } from '@/components/ShareBlock'
import { Back, Bell, Chat, Check, Chevron, Pencil, Plus } from '@/components/icons'
import { firstName, formatDay, formatDayLong, formatMinutes, formatTime } from '@/lib/format'
import { eventText, isOpen, RATING_LABEL, statusLabel } from '@/lib/labels'
import { cancelMessage, inviteMessage, newTimeMessage, reminderMessage, whatsappUrl } from '@/lib/links'
import { appOrigin } from '@/lib/origin'
import { prettyPhone } from '@/lib/phone'
import { agentRpc } from '@/lib/session'
import type { ViewingDetail } from '@/lib/types'

export const metadata: Metadata = { title: 'Viewing' }

const HEADING = 'mb-3 px-1 text-[21px] leading-tight font-extrabold tracking-[-0.01em]'
const NEXT_ROW = 'flex items-center gap-3 px-4 py-3.5 text-[16px] font-bold hover:bg-canvas'

export default function Page(props: PageProps<'/viewings/[id]'>) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <ViewingPage params={props.params} searchParams={props.searchParams} />
    </Suspense>
  )
}

async function ViewingPage({ params, searchParams }: Pick<PageProps<'/viewings/[id]'>, 'params' | 'searchParams'>) {
  const { id } = await params
  const { created, saved } = await searchParams
  const viewing = /^[0-9a-f-]{36}$/i.test(id) ? await agentRpc<ViewingDetail | null>('vp_viewing', { p_id: id }) : null

  if (!viewing) {
    return (
      <div className="pt-8">
        <h1 className="text-[26px] font-extrabold">That viewing no longer exists</h1>
        <Link className="link mt-3 inline-block" href="/dashboard">
          Back to viewings
        </Link>
      </div>
    )
  }

  const link = `${await appOrigin()}/v/${viewing.token}`
  const now = new Date()

  const p = viewing.property
  const agent = viewing.agent
  const client = firstName(viewing.client_name)
  const start = new Date(viewing.starts_at)
  const end = new Date(start.getTime() + viewing.duration_min * 60_000)
  const open = isOpen(viewing.status)
  const upcoming = open && now < end
  const started = now >= start
  const over = now > end
  const timeMoved = viewing.events.some((event) => event.type === 'time_changed')

  const messageInput = {
    lang: viewing.lang,
    clientName: viewing.client_name,
    agentName: agent?.full_name ?? '',
    brokerage: agent?.brokerage ?? '',
    propertyTitle: [p.title, p.unit].filter(Boolean).join(', '),
    startsAt: viewing.starts_at,
    link,
  }
  // After a time change the first thing to send is the new time, not the original invite.
  const firstMessage =
    timeMoved && viewing.status === 'scheduled' ? newTimeMessage(messageInput, now) : inviteMessage(messageInput, now)
  const reminder = reminderMessage(messageInput, now)
  const cancelledByMe = viewing.status === 'cancelled' && viewing.cancelled_by === 'agent'

  return (
    <>
      <AutoRefresh />
      <PageHead>
        <Link
          href="/dashboard"
          className="-ms-1 inline-flex items-center gap-1 rounded-md py-1 pe-2 text-[15px] font-bold text-white/75 hover:text-white"
        >
          <Back size={18} />
          Viewings
        </Link>
        <p className="mt-3 text-[17px] font-bold">
          {formatDayLong(viewing.starts_at)}, {formatTime(viewing.starts_at)}
          <span className="font-medium text-white/70"> for {formatMinutes(viewing.duration_min, 'en', 'short')}</span>
        </p>
        <h1 className="mt-1 text-[28px] leading-[1.12] font-extrabold tracking-[-0.02em] break-words">
          {[p.title, p.unit].filter(Boolean).join(', ')}
        </h1>
        <p className="mt-1.5 text-[16px] text-white/75">
          {viewing.client_name}, {viewing.client_type}
          {viewing.client_phone && `, ${prettyPhone(viewing.client_phone)}`}
        </p>
        <p className="mt-3.5 flex flex-wrap gap-1.5">
          <span className="chip" data-state={viewing.status}>
            {statusLabel(viewing)}
          </span>
          {viewing.arrived_at && viewing.status === 'confirmed' && (
            <span className="chip" data-state="confirmed">
              Arrived {formatTime(viewing.arrived_at)}
            </span>
          )}
          {viewing.late_minutes && viewing.status === 'confirmed' && !viewing.arrived_at && (
            <span className="chip" data-state="late">
              {viewing.late_minutes} min late
            </span>
          )}
          <span className="chip" data-state="quiet">
            {viewing.first_opened_at
              ? `Opened ${viewing.open_count} ${viewing.open_count === 1 ? 'time' : 'times'}`
              : 'Not opened yet'}
          </span>
        </p>
      </PageHead>

      {(created === '1' || saved === '1') && (
        <p className="notice mt-5" data-kind="good" role="status">
          {created === '1' ? `The link is ready. Send it to ${client}.` : 'Saved. The client link is up to date.'}
        </p>
      )}

      {viewing.status === 'reschedule_requested' && (
        <section className="mt-5 rounded-2xl border-[1.5px] border-caution bg-caution-soft px-4 py-4">
          <h2 className="text-[17px] font-extrabold">{client} asked for another time</h2>
          {viewing.reschedule_note && (
            <p className="mt-1 text-[17px] font-semibold break-words">&ldquo;{viewing.reschedule_note}&rdquo;</p>
          )}
          <div className="mt-3.5 flex flex-wrap gap-3">
            <Link href={`/viewings/${viewing.id}/edit`} className="btn btn-night btn-small">
              Change the time
            </Link>
            <form action={setStatus.bind(null, viewing.id, 'confirmed')}>
              <button type="submit" className="btn btn-line btn-small">
                Keep it, mark confirmed
              </button>
            </form>
          </div>
        </section>
      )}

      {cancelledByMe && !over && (
        <section className="mt-6">
          <p className="text-[17px]">
            The link now shows the viewing as cancelled. Let {client} know so they don&apos;t come.
          </p>
          <a
            className="btn btn-go mt-3 w-full"
            href={whatsappUrl(viewing.client_phone, cancelMessage(messageInput, now))}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Chat />
            {viewing.client_phone ? `Tell ${client} on WhatsApp` : 'Tell the client on WhatsApp'}
          </a>
        </section>
      )}

      {viewing.status === 'cancelled' && viewing.cancelled_by === 'client' && viewing.cancel_reason && (
        <p className="mt-5 text-[17px] font-semibold break-words">
          {client}&apos;s reason: &ldquo;{viewing.cancel_reason}&rdquo;
        </p>
      )}

      {viewing.feedback_rating && (
        <section className="mt-5 rounded-2xl border border-line bg-surface px-4 py-4">
          <h2 className="text-[17px] font-extrabold">
            {client}&apos;s feedback: {RATING_LABEL[viewing.feedback_rating]}
          </h2>
          {viewing.feedback_comment && (
            <p className="mt-1 text-[17px] font-semibold break-words">&ldquo;{viewing.feedback_comment}&rdquo;</p>
          )}
        </section>
      )}

      {viewing.status !== 'cancelled' && !over && (
        <section className="mt-8">
          <h2 className={HEADING}>Send the link</h2>
          <ShareBlock
            link={link}
            message={firstMessage}
            whatsappHref={whatsappUrl(viewing.client_phone, firstMessage)}
            clientFirstName={client}
            hasClientPhone={viewing.client_phone !== ''}
          />
        </section>
      )}

      <section className="mt-9">
        <h2 className={HEADING}>What next</h2>
        <div className="flex flex-wrap gap-2.5">
          {upcoming && (
            <a className="btn btn-line btn-small" href={whatsappUrl(viewing.client_phone, reminder)} target="_blank" rel="noopener noreferrer">
              <Bell size={18} />
              Send a reminder
            </a>
          )}
          {viewing.status !== 'cancelled' && (
            <Link href={`/viewings/${viewing.id}/edit`} className="btn btn-line btn-small">
              <Pencil size={17} />
              Edit
            </Link>
          )}
          {viewing.status === 'scheduled' && upcoming && (
            <form action={setStatus.bind(null, viewing.id, 'confirmed')}>
              <button type="submit" className="btn btn-line btn-small">
                <Check size={17} />
                Mark confirmed
              </button>
            </form>
          )}
          {open && started && (
            <>
              <form action={setStatus.bind(null, viewing.id, 'completed')}>
                <button type="submit" className="btn btn-line btn-small">
                  <Check size={17} />
                  Mark done
                </button>
              </form>
              <form action={setStatus.bind(null, viewing.id, 'no_show')}>
                <button type="submit" className="btn btn-line btn-small">
                  No-show
                </button>
              </form>
            </>
          )}
          {!open && (
            <form action={setStatus.bind(null, viewing.id, 'scheduled')}>
              <button type="submit" className="btn btn-line btn-small">
                Reopen
              </button>
            </form>
          )}
        </div>
        <div className="panel mt-4">
          <Link className={NEXT_ROW} href={`/viewings/new?from=${viewing.id}&keep=client`}>
            <Plus size={18} className="shrink-0 text-sign" />
            <span className="min-w-0 flex-1">Next home for {client}</span>
            <Chevron size={18} className="shrink-0 text-line-strong" />
          </Link>
          <Link className={NEXT_ROW} href={`/viewings/new?from=${viewing.id}&keep=property`}>
            <Plus size={18} className="shrink-0 text-sign" />
            <span className="min-w-0 flex-1">This home, another client</span>
            <Chevron size={18} className="shrink-0 text-line-strong" />
          </Link>
        </div>
      </section>

      <section className="mt-9">
        <h2 className={HEADING}>Activity</h2>
        <ol className="timeline px-1">
          {[...viewing.events].reverse().map((event, index) => {
            const line = eventText(event, client)
            return (
              <li key={index}>
                <p className="text-[16px] leading-snug font-semibold break-words">{line.text}</p>
                {line.detail && <p className="mt-0.5 text-[15px] break-words text-slate">&ldquo;{line.detail}&rdquo;</p>}
                <p className="mt-0.5 text-[13px] text-slate tabular-nums">
                  {formatDay(event.created_at)}, {formatTime(event.created_at)}
                </p>
              </li>
            )
          })}
        </ol>
      </section>

      <section className="mt-6 flex flex-wrap items-start gap-x-6 gap-y-3 border-t border-line pt-6">
        {open && (
          <form action={setStatus.bind(null, viewing.id, 'cancelled')}>
            <button type="submit" className="btn btn-stop btn-small">
              Cancel this viewing
            </button>
          </form>
        )}
        <details>
          <summary className="link cursor-pointer py-2.5 text-[15px] !text-stop">Delete</summary>
          <form action={deleteViewing.bind(null, viewing.id)} className="mt-2">
            <p className="max-w-[40ch] text-[15px] text-slate">
              Deleting removes the viewing and switches off the client&apos;s link. This can&apos;t be undone.
            </p>
            <button type="submit" className="btn btn-stop btn-small mt-2">
              Delete for good
            </button>
          </form>
        </details>
      </section>
    </>
  )
}

function DetailSkeleton() {
  return (
    <div aria-hidden="true">
      <PageHead>
        <div className="skeleton mt-1 h-5 w-24" />
        <div className="skeleton mt-4 h-5 w-52" />
        <div className="skeleton mt-2.5 h-9 w-80 max-w-full" />
        <div className="skeleton mt-3 h-5 w-64 max-w-full" />
        <div className="skeleton mt-4 h-6 w-40" />
      </PageHead>
      <div className="skeleton mt-9 h-7 w-36" />
      <div className="skeleton mt-3 h-[52px]" />
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="skeleton h-[44px]" />
        <div className="skeleton h-[44px]" />
      </div>
    </div>
  )
}
