'use server'

import { redirect } from 'next/navigation'
import { refresh } from 'next/cache'
import { UserError } from '@/lib/api'
import { isLang } from '@/lib/config'
import { toInstant } from '@/lib/format'
import { isMapLink, parseLatLng, resolvePin, type LatLng } from '@/lib/maps'
import { needsCountryCode, normalizePhone } from '@/lib/phone'
import { agentRpc } from '@/lib/session'
import type { Status } from '@/lib/types'

export type ViewingFormState = { error?: string }

function text(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === 'string' ? value.trim() : ''
}

/** Creates a viewing, or updates one when the form carries its id. */
export async function saveViewing(_prev: ViewingFormState, formData: FormData): Promise<ViewingFormState> {
  const id = text(formData, 'id')
  const startsAt = toInstant(text(formData, 'day'), text(formData, 'time'))
  if (!startsAt) {
    return { error: 'Pick a date and time' }
  }

  const mapsUrl = text(formData, 'maps_url')
  if (mapsUrl && !/^https?:\/\//i.test(mapsUrl) && !parseLatLng(mapsUrl)) {
    return { error: 'The map link should start with https://. Paste it straight from Google Maps.' }
  }

  const clientPhone = normalizePhone(text(formData, 'client_phone'))
  if (needsCountryCode(clientPhone)) {
    return { error: "Add the client's WhatsApp number with the country code, like +44 7700 900123." }
  }

  // The pin: keep the one the form found, but only if it belongs to the link
  // being saved (or came from the agent's location). A link changed while the
  // form was still looking it up would otherwise keep the old pin.
  const pinFor = text(formData, 'pin_for')
  let lat: number | null = Number.parseFloat(text(formData, 'lat'))
  let lng: number | null = Number.parseFloat(text(formData, 'lng'))
  const pinMatches = pinFor === 'device' || pinFor === mapsUrl
  if (!pinMatches || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    const found = mapsUrl ? await resolvePin(mapsUrl) : null
    lat = found?.lat ?? null
    lng = found?.lng ?? null
  }

  const lang = text(formData, 'lang')
  const payload = {
    client_name: text(formData, 'client_name'),
    client_phone: clientPhone,
    client_type: text(formData, 'client_type') === 'tenant' ? 'tenant' : 'buyer',
    lang: isLang(lang) ? lang : 'en',
    starts_at: startsAt,
    duration_min: Number.parseInt(text(formData, 'duration_min'), 10) || 30,
    note: text(formData, 'note'),
    property: {
      ...(text(formData, 'property_id') ? { id: text(formData, 'property_id') } : {}),
      title: text(formData, 'title'),
      area: text(formData, 'area'),
      unit: text(formData, 'unit'),
      details: text(formData, 'details'),
      // Plain coordinates typed into the link box are kept as a pin, not as a link.
      maps_url: /^https?:\/\//i.test(mapsUrl) ? mapsUrl : '',
      lat,
      lng,
      listing_url: text(formData, 'listing_url'),
      meeting_point: text(formData, 'meeting_point'),
      parking: text(formData, 'parking'),
      access_notes: text(formData, 'access_notes'),
      bring_id: formData.get('bring_id') === 'on',
    },
  }

  let viewingId = id
  try {
    if (id) {
      await agentRpc('vp_update_viewing', { p_id: id, p: payload })
    } else {
      const created = await agentRpc<{ id: string }>('vp_create_viewing', { p: payload })
      viewingId = created.id
    }
  } catch (error) {
    if (error instanceof UserError) return { error: error.message }
    throw error
  }
  redirect(`/viewings/${viewingId}?${id ? 'saved' : 'created'}=1`)
}

export async function setStatus(id: string, status: Status) {
  await agentRpc('vp_set_status', { p_id: id, p_status: status })
  refresh()
}

export async function deleteViewing(id: string) {
  await agentRpc('vp_delete_viewing', { p_id: id })
  redirect('/dashboard')
}

/** Reads the pin out of a pasted map link, for the form's live preview. */
export async function findPin(input: string): Promise<{ pin: LatLng | null; isLink: boolean }> {
  // Signed-in agents only: this makes the server fetch a link.
  await agentRpc('vp_me')
  const value = input.trim().slice(0, 600)
  return { pin: await resolvePin(value), isLink: isMapLink(value) }
}
