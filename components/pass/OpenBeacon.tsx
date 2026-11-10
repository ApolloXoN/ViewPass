'use client'

import { useEffect } from 'react'
import { recordOpen } from '@/app/v/[token]/actions'

// Tells the agent the link was opened. It runs in the browser on purpose:
// link previews in WhatsApp fetch the page but do not run scripts, so they
// are not counted as the client opening it.
export function OpenBeacon({ token }: { token: string }) {
  useEffect(() => {
    const key = `vp-open-${token}`
    try {
      if (sessionStorage.getItem(key)) return
      sessionStorage.setItem(key, '1')
    } catch {
      // Private browsing can block storage. Count the open anyway.
    }
    void recordOpen(token)
  }, [token])
  return null
}
