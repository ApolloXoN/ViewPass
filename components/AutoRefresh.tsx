'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

// Keeps an agent's screen current without a reload: checks for client replies
// every half minute while the tab is visible, and the moment they come back to it.
export function AutoRefresh({ seconds = 30 }: { seconds?: number }) {
  const router = useRouter()
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') router.refresh()
    }
    const timer = setInterval(refresh, seconds * 1000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [router, seconds])
  return null
}
