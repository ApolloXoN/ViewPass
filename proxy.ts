import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// A quick first check before any page runs: agents without a session cookie go
// to sign in, and agents who are signed in skip the public pages. The real
// check happens in the database on every call; this only saves a round trip.
//
// Each visit to the agent area also renews the cookie, matching the database,
// which keeps a session alive for 90 days after it was last used.

const SESSION_COOKIE = 'vp_session'
const NINETY_DAYS = 60 * 60 * 24 * 90

export function proxy(request: NextRequest) {
  const session = request.cookies.get(SESSION_COOKIE)?.value
  const { pathname } = request.nextUrl
  const agentArea =
    pathname === '/dashboard' || pathname.startsWith('/viewings') || pathname === '/profile'

  if (agentArea && !session) {
    return NextResponse.redirect(new URL('/sign-in', request.url))
  }
  if (session && (pathname === '/' || pathname === '/sign-in' || pathname === '/sign-up')) {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }
  const response = NextResponse.next()
  if (agentArea && session) {
    response.cookies.set(SESSION_COOKIE, session, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: NINETY_DAYS,
    })
  }
  return response
}

export const config = {
  matcher: ['/', '/sign-in', '/sign-up', '/dashboard', '/viewings/:path*', '/profile'],
}
