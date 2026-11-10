import 'server-only'
import { headers } from 'next/headers'

/**
 * The address links should start with. Set APP_URL once you have your own
 * domain; until then it follows whatever address the app is being used on.
 */
export async function appOrigin(): Promise<string> {
  const fixed = process.env.APP_URL?.replace(/\/$/, '')
  if (fixed) return fixed
  const list = await headers()
  const host = list.get('x-forwarded-host') ?? list.get('host') ?? 'localhost:3000'
  const proto = list.get('x-forwarded-proto') ?? (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https')
  return `${proto}://${host}`
}

/** Where link previews (images) are served from. Known at build time. */
export function metadataOrigin(): URL {
  const fixed = process.env.APP_URL?.replace(/\/$/, '')
  if (fixed) return new URL(fixed)
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return new URL(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`)
  if (process.env.VERCEL_URL) return new URL(`https://${process.env.VERCEL_URL}`)
  return new URL('http://localhost:3000')
}
