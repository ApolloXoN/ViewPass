import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { SESSION_COOKIE } from '@/lib/session'

// Reached when the database says a session is no longer valid. Clears the
// cookie (a page render cannot) and sends the agent to sign in.
export async function GET(request: NextRequest) {
  const response = NextResponse.redirect(new URL('/sign-in?expired=1', request.url))
  response.cookies.delete(SESSION_COOKIE)
  return response
}
