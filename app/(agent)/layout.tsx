import Link from 'next/link'
import { Brand } from '@/components/Brand'
import { Plus } from '@/components/icons'

// Everything an agent sees after signing in. The header is the same on every
// page and needs no data, so it shows instantly while the page loads.
export default function AgentLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="mx-auto w-full max-w-[720px] px-4 pb-24">
      <header className="flex items-center justify-between gap-3 py-4">
        <Brand href="/dashboard" />
        <nav className="flex items-center gap-2">
          <Link href="/profile" className="rounded-lg px-2.5 py-2 text-[15px] font-bold text-slate hover:text-navy">
            Profile
          </Link>
          <Link href="/viewings/new" className="btn btn-sign btn-small">
            <Plus size={18} />
            New viewing
          </Link>
        </nav>
      </header>
      <main>{children}</main>
    </div>
  )
}
