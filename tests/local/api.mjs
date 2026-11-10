// Local testing only.
// A tiny stand-in for the Supabase Data API: POST /rest/v1/rpc/<function> with a
// JSON body of named arguments, answered the way PostgREST answers. Calls run as
// the "anon" role, exactly like calls made with a project's publishable key.
//
//   node tests/local/api.mjs            (listens on 54321, talks to Postgres on 54329)
import http from 'node:http'
import pg from 'pg'

const PORT = Number(process.env.VP_API_PORT ?? 54321)
const pool = new pg.Pool({
  host: '127.0.0.1',
  port: Number(process.env.VP_PG_PORT ?? 54329),
  user: 'authenticator',
  password: 'local',
  database: 'viewpass_test',
  max: 5,
})

const signatures = new Map()

async function signature(client, name) {
  if (signatures.has(name)) return signatures.get(name)
  const { rows } = await client.query(
    `select p.proargnames as names,
            array(select format_type(t, null) from unnest(p.proargtypes) t) as types
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = $1`,
    [name],
  )
  if (rows.length !== 1) return null
  const sig = new Map(rows[0].names.map((n, i) => [n, rows[0].types[i]]))
  signatures.set(name, sig)
  return sig
}

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(body))
}

const server = http.createServer(async (req, res) => {
  const match = req.url.match(/^\/rest\/v1\/rpc\/([a-z0-9_]+)$/)
  if (req.method !== 'POST' || !match) return send(res, 404, { message: 'Not found' })
  if (!req.headers.apikey) return send(res, 401, { message: 'No API key found in request' })

  let raw = ''
  for await (const chunk of req) raw += chunk
  let args
  try {
    args = raw ? JSON.parse(raw) : {}
  } catch {
    return send(res, 400, { message: 'Invalid JSON' })
  }

  const client = await pool.connect()
  try {
    const sig = await signature(client, match[1])
    if (!sig) return send(res, 404, { code: 'PGRST202', message: `Could not find the function public.${match[1]}` })
    const names = Object.keys(args)
    for (const n of names) {
      if (!sig.has(n)) return send(res, 404, { code: 'PGRST202', message: `Could not find the function public.${match[1]}(${names.join(', ')})` })
    }
    const values = names.map((n) =>
      args[n] !== null && typeof args[n] === 'object' ? JSON.stringify(args[n]) : args[n],
    )
    const list = names.map((n, i) => `"${n}" => $${i + 1}::${sig.get(n)}`).join(', ')
    await client.query('begin')
    await client.query('set local role anon')
    const { rows } = await client.query(`select to_jsonb(public."${match[1]}"(${list})) as r`, values)
    await client.query('commit')
    send(res, 200, rows[0].r)
  } catch (e) {
    await client.query('rollback').catch(() => {})
    const status = e.code === '42501' ? 401 : e.code === '28000' ? 403 : 400
    send(res, status, { code: e.code ?? null, message: e.message, details: e.detail ?? null, hint: e.hint ?? null })
  } finally {
    client.release()
  }
})

server.listen(PORT, '127.0.0.1', () => console.log(`local Data API on http://127.0.0.1:${PORT}`))
