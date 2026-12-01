import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PageHead } from '@/components/PageHead'
import { ViewingForm } from '@/components/ViewingForm'
import { blankViewing, copiedViewing, nextSevenDays } from '@/lib/form-defaults'
import { agentRpc } from '@/lib/session'
import type { Agent, Property, ViewingDetail } from '@/lib/types'

export const metadata: Metadata = { title: 'New viewing' }

export default function Page(props: PageProps<'/viewings/new'>) {
  return (
    <>
      <PageHead>
        <h1 className="mt-2 text-[32px] leading-tight font-extrabold tracking-[-0.02em]">New viewing</h1>
      </PageHead>
      <Suspense fallback={<FormSkeleton />}>
        <NewViewing searchParams={props.searchParams} />
      </Suspense>
    </>
  )
}

async function NewViewing({ searchParams }: Pick<PageProps<'/viewings/new'>, 'searchParams'>) {
  const { from, keep, welcome } = await searchParams
  const fromId = typeof from === 'string' && /^[0-9a-f-]{36}$/i.test(from) ? from : null
  const context = await agentRpc<{ agent: Agent; properties: Property[]; from: ViewingDetail | null }>(
    'vp_form_context',
    { p_from: fromId },
  )
  const now = new Date()
  const initial = context.from
    ? copiedViewing(context.from, keep === 'client' ? 'client' : 'property', now)
    : blankViewing(now)
  return (
    <ViewingForm
      initial={initial}
      properties={context.properties}
      days={nextSevenDays(now)}
      welcome={welcome === '1'}
    />
  )
}

export function FormSkeleton() {
  return (
    <div className="grid gap-4 pt-6" aria-hidden="true">
      <div className="skeleton h-7 w-32" />
      <div className="skeleton h-[52px]" />
      <div className="skeleton h-[52px]" />
      <div className="skeleton h-[52px]" />
      <div className="skeleton mt-6 h-7 w-24" />
      <div className="skeleton h-[52px]" />
    </div>
  )
}
