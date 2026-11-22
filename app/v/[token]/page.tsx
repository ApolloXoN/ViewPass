import type { Metadata } from 'next'
import { cache, Suspense } from 'react'
import { OpenBeacon } from '@/components/pass/OpenBeacon'
import { Pass, PassInactive, PassSkeleton } from '@/components/pass/Pass'
import { rpc } from '@/lib/api'
import { isLang, type Lang } from '@/lib/config'
import { formatDay, formatTime } from '@/lib/format'
import { passWords } from '@/lib/i18n'
import { appOrigin } from '@/lib/origin'
import type { PublicViewing } from '@/lib/types'

// The client link: /v/<token>. No sign-in. Add ?lang=ar or ?lang=ru to switch language.

const loadViewing = cache(async (token: string): Promise<PublicViewing | null> => {
  if (!/^[A-Za-z0-9]{8,40}$/.test(token)) return null
  return rpc<PublicViewing | null>('vp_get_viewing', { p_token: token })
})

function pickLang(requested: string | string[] | undefined, viewing: PublicViewing | null): Lang {
  if (isLang(requested)) return requested
  return viewing?.lang ?? 'en'
}

export async function generateMetadata(props: PageProps<'/v/[token]'>): Promise<Metadata> {
  const { token } = await props.params
  const { lang: requested } = await props.searchParams
  const viewing = await loadViewing(token).catch(() => null)
  const lang = pickLang(requested, viewing)
  const words = passWords(lang)
  const robots = { index: false, follow: false }
  if (!viewing) {
    const description = words.linkInactiveBody
    return { title: words.linkInactiveTitle, description, robots, openGraph: { description } }
  }
  const title = `${words.viewing}: ${viewing.property.title}`
  // "Tue 24 Nov, 4:00 PM, Dubai time. Directions, parking and where to meet."
  const day = formatDay(viewing.starts_at, lang)
  const time = formatTime(viewing.starts_at, lang)
  const when =
    lang === 'ar' ? `${day}، ${time} ${words.dubaiTime}` : lang === 'ru' ? `${day}, ${time} ${words.dubaiTime}` : `${day}, ${time}, ${words.dubaiTime}`
  const description = `${when}. ${words.previewLine}`
  return {
    title: { absolute: title },
    description,
    robots,
    openGraph: { title, description, type: 'website' },
  }
}

export default function Page(props: PageProps<'/v/[token]'>) {
  return (
    <main>
      <Suspense fallback={<PassSkeleton />}>
        <PassLoader params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </main>
  )
}

async function PassLoader({ params, searchParams }: Pick<PageProps<'/v/[token]'>, 'params' | 'searchParams'>) {
  const { token } = await params
  const { lang: requested } = await searchParams
  const viewing = await loadViewing(token)
  const lang = pickLang(requested, viewing)
  if (!viewing) {
    return <PassInactive lang={lang} />
  }
  const origin = await appOrigin()
  return (
    <>
      <Pass viewing={viewing} lang={lang} now={new Date()} link={`${origin}/v/${viewing.token}`} />
      <OpenBeacon token={viewing.token} />
    </>
  )
}
