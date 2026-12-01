import Link from 'next/link'
import type { ComponentType } from 'react'
import { Calendar, Chat, IdCard, Key, Navigate, Note, Parking, Phone, Pin } from '@/components/icons'
import { APP_NAME, LANGS, type Lang } from '@/lib/config'
import { firstName, formatDayLong, formatMinutes, formatTime, initials } from '@/lib/format'
import { passWords } from '@/lib/i18n'
import { clientMessage, googleCalendarUrl, telUrl, whatsappUrl } from '@/lib/links'
import { googleMapsUrl, wazeUrl } from '@/lib/maps'
import { prettyPhone } from '@/lib/phone'
import type { PublicViewing } from '@/lib/types'
import { Feedback } from './Feedback'
import { PassTop } from './PassTop'
import { StaticMap } from './StaticMap'

// The page a buyer or tenant opens from WhatsApp. Order follows what they
// need, in the order they need it: when, where, what to do, who to call.

const SHORT_LANG: Record<Lang, string> = { en: 'EN', ar: 'عربي', ru: 'RU' }

const HEADING = 'mb-3 px-1 text-[21px] leading-tight font-extrabold tracking-[-0.01em]'

export function calendarEvent(viewing: PublicViewing, lang: Lang, link: string) {
  const words = passWords(lang)
  const p = viewing.property
  return {
    token: viewing.token,
    title: `${words.viewing}: ${p.title}`,
    location: [p.title, p.unit, p.area].filter(Boolean).join(', '),
    description: [
      p.meeting_point && `${words.meetAt}: ${p.meeting_point}`,
      p.parking && `${words.parking}: ${p.parking}`,
      `${words.yourAgent}: ${viewing.agent.name}, ${prettyPhone(viewing.agent.phone)}`,
      link,
    ]
      .filter(Boolean)
      .join('\n'),
    startsAt: viewing.starts_at,
    durationMin: viewing.duration_min,
  }
}

