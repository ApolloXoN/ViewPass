import type { Metadata } from 'next'
import { Suspense } from 'react'
import { signOut } from '@/app/actions/account'
import { PasswordForm, ProfileForm } from '@/components/ProfileForms'
import { agentRpc } from '@/lib/session'
import type { Agent } from '@/lib/types'

export const metadata: Metadata = { title: 'Profile' }

export default function Page() {
  return (
    <>
      <h1 className="mt-4 text-[34px] leading-tight font-extrabold tracking-tight">Profile</h1>
      <p className="mt-1 mb-7 text-[17px] font-semibold text-slate">What clients see about you on every pass.</p>
      <Suspense fallback={<div className="skeleton h-[420px]" aria-hidden="true" />}>
        <Profile />
      </Suspense>
      <section className="mt-12 border-t-2 border-sand-line pt-8">
        <h2 className="mb-5 text-[21px] font-extrabold">Password</h2>
        <PasswordForm />
      </section>
      <form action={signOut} className="mt-12 border-t-2 border-sand-line pt-8">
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
