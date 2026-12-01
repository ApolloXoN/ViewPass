import type { Metadata } from 'next'
import { Suspense } from 'react'
import { signOut } from '@/app/actions/account'
import { PageHead } from '@/components/PageHead'
import { PasswordForm, ProfileForm } from '@/components/ProfileForms'
import { agentRpc } from '@/lib/session'
import type { Agent } from '@/lib/types'

export const metadata: Metadata = { title: 'Profile' }

export default function Page() {
  return (
    <>
      <PageHead>
        <h1 className="mt-2 text-[32px] leading-tight font-extrabold tracking-[-0.02em]">Profile</h1>
        <p className="mt-1.5 text-[16px] text-white/75">What clients see about you on every pass.</p>
      </PageHead>
      <div className="pt-6">
        <Suspense fallback={<div className="skeleton h-[420px]" aria-hidden="true" />}>
          <Profile />
        </Suspense>
      </div>
      <section className="mt-10 border-t border-line pt-7">
        <h2 className="mb-5 text-[21px] leading-tight font-extrabold tracking-[-0.01em]">Password</h2>
        <PasswordForm />
      </section>
      <form action={signOut} className="mt-10 border-t border-line pt-7">
        <button type="submit" className="btn btn-line btn-small">
          Sign out
        </button>
      </form>
    </>
  )
}

async function Profile() {
  const agent = await agentRpc<Agent>('vp_me')
  return <ProfileForm agent={agent} />
}
