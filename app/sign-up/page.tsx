import type { Metadata } from 'next'
import { SignUpForm } from '@/components/AuthForms'
import { Brand } from '@/components/Brand'

export const metadata: Metadata = { title: 'Create an account' }

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[440px] px-5 pt-8 pb-16">
      <Brand />
      <h1 className="mt-10 text-[34px] leading-tight font-extrabold tracking-tight">Create your account</h1>
      <p className="mt-2 mb-6 text-[17px] font-semibold text-slate">Under a minute. Then send your first pass.</p>
      <SignUpForm />
    </main>
  )
}
