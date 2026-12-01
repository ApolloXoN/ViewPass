import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { PageHead } from '@/components/PageHead'
import { ViewingForm } from '@/components/ViewingForm'
import { existingViewing, nextSevenDays } from '@/lib/form-defaults'
import { agentRpc } from '@/lib/session'
import type { ViewingDetail } from '@/lib/types'
import { FormSkeleton } from '../../new/page'

export const metadata: Metadata = { title: 'Edit viewing' }

export default function Page(props: PageProps<'/viewings/[id]/edit'>) {
  return (
    <>
      <PageHead>
        <h1 className="mt-2 text-[32px] leading-tight font-extrabold tracking-[-0.02em]">Edit viewing</h1>
        <p className="mt-1.5 max-w-[48ch] text-[16px] text-white/75">
          The client&apos;s link updates as soon as you save. A new time asks them to confirm again.
        </p>
      </PageHead>
      <Suspense fallback={<FormSkeleton />}>
        <EditViewing params={props.params} />
      </Suspense>
    </>
  )
}

async function EditViewing({ params }: Pick<PageProps<'/viewings/[id]/edit'>, 'params'>) {
  const { id } = await params
  const viewing = /^[0-9a-f-]{36}$/i.test(id) ? await agentRpc<ViewingDetail | null>('vp_viewing', { p_id: id }) : null
  if (!viewing) {
    return (
      <p className="pt-6 text-[17px] font-semibold">
        That viewing no longer exists.{' '}
        <Link className="link" href="/dashboard">
          Back to viewings
        </Link>
      </p>
    )
  }
  return <ViewingForm initial={existingViewing(viewing)} properties={[]} days={nextSevenDays(new Date())} />
}
