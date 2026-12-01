'use client'

import { useState, useTransition } from 'react'
import { sendFeedback } from '@/app/v/[token]/actions'
import type { Lang } from '@/lib/config'
import { passWords } from '@/lib/i18n'
import type { Rating } from '@/lib/types'

// Shown once the viewing has started: one tap to say how it went.

const CHOICES: Rating[] = ['interested', 'maybe', 'not_interested']

export function Feedback({
  token,
  lang,
  agentFirstName,
  given,
  demo,
}: {
  token: string
  lang: Lang
  agentFirstName: string
  given: Rating | null
  demo?: boolean
}) {
  const words = passWords(lang)
  const [rating, setRating] = useState<Rating | null>(given)
  const [comment, setComment] = useState('')
  const [sent, setSent] = useState(given !== null)
  const [failed, setFailed] = useState(false)
  const [pending, startTransition] = useTransition()
  const label: Record<Rating, string> = {
    interested: words.interested,
    maybe: words.maybe,
    not_interested: words.notForMe,
  }

  if (sent) {
    return (
      <p className="notice" data-kind="good" role="status">
        {words.feedbackThanks(agentFirstName)}
      </p>
    )
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (!rating) return
        setFailed(false)
        startTransition(async () => {
          const result = demo ? { ok: true } : await sendFeedback(token, rating, comment)
          if (result.ok) setSent(true)
          else setFailed(true)
        })
      }}
    >
      <h2 className="px-1 text-[21px] leading-tight font-extrabold tracking-[-0.01em]">{words.feedbackTitle}</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {CHOICES.map((choice) => (
          <button
            key={choice}
            type="button"
            className="pick"
            aria-pressed={rating === choice}
            onClick={() => setRating(choice)}
          >
            {label[choice]}
          </button>
        ))}
      </div>
      {rating && (
        <>
          <textarea
            className="field mt-3"
            rows={2}
            maxLength={500}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder={words.commentOptional}
            aria-label={words.commentOptional}
          />
          <button type="submit" className="btn btn-sign mt-3" disabled={pending}>
            {words.sendFeedback}
          </button>
        </>
      )}
      {failed && (
        <p className="notice mt-3" role="alert">
          {words.somethingWrong}
        </p>
      )}
    </form>
  )
}
