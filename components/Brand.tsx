import Link from 'next/link'
import { APP_NAME } from '@/lib/config'
import { Mark } from './icons'

export function Brand({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 text-[19px] font-extrabold tracking-tight">
      <Mark />
      {APP_NAME}
    </Link>
  )
}
