'use client'

import { useEffect } from 'react'

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="pt-10">
      <h1 className="text-[26px] font-extrabold">This page didn&apos;t load</h1>
      <p className="mt-2 text-[17px] font-semibold text-slate">
        Your viewings are safe. Check your connection, then try again.
      </p>
      <button type="button" className="btn btn-sign mt-5" onClick={() => retry()}>
        Try again
      </button>
    </div>
  )
}
