import 'server-only'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { rpc, SignedOutError } from './api'

export const SESSION_COOKIE = 'vp_session'
const NINETY_DAYS = 60 * 60 * 24 * 90

export async function getSession(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null
}

export async function setSession(token: string) {
  ;(await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: NINETY_DAYS,
  })
}

export async function clearSession() {
  ;(await cookies()).delete(SESSION_COOKIE)
}

/**
 * Calls an agent function with the signed-in agent's session.
 * Sends the browser to sign in when there is no session or it has expired.
 */
export async function agentRpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const session = await getSession()
  if (!session) {
    redirect('/sign-in')
  }
  try {
    return await rpc<T>(fn, { p_session: session, ...args })
  } catch (error) {
    if (error instanceof SignedOutError) {
      // A page render cannot delete the cookie, so a route handler does it.
      redirect('/session-expired')
    }
    throw error
  }
}
