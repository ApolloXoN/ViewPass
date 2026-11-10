'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { signIn, signUp, type FormState } from '@/app/actions/account'

const START: FormState = {}

export function SignInForm({ expired }: { expired: boolean }) {
  const [state, action, pending] = useActionState(signIn, START)
  return (
    <form action={action} className="grid gap-5">
      {expired && !state.error && (
        <p className="notice" data-kind="good">
          You were signed out. Sign in again to carry on.
        </p>
      )}
      {state.error && (
        <p className="notice" role="alert">
          {state.error}
        </p>
      )}
      <div>
        <label className="field-label" htmlFor="phone">
          WhatsApp number
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          className="field"
          placeholder="050 123 4567"
          defaultValue={state.values?.phone}
          required
        />
      </div>
      <div>
        <label className="field-label" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          className="field"
          required
        />
      </div>
      <button type="submit" className="btn btn-sign w-full" disabled={pending}>
        {pending ? 'Signing in' : 'Sign in'}
      </button>
      <p className="text-[15px] font-semibold text-slate">
        New here?{' '}
        <Link className="link" href="/sign-up">
          Create an account
        </Link>
      </p>
    </form>
  )
}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUp, START)
  return (
    <form action={action} className="grid gap-5">
      {state.error && (
        <p className="notice" role="alert">
          {state.error}
        </p>
      )}
      <div>
        <label className="field-label" htmlFor="full_name">
          Your name
        </label>
        <input
          id="full_name"
          name="full_name"
          autoComplete="name"
          className="field"
          maxLength={80}
          defaultValue={state.values?.full_name}
          required
        />
      </div>
      <div>
        <label className="field-label" htmlFor="phone">
          WhatsApp number
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          className="field"
          placeholder="050 123 4567"
          defaultValue={state.values?.phone}
          required
        />
        <p className="field-hint">Clients reach you on this number from the pass. You also sign in with it.</p>
      </div>
      <div>
        <label className="field-label" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          className="field"
          minLength={8}
          maxLength={200}
          required
        />
        <p className="field-hint">At least 8 characters.</p>
      </div>
      <div className="grid grid-cols-[1fr_128px] gap-3">
        <div>
          <label className="field-label" htmlFor="brokerage">
            Brokerage
          </label>
          <input
            id="brokerage"
            name="brokerage"
            autoComplete="organization"
            className="field"
            maxLength={80}
            defaultValue={state.values?.brokerage}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="brn">
            BRN
          </label>
          <input
            id="brn"
            name="brn"
            inputMode="numeric"
            className="field"
            maxLength={20}
            defaultValue={state.values?.brn}
          />
        </div>
      </div>
      <p className="field-hint -mt-3">Optional. Both show on every pass, so clients know who they are meeting.</p>
      <button type="submit" className="btn btn-sign w-full" disabled={pending}>
        {pending ? 'Creating your account' : 'Create account'}
      </button>
      <p className="text-[15px] font-semibold text-slate">
        Already have an account?{' '}
        <Link className="link" href="/sign-in">
          Sign in
        </Link>
      </p>
    </form>
  )
}
