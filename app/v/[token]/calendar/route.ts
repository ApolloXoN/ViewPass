import type { NextRequest } from 'next/server'
import { calendarEvent } from '@/components/pass/Pass'
import { rpc } from '@/lib/api'
import { isLang } from '@/lib/config'
import { icsFile } from '@/lib/links'
import type { PublicViewing } from '@/lib/types'

// The viewing as a calendar file, for Apple Calendar and Outlook.
export async function GET(request: NextRequest, context: RouteContext<'/v/[token]/calendar'>) {
  const { token } = await context.params
  if (!/^[A-Za-z0-9]{8,40}$/.test(token)) {
    return new Response('Not found', { status: 404 })
  }
  const viewing = await rpc<PublicViewing | null>('vp_get_viewing', { p_token: token })
  if (!viewing) {
    return new Response('Not found', { status: 404 })
  }
  const requested = request.nextUrl.searchParams.get('lang')
  const lang = isLang(requested) ? requested : viewing.lang
  const link = `${request.nextUrl.origin}/v/${viewing.token}`
  return new Response(icsFile(calendarEvent(viewing, lang, link), new Date()), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'attachment; filename="viewing.ics"',
      'Cache-Control': 'no-store',
    },
  })
}
