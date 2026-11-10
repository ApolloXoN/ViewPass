import 'server-only'

// The only door to the database. Every call goes to a public.vp_* function
// through the Supabase Data API, signed with the server key so nothing but
// this server can use those functions.

/** A message that is safe and useful to show to the person using the app. */
export class UserError extends Error {}

/** The agent's session is missing or has expired. */
export class SignedOutError extends Error {}

type DbError = { code?: string | null; message?: string | null }

export async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_PUBLISHABLE_KEY
  const serverKey = process.env.VIEWPASS_SERVER_KEY
  if (!url || !key || !serverKey) {
    throw new Error(
      'ViewPass is missing its settings: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and VIEWPASS_SERVER_KEY.',
    )
  }

  const res = await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ p_key: serverKey, ...args }),
    cache: 'no-store',
  })

  if (res.ok) {
    return (await res.json()) as T
  }

  const body = (await res.json().catch(() => null)) as DbError | null
  if (body?.code === '28000') {
    throw new SignedOutError('Sign in to continue')
  }
  if ((body?.code === 'P0001' || body?.code === 'P0002') && body.message) {
    throw new UserError(body.message)
  }
  throw new Error(`Database call ${fn} failed (${res.status}): ${body?.message ?? 'no details'}`)
}
