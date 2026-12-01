'use client'

import { useEffect, useOptimistic, useState, useTransition } from 'react'
import { respond } from '@/app/v/[token]/actions'
import { ArrowSign, Chat, Check, Clock } from '@/components/icons'
import type { Lang } from '@/lib/config'
import { formatMinutes, relativeTime } from '@/lib/format'
import { passWords } from '@/lib/i18n'
import { clientMessage, whatsappUrl, type ClientAction } from '@/lib/links'
import type { Status } from '@/lib/types'

// The top of the pass: the sign with the time and place, the countdown, and
// everything the client can do. The sign changes colour the moment they act.

type Live = {
  status: Status
  lateMinutes: number | null
  arrived: boolean
  cancelledBy: 'client' | 'agent' | null
}

type Step = { action: Exclude<ClientAction, 'general'>; minutes?: number | null }

function apply(live: Live, step: Step): Live {
  switch (step.action) {
    case 'confirm':
      return { ...live, status: 'confirmed' }
    case 'reschedule':
      return { ...live, status: 'reschedule_requested' }
    case 'late':
      return { ...live, status: 'confirmed', lateMinutes: step.minutes ?? live.lateMinutes }
    case 'arrived':
      return { ...live, status: 'confirmed', arrived: true }
    case 'cancel':
      return { ...live, status: 'cancelled', cancelledBy: 'client' }
  }
}

const LATE_CHOICES = [5, 10, 15, 20, 30]
const MINUTE = 60_000

export type PassTopProps = {
  token: string
  lang: Lang
  live: Live
  startsAt: string
  durationMin: number
  nowIso: string
  dayLabel: string
  timeLabel: string
  durationLabel: string
  title: string
  placeLines: string[]
  meetingPoint: string
  agentFirstName: string
  agentPhone: string
  /** On the home page the pass is a sample: taps change the screen but save nothing. */
  demo?: boolean
}

