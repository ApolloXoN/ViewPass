'use server'

import { refresh } from 'next/cache'
import { rpc } from '@/lib/api'
import { getSession } from '@/lib/session'
import type { PublicViewing, Rating } from '@/lib/types'

// What a client can do from the link. The token in the link is the key.

type ClientAction = 'confirm' | 'reschedule' | 'late' | 'arrived' | 'cancel'

function validToken(token: string): boolean {
  return /^[A-Za-z0-9]{8,40}$/.test(token)
}

export async function respond(
  token: string,
  action: ClientAction,
  detail = '',
  minutes: number | null = null,
): Promise<{ ok: boolean }> {
  if (!validToken(token) || !['confirm', 'reschedule', 'late', 'arrived', 'cancel'].includes(action)) {
    return { ok: false }
  }
  try {
    const viewing = await rpc<PublicViewing | null>('vp_viewing_action', {
      p_token: token,
      p_action: action,
      p_detail: String(detail ?? '').slice(0, 500),
      p_minutes: Number.isInteger(minutes) ? minutes : null,
    })
    refresh()
    return { ok: viewing !== null }
  } catch (error) {
    console.error('client action failed', error)
    return { ok: false }
  }
}

export async function sendFeedback(token: string, rating: Rating, comment: string): Promise<{ ok: boolean }> {
  if (!validToken(token) || !['interested', 'maybe', 'not_interested'].includes(rating)) {
    return { ok: false }
  }
  try {
    const viewing = await rpc<PublicViewing | null>('vp_viewing_action', {
      p_token: token,
      p_action: 'feedback',
      p_detail: String(comment ?? '').slice(0, 500),
      p_rating: rating,
    })
    refresh()
    return { ok: viewing?.feedback_rating === rating }
  } catch (error) {
    console.error('feedback failed', error)
    return { ok: false }
  }
}

/** Counts a real person opening the link. Agents previewing their own pass are not counted. */
export async function recordOpen(token: string): Promise<void> {
  if (!validToken(token)) return
  if (await getSession()) return
  await rpc('vp_viewing_action', { p_token: token, p_action: 'open' }).catch(() => null)
}
