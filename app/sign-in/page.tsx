import type { Metadata, Viewport } from 'next'
import { Suspense } from 'react'
import { SignInForm } from '@/components/AuthForms'
import { AuthShell } from '@/components/AuthShell'

export const metadata: Metadata = { title: 'Sign in' }
export const viewport: Viewport = { themeColor: '#0e2138' }

export default function Page(props: PageProps<'/sign-in'>) {
  return (
    <AuthShell title="Sign in">
      <Suspense fallback={<SignInForm expired={false} />}>
        <SignInWithNotice searchParams={props.searchParams} />
      </Suspense>
    </AuthShell>
  )
}

async function SignInWithNotice({ searchParams }: Pick<PageProps<'/sign-in'>, 'searchParams'>) {
  const { expired } = await searchParams
  return <SignInForm expired={expired === '1'} />
}
