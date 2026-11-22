# ViewPass

One link for every property viewing. Built for agents in the UAE.

The agent adds a viewing (building, time, client), taps **Send on WhatsApp**, and the buyer or tenant gets a link with:

- the day and time, always in Dubai time
- the pin, with one-tap directions in Google Maps or Waze
- meeting point, parking, how to get in, whether to bring Emirates ID
- the agent's name, brokerage and BRN, with WhatsApp and call buttons
- Confirm, ask for another time, running late, I've arrived, can't make it
- add to calendar, and a one-tap "how was it?" after the viewing

The agent's list shows who opened the link, who confirmed, who is late and what feedback came back. The client's page reads in English, Arabic or Russian. Nothing to install on either side.

## How it is built

| Part | What | Where |
| --- | --- | --- |
| App | Next.js 16 (App Router), Tailwind 4 | Vercel |
| Data | Postgres | Supabase |
| Code | this repo | GitHub, auto-deploys to Vercel on push |

All tables live in a private `viewpass` schema that the Supabase API does not expose. The app reaches them only through the `public.vp_*` functions, and every function checks a server key that only the Vercel deployment holds. ViewPass keeps its own agent accounts (phone number and password); it does not use Supabase Auth, so it can share a Supabase project with another app without touching it.

## Settings

Three environment variables, set in Vercel (and in `.env.local` for local work). See `.env.example`.

| Name | What it is |
| --- | --- |
| `SUPABASE_URL` | The project's API address, `https://<ref>.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | The project's publishable (anon) key |
| `VIEWPASS_SERVER_KEY` | A long random secret. Its SHA-256 is registered in the database. |
| `APP_URL` (optional) | Your own domain once you have one, e.g. `https://viewpass.ae` |

## First-time setup

1. Run every file in `supabase/migrations/` on the Supabase project, oldest first (SQL editor, or `supabase db push`). Each file is safe to run again.
2. Make a server key and register its hash:

   ```bash
   openssl rand -hex 32                      # this is VIEWPASS_SERVER_KEY
   printf '%s' "<the key>" | sha256sum       # this is the hash
   ```

   ```sql
   insert into viewpass.settings (key, value)
   values ('server_key_sha256', '<the hash>')
   on conflict (key) do update set value = excluded.value;
   ```

3. Add the three settings to the Vercel project and deploy.

To rotate the server key, repeat step 2 and update the Vercel setting. To remove ViewPass from a database: `drop schema viewpass cascade;` and drop the `public.vp_*` functions.

## Run it locally

Needs Node 20+ and Postgres 15+ (for the tests; no Supabase account needed).

```bash
npm install
bash tests/local/db.sh start      # throwaway Postgres on port 54329
bash tests/local/db.sh reset      # apply the migrations
bash tests/local/db.sh test       # database tests (reset first each time)
node tests/local/api.mjs &        # local stand-in for the Supabase API on port 54321
npm run dev
```

`.env.local` for local work:

```
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_PUBLISHABLE_KEY=local
VIEWPASS_SERVER_KEY=<any 32+ character string, registered as in step 2>
```

The full loop in a real browser (agent signs up, creates a viewing, client confirms, reschedules, runs late, arrives, leaves feedback):

```bash
npm run build && npm start &
BASE_URL=http://127.0.0.1:3000 SHOTS=/tmp/shots node tests/e2e.cjs   # needs Playwright
```

## Where things are

| Path | What |
| --- | --- |
| `app/v/[token]` | The client's pass, its calendar file and its WhatsApp preview picture |
| `app/(agent)` | Dashboard, new / edit viewing, viewing detail, profile |
| `components/pass` | The pass itself |
| `components/ViewingForm.tsx` | The one form an agent fills in |
| `lib/links.ts` | WhatsApp messages (EN / AR / RU) and calendar links |
| `lib/maps.ts` | Reading pins from Google Maps links, directions links, the map picture |
| `lib/i18n.ts` | Everything the client reads, in three languages |
| `lib/config.ts` | Product name, time zone, default country code |
| `supabase/migrations` | The whole database |

## Known limits (v0.2)

- The agent is not pushed a notification when a client replies. The dashboard refreshes itself every 30 seconds, and the client is offered a ready-written WhatsApp message to the agent after each action.
- No reminders are sent automatically. The agent sends one with a tap from the viewing.
- No password reset yet. A forgotten password needs a manual reset in the database.
- Dubai time only. Every pass, message and calendar entry is in UAE time; another market needs a time zone per agent first.
- The map picture uses public OpenStreetMap tiles, which are fine for light use. Move to a paid tile source before real volume.
- One viewing is one property. A client's viewings on the same day show together as a tour on each pass.

## Hosting plans

- **Vercel Hobby** is for personal or non-commercial use only (Vercel terms, section 4). Move the project to Pro before charging agents.
- **Supabase Free** pauses a project after 7 days of low database activity. While paused, every pass shows a "didn't load" screen. Daily use keeps it awake; Pro removes the pause.
