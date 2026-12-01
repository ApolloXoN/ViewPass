'use client'

import { useEffect, useSyncExternalStore } from 'react'

// Shown to the client if their pass cannot load (no connection, or the
// service is briefly down). The viewing's language is unknown at this point,
// so the phone's own language picks the words.

const WORDS = {
  en: {
    dir: 'ltr',
    title: "Your viewing details didn't load",
    body: 'Check your connection and try again. Your viewing is not affected.',
    retry: 'Try again',
  },
  ar: {
    dir: 'rtl',
    title: 'تعذّر تحميل تفاصيل المعاينة',
    body: 'يرجى التحقق من الاتصال والمحاولة مرة أخرى. موعدك لم يتأثر.',
    retry: 'المحاولة مرة أخرى',
  },
  ru: {
    dir: 'ltr',
    title: 'Не удалось загрузить детали просмотра',
    body: 'Проверьте соединение и попробуйте ещё раз. С вашим просмотром всё в порядке.',
    retry: 'Попробовать снова',
  },
} as const

type Lang = keyof typeof WORDS

function phoneLang(): Lang {
  const asked = new URLSearchParams(window.location.search).get('lang')
  if (asked === 'ar' || asked === 'ru' || asked === 'en') return asked
  const own = (navigator.language || 'en').slice(0, 2)
  return own === 'ar' || own === 'ru' ? own : 'en'
}

export default function PassError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])
  const lang = useSyncExternalStore(
    () => () => {},
    phoneLang,
    () => 'en' as Lang,
  )
  const words = WORDS[lang]
  return (
    <main lang={lang} dir={words.dir} className="mx-auto w-full max-w-[460px] px-4 pt-10 pb-10">
      <section className="sign" data-state="cancelled" role="alert">
        <div className="sign-top sign-solo">
          <h1 className="relative z-[1] text-[24px] leading-tight font-extrabold">{words.title}</h1>
          <p className="relative z-[1] mt-2 text-[17px] font-medium">{words.body}</p>
        </div>
      </section>
      <button type="button" className="btn btn-sign mt-5 w-full" onClick={() => retry()}>
        {words.retry}
      </button>
    </main>
  )
}
