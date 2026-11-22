import type { ViewingValues } from '@/components/ViewingForm'
import { addDays, dayKey, formatDay, timeKey } from './format'
import { prettyPhone } from './phone'
import type { Property, ViewingDetail } from './types'

// Starting values for the viewing form.

const EMPTY_PROPERTY = {
  property_id: '',
  title: '',
  area: '',
  unit: '',
  details: '',
  maps_url: '',
  lat: '',
  lng: '',
  pin_for: '',
  listing_url: '',
  meeting_point: '',
  parking: '',
  access_notes: '',
  bring_id: false,
}

function propertyValues(property: Property) {
  return {
    property_id: property.id,
    title: property.title,
    area: property.area,
    unit: property.unit,
    details: property.details,
    maps_url: property.maps_url,
    lat: property.lat == null ? '' : String(property.lat),
    lng: property.lng == null ? '' : String(property.lng),
    pin_for: property.maps_url,
    listing_url: property.listing_url,
    meeting_point: property.meeting_point,
    parking: property.parking,
    access_notes: property.access_notes,
    bring_id: property.bring_id,
  }
}

/** The next slot on the half hour that is at least an hour away, in Dubai time. */
function nextSlot(now: Date): { day: string; time: string } {
  const slot = new Date(Math.ceil((now.getTime() + 60 * 60_000) / (30 * 60_000)) * 30 * 60_000)
  const time = timeKey(slot)
  if (time < '08:00') return { day: dayKey(slot), time: '10:00' }
  if (time > '21:00') return { day: addDays(slot, 1), time: '10:00' }
  return { day: dayKey(slot), time }
}

export function blankViewing(now: Date): ViewingValues {
  return {
    id: '',
    ...EMPTY_PROPERTY,
    ...nextSlot(now),
    duration_min: '30',
    client_name: '',
    client_phone: '',
    client_type: 'buyer',
    lang: 'en',
    note: '',
  }
}

/** A new viewing that starts from an earlier one: same property, or same client. */
export function copiedViewing(from: ViewingDetail, keep: 'property' | 'client', now: Date): ViewingValues {
  const blank = blankViewing(now)
  if (keep === 'property') {
    return { ...blank, ...propertyValues(from.property), duration_min: String(from.duration_min) }
  }
  // Same client, next home: keep them on the same day, straight after this viewing.
  const next = new Date(new Date(from.starts_at).getTime() + (from.duration_min + 30) * 60_000)
  const slot = next > now ? { day: dayKey(next), time: timeKey(new Date(Math.ceil(next.getTime() / 900_000) * 900_000)) } : {}
  return {
    ...blank,
    ...slot,
    client_name: from.client_name,
    client_phone: from.client_phone ? prettyPhone(from.client_phone) : '',
    client_type: from.client_type,
    lang: from.lang,
  }
}

export function existingViewing(viewing: ViewingDetail): ViewingValues {
  return {
    id: viewing.id,
    ...propertyValues(viewing.property),
    day: dayKey(viewing.starts_at),
    time: timeKey(viewing.starts_at),
    duration_min: String(viewing.duration_min),
    client_name: viewing.client_name,
    client_phone: viewing.client_phone ? prettyPhone(viewing.client_phone) : '',
    client_type: viewing.client_type,
    lang: viewing.lang,
    note: viewing.note,
  }
}

export function nextSevenDays(now: Date): { key: string; label: string }[] {
  return Array.from({ length: 7 }, (_, offset) => {
    const key = addDays(now, offset)
    const label = offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : formatDay(`${key}T12:00:00+04:00`)
    return { key, label }
  })
}
