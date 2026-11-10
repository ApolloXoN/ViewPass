import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SignInForm } from '@/components/AuthForms'
import { Brand } from '@/components/Brand'

export const metadata: Metadata = { title: 'Sign in' }

export default function Page(props: PageProps<'/sign-in'>) {
  return (
    <main className="mx-auto w-full max-w-[440px] px-5 pt-8 pb-16">
      <Brand />
      <h1 className="mt-10 mb-6 text-[34px] leading-tight font-extrabold tracking-tight">Sign in</h1>
      <Suspense fallback={<SignInForm expired={false} />}>
        <SignInWithNotice searchParams={props.searchParams} />
      </Suspense>
    </main>
  )
}

async function SignInWithNotice({ searchParams }: Pick<PageProps<'/sign-in'>, 'searchParams'>) {
  const { expired } = await searchParams
  return <SignInForm expired={expired === '1'} />
}
