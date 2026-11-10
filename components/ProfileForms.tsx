'use client'

import { useActionState } from 'react'
import { changePassword, saveProfile, type FormState } from '@/app/actions/account'
import { prettyPhone } from '@/lib/phone'
import type { Agent } from '@/lib/types'

export function ProfileForm({ agent }: { agent: Agent }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProfile, {})
  const value = (key: 'full_name' | 'phone' | 'brokerage' | 'brn' | 'email') =>
    state.values?.[key] ?? (key === 'phone' ? prettyPhone(agent.phone) : agent[key])
  return (
    <form action={action} className="grid gap-5">
      {state.error && (
        <p className="notice" role="alert">
          {state.error}
        </p>
      )}
      {state.saved && (
        <p className="notice" data-kind="good" role="status">
          Saved. Your passes show the new details straight away.
        </p>
      )}
      <div>
        <label className="field-label" htmlFor="full_name">
          Your name
        </label>
        <input id="full_name" name="full_name" className="field" maxLength={80} defaultValue={value('full_name')} required />
      </div>
      <div>
        <label className="field-label" htmlFor="phone">
          WhatsApp number
        </label>
        <input id="phone" name="phone" type="tel" inputMode="tel" className="field" defaultValue={value('phone')} required />
        <p className="field-hint">Clients reach you on this number. You also sign in with it.</p>
      </div>
      <div className="grid grid-cols-[1fr_128px] gap-3">
        <div>
          <label className="field-label" htmlFor="brokerage">
            Brokerage
          </label>
          <input id="brokerage" name="brokerage" className="field" maxLength={80} defaultValue={value('brokerage')} />
        </div>
        <div>
          <label className="field-label" htmlFor="brn">
            BRN
          </label>
          <input id="brn" name="brn" inputMode="numeric" className="field" maxLength={20} defaultValue={value('brn')} />
        </div>
      </div>
      <div>
        <label className="field-label" htmlFor="email">
          Email
        </label>
        <input id="email" name="email" type="email" className="field" maxLength={160} defaultValue={value('email')} />
        <p className="field-hint">Optional. Not shown to clients.</p>
      </div>
      <button type="submit" className="btn btn-sign justify-self-start" disabled={pending}>
        {pending ? 'Saving' : 'Save profile'}
      </button>
    </form>
  )
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, {})
  return (
    <form action={action} className="grid gap-5">
      {state.error && (
        <p className="notice" role="alert">
          {state.error}
        </p>
      )}
      {state.saved && (
        <p className="notice" data-kind="good" role="status">
          Password changed. Other devices have been signed out.
        </p>
      )}
      <div>
        <label className="field-label" htmlFor="current">
          Current password
        </label>
        <input id="current" name="current" type="password" autoComplete="current-password" className="field" required />
      </div>
      <div>
        <label className="field-label" htmlFor="next">
          New password
        </label>
        <input id="next" name="next" type="password" autoComplete="new-password" className="field" minLength={8} maxLength={200} required />
        <p className="field-hint">At least 8 characters.</p>
      </div>
      <button type="submit" className="btn btn-line justify-self-start" disabled={pending}>
        {pending ? 'Changing' : 'Change password'}
      </button>
    </form>
  )
}
