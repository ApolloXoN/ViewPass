import Link from 'next/link'
import { Brand } from '@/components/Brand'

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-[460px] px-5 pt-8 pb-16">
      <Brand />
      <h1 className="mt-10 text-[30px] leading-tight font-extrabold tracking-[-0.02em]">This page doesn&apos;t exist</h1>
      <p className="mt-2 text-[17px] text-slate">
        If you were sent a viewing link, ask your agent to send it again.
      </p>
      <Link href="/" className="link mt-5 inline-block">
        Go to the home page
      </Link>
    </main>
  )
}
