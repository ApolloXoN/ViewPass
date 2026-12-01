import type { Viewport } from 'next'
import Link from 'next/link'
import { Brand } from '@/components/Brand'
import { Plus } from '@/components/icons'

// The phone's status bar matches the dark top bar on agent pages.
export const viewport: Viewport = { themeColor: '#0e2138' }

// Everything an agent sees after signing in. The header is the same on every
// page and needs no data, so it shows instantly while the page loads.
export default function AgentLayout({ children }: LayoutProps<'/'>) {
  return (
    <>
      <header className="on-night bg-navy text-white">
        <div className="mx-auto flex w-full max-w-[720px] items-center justify-between gap-3 px-4 py-3">
          <Brand href="/dashboard" />
          <nav className="flex items-center gap-1.5">
            <Link href="/profile" className="rounded-lg px-2.5 py-2 text-[15px] font-bold text-white/75 hover:text-white">
              Profile
            </Link>
            <Link href="/viewings/new" className="btn btn-sign btn-small">
              <Plus size={18} />
              New viewing
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[720px] px-4 pb-24">{children}</main>
    </>
  )
}
