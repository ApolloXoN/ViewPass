import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// A quick first check before any page runs: agents without a session cookie go
// to sign in, and agents who are signed in skip the public pages. The real
// check happens in the database on every call; this only saves a round trip.

const SESSION_COOKIE = 'vp_session'

export function proxy(request: NextRequest) {
  const signedIn = request.cookies.has(SESSION_COOKIE)
  const { pathname } = request.nextUrl
  const agentArea =
    pathname === '/dashboard' || pathname.startsWith('/viewings') || pathname === '/profile'

  if (agentArea && !signedIn) {
    return NextResponse.redirect(new URL('/sign-in', request.url))
  }
  if (signedIn && (pathname === '/' || pathname === '/sign-in' || pathname === '/sign-up')) {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/', '/sign-in', '/sign-up', '/dashboard', '/viewings/:path*', '/profile'],
}
