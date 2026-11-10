'use client'

import { useState, useSyncExternalStore } from 'react'
import { Chat, Check, Copy, Eye, Share } from '@/components/icons'

// How the pass leaves the agent's hands: WhatsApp first, then copy or share.
export function ShareBlock({
  link,
  message,
  whatsappHref,
  clientFirstName,
  hasClientPhone,
  primaryLabel,
}: {
  link: string
  message: string
  whatsappHref: string
  clientFirstName: string
  hasClientPhone: boolean
  primaryLabel?: string
}) {
  const [copied, setCopied] = useState(false)
  // Only phones and some browsers have a share sheet. Known in the browser, never on the server.
  const canShare = useSyncExternalStore(
    () => () => {},
    () => typeof navigator.share === 'function',
    () => false,
  )

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    } catch {
      window.prompt('Copy this link', link)
    }
  }

  return (
    <div>
      <a className="btn btn-go w-full" href={whatsappHref} target="_blank" rel="noopener noreferrer">
        <Chat />
        {primaryLabel ?? (hasClientPhone ? `Send to ${clientFirstName} on WhatsApp` : 'Send on WhatsApp')}
      </a>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <button type="button" className="btn btn-line btn-small" onClick={copy}>
          {copied ? <Check size={18} /> : <Copy size={18} />}
          {copied ? 'Copied' : 'Copy link'}
        </button>
        <a className="btn btn-line btn-small" href={link} target="_blank" rel="noopener noreferrer">
          <Eye size={18} />
          See the pass
        </a>
        {canShare && (
          <button
            type="button"
            className="btn btn-line btn-small col-span-2 sm:col-span-1"
            onClick={() => navigator.share({ text: message }).catch(() => null)}
          >
            <Share size={18} />
            Share another way
          </button>
        )}
      </div>
      <details className="mt-4">
        <summary className="link cursor-pointer text-[15px]">See the message</summary>
        <p className="mt-2 rounded-xl border-2 border-sand-line bg-paper px-3.5 py-3 text-[15px] leading-snug font-medium break-words whitespace-pre-line" dir="auto">
          {message}
        </p>
        <p className="field-hint">You can edit it in WhatsApp before sending.</p>
      </details>
    </div>
  )
}
