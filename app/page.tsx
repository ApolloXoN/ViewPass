import { cacheLife } from 'next/cache'
import Link from 'next/link'
import { Brand } from '@/components/Brand'
import { Pass } from '@/components/pass/Pass'
import { addDays } from '@/lib/format'
import type { PublicViewing } from '@/lib/types'

// The home page. The right-hand side is a real pass with sample details, so
// an agent can tap through exactly what their client will see.

function sampleViewing(startsAt: string): PublicViewing {
  return {
    token: 'sample000000',
    status: 'scheduled',
    starts_at: startsAt,
    duration_min: 30,
    client_first_name: 'Sara',
    client_type: 'tenant',
    lang: 'en',
    note: '',
    late_minutes: null,
    arrived_at: null,
    cancelled_by: null,
    reschedule_note: '',
    feedback_rating: null,
    property: {
      title: 'Marina Crest Tower',
      area: 'Dubai Marina',
      unit: 'Apt 2304',
      details: '2 bed, marina view',
      maps_url: '',
      lat: 25.0772,
      lng: 55.1345,
      listing_url: '',
      meeting_point: 'Main lobby, by the concierge desk',
      parking: 'Visitor parking on P1. Tell the guard you have a viewing.',
      access_notes: '',
      bring_id: true,
    },
    agent: { name: 'Maya Rahman', phone: '', brokerage: 'Sample Brokerage', brn: '00000' },
    siblings: [],
  }
}

async function SamplePass() {
  'use cache'
  cacheLife('hours')
  // Always two days out, so the sample never shows a viewing in the past.
  const now = new Date()
  const viewing = sampleViewing(`${addDays(now, 2)}T16:00:00+04:00`)
  return <Pass viewing={viewing} lang="en" now={now} link="" demo />
}

const STEPS = [
  {
    title: 'Add the viewing',
    body: 'Building, time and client. Paste the Google Maps pin you would share anyway. Homes you have shown before fill themselves in.',
  },
  {
    title: 'Send the link on WhatsApp',
    body: 'One tap opens your chat with the message written, in English, Arabic or Russian.',
  },
  {
    title: 'See who is coming',
    body: 'The pass turns green when they confirm. Running late, wants another time, has arrived: it all shows on your list.',
  },
]

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-[1080px] px-5 pb-20">
      <header className="flex items-center justify-between py-5">
        <Brand />
        <Link href="/sign-in" className="rounded-lg px-2.5 py-2 text-[15px] font-bold hover:underline">
          Sign in
        </Link>
      </header>

      <main className="grid gap-12 pt-6 lg:grid-cols-[1fr_460px] lg:gap-16 lg:pt-14">
        <div>
          <h1 className="max-w-[13ch] text-[clamp(2.6rem,9vw,4.4rem)] leading-[0.98] font-extrabold tracking-[-0.035em]">
            One link for every viewing.
          </h1>
          <p className="mt-5 max-w-[44ch] text-[19px] leading-snug font-semibold text-slate">
            The time, the pin, parking and the meeting point on one page your buyer or tenant opens from WhatsApp.
            They confirm with one tap, and you see it.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link href="/sign-up" className="btn btn-sign">
              Create your account
            </Link>
            <span className="text-[15px] font-semibold text-slate">Free while in early access.</span>
          </div>

          <ol className="mt-12 grid max-w-[52ch] gap-6">
            {STEPS.map((step, index) => (
              <li key={step.title} className="grid grid-cols-[44px_1fr] gap-4">
                <span className="flex size-11 items-center justify-center rounded-[11px] bg-navy text-[19px] font-extrabold text-white">
                  {index + 1}
                </span>
                <div>
                  <h2 className="text-[19px] leading-tight font-extrabold">{step.title}</h2>
                  <p className="mt-1 text-[17px] leading-snug font-semibold text-slate">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>

          <p className="mt-12 max-w-[52ch] border-t-2 border-sand-line pt-5 text-[15px] font-semibold text-slate">
            Made for agents in the UAE: Dubai time on every pass, directions in Google Maps and Waze, your BRN next
            to your name, and no app for the client to install.
          </p>
        </div>

        <div>
          <p className="mb-3 px-5 text-[15px] font-bold text-slate lg:px-5">
            What your client sees. Try the buttons.
          </p>
          <div className="-mx-4 rounded-[28px] border-2 border-sand-line bg-sand sm:mx-0">
            <SamplePass />
          </div>
        </div>
      </main>
    </div>
  )
}
