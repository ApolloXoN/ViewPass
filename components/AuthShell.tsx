import type { ReactNode } from 'react'
import { Brand } from './Brand'

// Sign in and sign up share one frame: the dark bar with the page title, then
// the form on the light page, the same shape as every page after signing in.
export function AuthShell({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <>
      <header className="on-night bg-navy text-white">
        <div className="mx-auto w-full max-w-[440px] px-5 pt-4 pb-7">
          <Brand />
          <h1 className="mt-9 text-[32px] leading-tight font-extrabold tracking-[-0.02em]">{title}</h1>
          {lead && <p className="mt-1.5 text-[16px] text-white/75">{lead}</p>}
        </div>
      </header>
      <main className="mx-auto w-full max-w-[440px] px-5 pt-7 pb-16">{children}</main>
    </>
  )
}
