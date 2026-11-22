'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { refresh } from 'next/cache'
import { rpc, SignedOutError, UserError } from '@/lib/api'
import { needsCountryCode, normalizePhone } from '@/lib/phone'
import { agentRpc, clearSession, getSession, setSession } from '@/lib/session'

export type FormState = { error?: string; saved?: boolean; values?: Record<string, string> }

const TRY_AGAIN = "That didn't go through. Check your connection and try again."
const COUNTRY_CODE = 'Add your WhatsApp number with the country code, like +971 50 123 4567.'

async function clientIp(): Promise<string> {
  const list = await headers()
  return (list.get('x-forwarded-for') ?? '').split(',')[0].trim() || (list.get('x-real-ip') ?? '')
}

function text(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === 'string' ? value : ''
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = {
    full_name: text(formData, 'full_name'),
    phone: text(formData, 'phone'),
    brokerage: text(formData, 'brokerage'),
    brn: text(formData, 'brn'),
  }
  const phone = normalizePhone(values.phone)
  if (needsCountryCode(phone)) {
    return { error: COUNTRY_CODE, values }
  }
  let result: { session?: string; error?: string }
  try {
    result = await rpc('vp_sign_up', {
      p: { ...values, phone, password: text(formData, 'password') },
      p_ip: await clientIp(),
    })
  } catch (error) {
    console.error('sign-up failed', error)
    return { error: TRY_AGAIN, values }
  }
  if (!result?.session) {
    return { error: result?.error ?? TRY_AGAIN, values }
  }
  await setSession(result.session)
  redirect('/viewings/new?welcome=1')
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { phone: text(formData, 'phone') }
  let result: { session?: string; error?: string }
  try {
    result = await rpc('vp_sign_in', {
      p_phone: normalizePhone(values.phone),
      p_password: text(formData, 'password'),
      p_ip: await clientIp(),
    })
  } catch (error) {
    console.error('sign-in failed', error)
    return { error: TRY_AGAIN, values }
  }
  if (!result?.session) {
    return { error: result?.error ?? TRY_AGAIN, values }
  }
  await setSession(result.session)
  redirect('/dashboard')
}

export async function signOut() {
  const session = await getSession()
  if (session) {
    await rpc('vp_sign_out', { p_session: session }).catch(() => null)
  }
  await clearSession()
  redirect('/sign-in')
}

export async function saveProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = {
    full_name: text(formData, 'full_name'),
    phone: text(formData, 'phone'),
    brokerage: text(formData, 'brokerage'),
    brn: text(formData, 'brn'),
    email: text(formData, 'email'),
  }
  const phone = normalizePhone(values.phone)
  if (needsCountryCode(phone)) {
    return { error: COUNTRY_CODE, values }
  }
  try {
    await agentRpc('vp_save_profile', { p: { ...values, phone } })
  } catch (error) {
    if (error instanceof UserError) return { error: error.message, values }
    if (error instanceof SignedOutError) redirect('/session-expired')
    throw error
  }
  refresh()
  return { saved: true }
}

export async function changePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    await agentRpc('vp_change_password', {
      p_current: text(formData, 'current'),
      p_new: text(formData, 'next'),
    })
  } catch (error) {
    if (error instanceof UserError) return { error: error.message }
    throw error
  }
  return { saved: true }
}