export function PassTop(props: PassTopProps) {
  const { token, lang, demo, agentFirstName: agent } = props
  const words = passWords(lang)

  const [sample, setSample] = useState(props.live)
  const [live, applyNow] = useOptimistic(demo ? sample : props.live, apply)
  const [pending, startTransition] = useTransition()
  const [mode, setMode] = useState<'idle' | 'reschedule' | 'cancel' | 'late'>('idle')
  const [detail, setDetail] = useState('')
  const [done, setDone] = useState<(Step & { detail: string }) | null>(null)
  const [failed, setFailed] = useState(false)

  const [now, setNow] = useState(() => new Date(props.nowIso))
  useEffect(() => {
    const tick = () => setNow(new Date())
    tick()
    const timer = setInterval(tick, 20_000)
    return () => clearInterval(timer)
  }, [])

  const start = new Date(props.startsAt)
  const end = new Date(start.getTime() + props.durationMin * MINUTE)
  const ended = now > end
  const open = live.status === 'scheduled' || live.status === 'confirmed' || live.status === 'reschedule_requested'
  const canConfirm = !ended && (live.status === 'scheduled' || live.status === 'reschedule_requested')
  const canLate =
    !ended && !live.arrived && live.status !== 'reschedule_requested' && now.getTime() > start.getTime() - 180 * MINUTE
  const canArrive =
    !ended && !live.arrived && live.status !== 'reschedule_requested' && now.getTime() > start.getTime() - 45 * MINUTE

  function run(step: Step, text = '') {
    setFailed(false)
    startTransition(async () => {
      applyNow(step)
      if (demo) {
        setSample((current) => apply(current, step))
      } else {
        const result = await respond(token, step.action, text, step.minutes ?? null)
        if (!result.ok) {
          setFailed(true)
          return
        }
      }
      setDone({ ...step, detail: text })
      setMode('idle')
      setDetail('')
    })
  }

  const messageInfo = { propertyTitle: props.title, startsAt: props.startsAt, meetingPoint: props.meetingPoint }
  // In the sample on the home page there is no real agent to message.
  const tell = (action: ClientAction, extra: { detail?: string; minutes?: number } = {}) =>
    demo ? '#' : whatsappUrl(props.agentPhone, clientMessage(action, lang, { ...messageInfo, ...extra }))

  let statusLine: string | null = null
  if (live.status === 'confirmed') statusLine = words.confirmed
  else if (live.status === 'reschedule_requested') statusLine = words.rescheduleRequested
  else if (live.status === 'cancelled')
    statusLine = live.cancelledBy === 'agent' ? words.cancelledByAgent(agent) : words.cancelledByYou
  else if (live.status === 'completed') statusLine = words.completed
  else if (live.status === 'no_show') statusLine = words.missed

  let countdown: string | null = null
  if (open) {
    if (ended) countdown = words.ended
    else if (now < start) countdown = `${words.starts} ${relativeTime(start, now, lang)}`
    else countdown = `${words.started} ${relativeTime(start, now, lang)}`
  }

  return (
    <div>
      <section
        className="sign"
        data-state={live.status}
        data-fresh={done?.action === 'confirm' ? 'true' : undefined}
        aria-live="polite"
      >
        <div className="sign-top">
          {statusLine && (
            <p className="relative z-[1] mb-3.5 flex items-center gap-2.5 text-[17px] leading-tight font-bold">
              {live.status === 'confirmed' && (
                <span className="stamp tick-in">
                  <Check size={16} strokeWidth={3.6} />
                </span>
              )}
              {statusLine}
            </p>
          )}
          <p className="relative z-[1] text-[21px] leading-tight font-bold">{props.dayLabel}</p>
          <p className="sign-time mt-2">{props.timeLabel}</p>
          <p className="relative z-[1] mt-3 text-[15px] font-semibold opacity-90">{props.durationLabel}</p>
        </div>
        <div className="sign-stub">
          <div className="flex items-start gap-3.5">
            <span className="sign-mark">
              <ArrowSign size={26} className="rtl:-scale-x-100" />
            </span>
            <div className="min-w-0">
              <h1 className="text-[24px] leading-[1.14] font-extrabold text-balance break-words">
                <bdi>{props.title}</bdi>
              </h1>
              {props.placeLines.map((line) => (
                <p key={line} className="mt-1 text-[16px] leading-snug font-medium break-words text-slate first-of-type:font-semibold first-of-type:text-navy">
                  {/* Agents type these in any language; keep each line in its own reading direction. */}
                  <bdi>{line}</bdi>
                </p>
              ))}
            </div>
          </div>
        </div>
      </section>

      {(countdown || live.lateMinutes) && (
        <p className="mt-5 flex items-start gap-2 px-1 text-[17px] font-bold" suppressHydrationWarning>
          {countdown && <Clock size={20} className="mt-[1px] shrink-0 text-slate" />}
          <span suppressHydrationWarning>
            {countdown}
            {live.lateMinutes && live.status === 'confirmed' && !live.arrived ? (
              <span className="block font-medium text-slate">
                {words.lateSaved(formatMinutes(live.lateMinutes, lang, 'short'))}
              </span>
            ) : null}
          </span>
        </p>
      )}

      {failed && (
        <p className="notice mt-4" role="alert">
          {words.somethingWrong}
        </p>
      )}

      {done && done.action !== 'confirm' && (
        <div className="notice mt-4" data-kind="good" role="status">
          <p>
            {done.action === 'reschedule' && words.requestSaved}
            {done.action === 'late' && words.lateSaved(formatMinutes(done.minutes ?? 0, lang, 'short'))}
            {done.action === 'arrived' && words.arrivedSaved}
            {done.action === 'cancel' && words.cancelledByYou}{' '}
            <span className="font-medium">{words.sendNow(agent)}</span>
          </p>
          <a
            className="btn btn-go mt-3 w-full"
            href={tell(done.action, { detail: done.detail, minutes: done.minutes ?? undefined })}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Chat />
            {words.tellAgent(agent)}
          </a>
        </div>
      )}

      {done?.action === 'confirm' && (
        <p className="mt-3 px-1 text-[17px]">
          {words.seeYouThere}{' '}
          <a className="link" href={tell('confirm')} target="_blank" rel="noopener noreferrer">
            {words.tellAgent(agent)}
          </a>
        </p>
      )}

      {open && !ended && mode === 'idle' && (
        <div className="mt-4 grid gap-3">
          {canConfirm && live.status === 'scheduled' && !done && (
            <p className="px-1 text-[15px] font-medium text-slate">{words.pleaseConfirm(agent)}</p>
          )}
          {canConfirm && (
            <button type="button" className="btn btn-go w-full" disabled={pending} onClick={() => run({ action: 'confirm' })}>
              <Check />
              {words.confirm}
            </button>
          )}
          {canArrive && (
            <button type="button" className="btn btn-sign w-full" disabled={pending} onClick={() => run({ action: 'arrived' })}>
              {words.arrived}
            </button>
          )}
          <div className="grid grid-cols-2 gap-3">
            {canLate && (
              <button type="button" className="btn btn-line btn-small" disabled={pending} onClick={() => setMode('late')}>
                {words.runningLate}
              </button>
            )}
            <button
              type="button"
              className={`btn btn-line btn-small ${canLate ? '' : 'col-span-1'}`}
              disabled={pending}
              onClick={() => setMode('reschedule')}
            >
              {words.askAnotherTime}
            </button>
            <button
              type="button"
              className={`btn btn-line btn-small ${canLate ? 'col-span-2' : ''}`}
              disabled={pending}
              onClick={() => setMode('cancel')}
            >
              {words.cantMakeIt}
            </button>
          </div>
        </div>
      )}

      {open && !ended && mode === 'late' && (
        <div className="mt-4">
          <p className="field-label">{words.howLate}</p>
          <div className="flex flex-wrap gap-2">
            {LATE_CHOICES.map((minutes) => (
              <button
                key={minutes}
                type="button"
                className="pick"
                disabled={pending}
                onClick={() => run({ action: 'late', minutes })}
              >
                {formatMinutes(minutes, lang, 'short')}
              </button>
            ))}
          </div>
          <button type="button" className="link mt-4 text-[15px]" onClick={() => setMode('idle')}>
            {words.back}
          </button>
        </div>
      )}

      {open && !ended && (mode === 'reschedule' || mode === 'cancel') && (
        <form
          className="mt-4"
          onSubmit={(event) => {
            event.preventDefault()
            run({ action: mode }, detail)
          }}
        >
          <label className="field-label" htmlFor="pass-detail">
            {mode === 'reschedule' ? words.whenSuitsYou : words.reasonOptional}
          </label>
          <textarea
            id="pass-detail"
            className="field"
            rows={2}
            maxLength={300}
            value={detail}
            onChange={(event) => setDetail(event.target.value)}
            placeholder={mode === 'reschedule' ? words.whenSuitsYouExample : undefined}
            required={mode === 'reschedule'}
          />
          <div className="mt-3 flex items-center gap-4">
            <button type="submit" className={`btn ${mode === 'cancel' ? 'btn-stop' : 'btn-sign'}`} disabled={pending}>
              {mode === 'reschedule' ? words.sendRequest : words.cancelViewing}
            </button>
            <button type="button" className="link text-[15px]" onClick={() => setMode('idle')}>
              {words.back}
            </button>
          </div>
        </form>
      )}

      {live.status === 'cancelled' && !done && (
        <p className="mt-4 px-1 text-[17px]">
          {words.changedYourMind(agent)}{' '}
          <a className="link" href={tell('general')} target="_blank" rel="noopener noreferrer">
            {words.whatsapp}
          </a>
        </p>
      )}
    </div>
  )
}