export function Pass({
  viewing,
  lang,
  now,
  link,
  demo = false,
}: {
  viewing: PublicViewing
  lang: Lang
  now: Date
  /** The full address of this pass, for the calendar entry. */
  link: string
  demo?: boolean
}) {
  const words = passWords(lang)
  const p = viewing.property
  const agent = viewing.agent
  const agentFirst = firstName(agent.name)
  const comma = lang === 'ar' ? '، ' : ', '
  const placeLines = [[p.unit, p.area].filter(Boolean).join(', '), p.details].filter(Boolean)
  const hasPin = p.lat != null && p.lng != null
  const started = now.getTime() >= new Date(viewing.starts_at).getTime() || viewing.arrived_at !== null
  const showFeedback =
    started && viewing.status !== 'cancelled' && viewing.status !== 'no_show' && viewing.status !== 'reschedule_requested'
  const event = calendarEvent(viewing, lang, link)
  const tour = [
    ...viewing.siblings,
    { token: viewing.token, title: p.title, unit: p.unit, starts_at: viewing.starts_at, status: viewing.status },
  ].sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const rows = [
    p.meeting_point && { label: words.meetAt, value: p.meeting_point, Icon: Pin },
    p.parking && { label: words.parking, value: p.parking, Icon: Parking },
    p.access_notes && { label: words.access, value: p.access_notes, Icon: Key },
    p.bring_id && { label: words.bring, value: words.bringId, Icon: IdCard },
  ].filter(Boolean) as { label: string; value: string; Icon: ComponentType<{ size?: number; className?: string }> }[]
  const agentLine = [agent.brokerage, agent.brn && `BRN ${agent.brn}`].filter(Boolean).join(', ')

  return (
    <div lang={lang} dir={words.dir} className="mx-auto w-full max-w-[460px] px-4 pt-4 pb-10">
      <header className="mb-4 flex items-center justify-between gap-3 px-1">
        <p className="text-[15px] leading-snug font-medium text-slate">{words.greeting(viewing.client_first_name)}</p>
        {!demo && (
          <nav className="flex shrink-0 rounded-[10px] border border-line bg-surface p-[3px]" aria-label="Language">
            {LANGS.map((code) => (
              <a
                key={code}
                href={`/v/${viewing.token}?lang=${code}`}
                lang={code}
                aria-current={code === lang ? 'true' : undefined}
                className={`rounded-[7px] px-2.5 py-1 text-[13px] leading-5 font-bold ${
                  code === lang ? 'bg-navy text-white' : 'text-slate hover:text-navy'
                }`}
                style={{ fontFamily: 'system-ui, sans-serif' }}
              >
                {SHORT_LANG[code]}
              </a>
            ))}
          </nav>
        )}
      </header>

      <PassTop
        token={viewing.token}
        lang={lang}
        demo={demo}
        live={{
          status: viewing.status,
          lateMinutes: viewing.late_minutes,
          arrived: viewing.arrived_at !== null,
          cancelledBy: viewing.cancelled_by,
        }}
        startsAt={viewing.starts_at}
        durationMin={viewing.duration_min}
        nowIso={now.toISOString()}
        dayLabel={formatDayLong(viewing.starts_at, lang)}
        timeLabel={formatTime(viewing.starts_at, lang)}
        durationLabel={`${formatMinutes(viewing.duration_min, lang)}${comma}${words.dubaiTime}`}
        title={p.title}
        placeLines={placeLines}
        meetingPoint={p.meeting_point}
        agentFirstName={agentFirst}
        agentPhone={agent.phone}
      />

      {showFeedback && (
        <section className="mt-9">
          <Feedback
            token={viewing.token}
            lang={lang}
            agentFirstName={agentFirst}
            given={viewing.feedback_rating}
            demo={demo}
          />
        </section>
      )}

      <section className="mt-10">
        <h2 className={HEADING}>{words.directions}</h2>
        {hasPin && (
          <StaticMap
            lat={p.lat as number}
            lng={p.lng as number}
            credit={words.mapCredit}
            href={googleMapsUrl(p)}
            label={words.googleMaps}
          />
        )}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <a className="btn btn-sign" href={googleMapsUrl(p)} target="_blank" rel="noopener noreferrer">
            <Navigate size={18} />
            {words.googleMaps}
          </a>
          <a className="btn btn-line" href={wazeUrl(p)} target="_blank" rel="noopener noreferrer">
            {words.waze}
          </a>
        </div>
        {rows.length > 0 && (
          <dl className="mt-5 border-t border-line">
            {rows.map((row) => (
              <div key={row.label} className="relative border-b border-line py-3.5 ps-11 pe-1">
                <dt className="text-[14px] leading-snug font-bold text-slate">
                  <row.Icon size={22} className="absolute start-1.5 top-[17px] text-sign" />
                  {row.label}
                </dt>
                <dd className="mt-0.5 text-[17px] leading-snug font-semibold break-words whitespace-pre-line">
                  <bdi>{row.value}</bdi>
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {viewing.note && (
        <section className="relative mt-6 rounded-2xl bg-sign-soft py-3.5 ps-12 pe-4">
          <Note size={22} className="absolute start-3.5 top-[17px] text-sign" />
          <h2 className="text-[14px] leading-snug font-bold text-sign-deep">{words.noteFromAgent(agentFirst)}</h2>
          <p className="mt-0.5 text-[17px] leading-snug font-semibold break-words whitespace-pre-line">
            <bdi>{viewing.note}</bdi>
          </p>
        </section>
      )}

      <section className="mt-10">
        <h2 className={HEADING}>{words.yourAgent}</h2>
        <div className="flex items-center gap-3.5 px-1">
          <span
            className="flex size-[54px] shrink-0 items-center justify-center rounded-full bg-navy text-[19px] font-extrabold text-white"
            aria-hidden="true"
          >
            {initials(agent.name)}
          </span>
          <div className="min-w-0">
            <p className="text-[19px] leading-tight font-extrabold break-words">
              <bdi>{agent.name}</bdi>
            </p>
            {agentLine && (
              <p className="mt-0.5 text-[15px] font-medium text-slate">
                <bdi>{agentLine}</bdi>
              </p>
            )}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <a
            className="btn btn-go"
            href={
              demo
                ? '#'
                : whatsappUrl(agent.phone, clientMessage('general', lang, { propertyTitle: p.title, startsAt: viewing.starts_at }))
            }
            target={demo ? undefined : '_blank'}
            rel="noopener noreferrer"
          >
            <Chat />
            {words.whatsapp}
          </a>
          <a className="btn btn-line" href={demo ? '#' : telUrl(agent.phone)}>
            <Phone />
            {words.call}
          </a>
        </div>
      </section>

      {tour.length > 1 && (
        <section className="mt-10">
          <h2 className={HEADING}>{words.tourTitle}</h2>
          <ol className="panel">
            {tour.map((stop) => {
              const current = stop.token === viewing.token
              const body = (
                <>
                  {current && <span className="rail" data-state={stop.status} />}
                  <span className="w-[84px] shrink-0 text-[17px] font-extrabold tabular-nums">
                    {formatTime(stop.starts_at, lang)}
                  </span>
                  <span className="min-w-0 flex-1 text-[17px] leading-snug font-semibold break-words">
                    <bdi>{[stop.title, stop.unit].filter(Boolean).join(', ')}</bdi>
                    {current && <span className="block text-[14px] font-bold text-slate">{words.thisOne}</span>}
                  </span>
                </>
              )
              return (
                <li key={stop.token}>
                  {current || demo ? (
                    <div className="relative flex items-baseline gap-3 px-4 py-3.5" aria-current={current ? 'true' : undefined}>
                      {body}
                    </div>
                  ) : (
                    <a className="relative flex items-baseline gap-3 px-4 py-3.5 hover:bg-canvas" href={`/v/${stop.token}?lang=${lang}`}>
                      {body}
                    </a>
                  )}
                </li>
              )
            })}
          </ol>
        </section>
      )}

      <section className="mt-8 grid gap-3 px-1">
        <details className="group">
          <summary className="link inline-flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
            <Calendar size={18} />
            {words.addToCalendar}
          </summary>
          <div className="mt-3 flex flex-wrap gap-2">
            <a className="pick" href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer">
              {words.googleCalendar}
            </a>
            <a className="pick" href={demo ? '#' : `/v/${viewing.token}/calendar?lang=${lang}`}>
              {words.appleOutlook}
            </a>
          </div>
        </details>
        {p.listing_url && (
          <p>
            <a className="link" href={p.listing_url} target="_blank" rel="noopener noreferrer">
              {words.seeListing}
            </a>
          </p>
        )}
      </section>

      <footer className="mt-10 border-t border-line px-1 pt-5 text-[13px] font-medium text-slate" dir="ltr">
        <span dir={words.dir}>{words.sentWith}</span>{' '}
        <Link className="font-extrabold text-navy" href="/" prefetch={false}>
          {APP_NAME}
        </Link>
      </footer>
    </div>
  )
}

export function PassInactive({ lang }: { lang: Lang }) {
  const words = passWords(lang)
  return (
    <div lang={lang} dir={words.dir} className="mx-auto w-full max-w-[460px] px-4 pt-10 pb-10">
      <section className="sign" data-state="cancelled">
        <div className="sign-top sign-solo">
          <h1 className="relative z-[1] text-[26px] leading-tight font-extrabold">{words.linkInactiveTitle}</h1>
          <p className="relative z-[1] mt-2 text-[17px] font-medium">{words.linkInactiveBody}</p>
        </div>
      </section>
    </div>
  )
}

export function PassSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[460px] px-4 pt-4 pb-10" aria-hidden="true">
      <div className="skeleton mb-4 h-5 w-2/3" />
      <div className="skeleton h-[318px] !rounded-[22px]" />
      <div className="skeleton mt-5 h-[52px]" />
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="skeleton h-[44px]" />
        <div className="skeleton h-[44px]" />
      </div>
      <div className="skeleton mt-10 h-[188px] !rounded-[16px]" />
    </div>
  )
}
