'use client'

import Link from 'next/link'
import { useActionState, useRef, useState, useTransition } from 'react'
import { findPin, saveViewing, type ViewingFormState } from '@/app/actions/viewings'
import { StaticMap } from '@/components/pass/StaticMap'
import { Locate } from '@/components/icons'
import { LANG_NAMES, LANGS, type Lang } from '@/lib/config'
import type { Property } from '@/lib/types'

// The one form an agent fills in. Built to be finished in under a minute on a
// phone: saved properties fill themselves in, days and common phrases are
// one tap, and the pin comes from the Google Maps link agents already share.

export type ViewingValues = {
  id: string
  property_id: string
  title: string
  area: string
  unit: string
  details: string
  maps_url: string
  lat: string
  lng: string
  /** The link the pin was read from, or "device" when it came from the agent's location. */
  pin_for: string
  listing_url: string
  meeting_point: string
  parking: string
  access_notes: string
  bring_id: boolean
  day: string
  time: string
  duration_min: string
  client_name: string
  client_phone: string
  client_type: 'buyer' | 'tenant'
  lang: Lang
  note: string
}

const AREAS = [
  'Downtown Dubai',
  'Business Bay',
  'Dubai Marina',
  'JBR',
  'Palm Jumeirah',
  'Dubai Hills Estate',
  'Jumeirah Village Circle',
  'Jumeirah Lake Towers',
  'DIFC',
  'City Walk',
  'Dubai Creek Harbour',
  'MBR City',
  'Sobha Hartland',
  'Emaar Beachfront',
  'Bluewaters',
  'Al Barsha',
  'Arabian Ranches',
  'Damac Hills',
  'Dubai South',
  'Meydan',
  'Al Furjan',
  'Town Square',
  'Jumeirah',
  'Mirdif',
  'Dubai Silicon Oasis',
  'Al Reem Island',
  'Yas Island',
  'Saadiyat Island',
  'Aljada',
  'Al Marjan Island',
]

const QUICK = {
  meeting_point: ['Main lobby', 'Building entrance', 'Security desk', 'Drop-off area', 'Sales centre'],
  parking: ['Visitor parking', 'Paid street parking', 'Valet', 'Mall parking'],
  access_notes: ['Register at security', 'Call me when you arrive'],
} as const

const DURATIONS = [15, 20, 30, 45, 60, 90, 120]

function timeOptions(): { value: string; label: string }[] {
  const options = []
  for (let minutes = 6 * 60; minutes < 24 * 60; minutes += 15) {
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    const value = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
    const label = `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
    options.push({ value, label })
  }
  return options
}
const TIMES = timeOptions()

type PinNote = 'none' | 'found' | 'device' | 'link-only' | 'not-a-link' | 'looking' | 'no-location'

export function ViewingForm({
  initial,
  properties,
  days,
  welcome = false,
}: {
  initial: ViewingValues
  properties: Property[]
  /** The next seven Dubai days, for one-tap picking. */
  days: { key: string; label: string }[]
  welcome?: boolean
}) {
  const editing = initial.id !== ''
  const [values, setValues] = useState(initial)
  const [state, action, pending] = useActionState<ViewingFormState, FormData>(saveViewing, {})
  const [pinNote, setPinNote] = useState<PinNote>(initial.lat && initial.lng ? 'found' : 'none')
  const [, startLookup] = useTransition()
  const lastLooked = useRef(initial.maps_url)
  // Decided once: opening or closing it later is up to the agent, not to what they type.
  const [extrasOpen] = useState(() => Boolean(initial.listing_url || initial.note))

  const set = <K extends keyof ViewingValues>(key: K, value: ViewingValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }))

  function fillFromProperty(property: Property) {
    setValues((current) => ({
      ...current,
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
    }))
    lastLooked.current = property.maps_url
    setPinNote(property.lat != null && property.lng != null ? 'found' : 'none')
  }

  function lookUpPin(text: string) {
    const input = text.trim()
    if (input === lastLooked.current) return
    lastLooked.current = input
    if (!input) {
      setValues((current) => ({ ...current, lat: '', lng: '', pin_for: '' }))
      setPinNote('none')
      return
    }
    // The old pin belongs to the old link: drop it until the new one is read.
    setValues((current) => ({ ...current, lat: '', lng: '', pin_for: '' }))
    setPinNote('looking')
    startLookup(async () => {
      try {
        const result = await findPin(input)
        if (lastLooked.current !== input) return
        if (result.pin) {
          setValues((current) => ({ ...current, lat: String(result.pin!.lat), lng: String(result.pin!.lng), pin_for: input }))
          setPinNote('found')
        } else {
          setValues((current) => ({ ...current, lat: '', lng: '', pin_for: '' }))
          setPinNote(result.isLink ? 'link-only' : 'not-a-link')
        }
      } catch {
        setPinNote('link-only')
      }
    })
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setPinNote('no-location')
      return
    }
    setPinNote('looking')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setValues((current) => ({
          ...current,
          lat: position.coords.latitude.toFixed(6),
          lng: position.coords.longitude.toFixed(6),
          pin_for: 'device',
        }))
        setPinNote('device')
      },
      () => setPinNote('no-location'),
      { enableHighAccuracy: true, timeout: 10_000 },
    )
  }

  function addPhrase(key: keyof typeof QUICK, phrase: string) {
    setValues((current) => {
      const existing = current[key].trim()
      if (existing.toLowerCase().includes(phrase.toLowerCase())) return current
      return { ...current, [key]: existing ? `${existing}. ${phrase}` : phrase }
    })
  }

  const lat = Number.parseFloat(values.lat)
  const lng = Number.parseFloat(values.lng)
  const hasPin = Number.isFinite(lat) && Number.isFinite(lng)
  const dayIsListed = days.some((day) => day.key === values.day)

  return (
    <form action={action} className="grid grid-cols-1 gap-8 pt-6">
      <input type="hidden" name="id" value={values.id} />
      <input type="hidden" name="property_id" value={values.property_id} />
      <input type="hidden" name="lat" value={values.lat} />
      <input type="hidden" name="lng" value={values.lng} />
      <input type="hidden" name="pin_for" value={values.pin_for} />
      <input type="hidden" name="client_type" value={values.client_type} />
      <input type="hidden" name="lang" value={values.lang} />

      {welcome && (
        <p className="notice" data-kind="good">
          You&apos;re in. Add your first viewing and send the link.
        </p>
      )}

      {/* ---------------------------------------------------------- property */}
      <section className="grid grid-cols-1 gap-4">
        <h2 className="text-[21px] leading-tight font-extrabold tracking-[-0.01em]">Property</h2>
        {properties.length > 0 && !editing && (
          <div>
            <p className="field-label">Shown before</p>
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
              {properties.slice(0, 12).map((property) => (
                <button
                  key={property.id}
                  type="button"
                  className="pick"
                  aria-pressed={values.property_id === property.id}
                  onClick={() => fillFromProperty(property)}
                >
                  {[property.title, property.unit].filter(Boolean).join(', ')}
                </button>
              ))}
            </div>
          </div>
        )}
        <div>
          <label className="field-label" htmlFor="title">
            Building or project
          </label>
          <input
            id="title"
            name="title"
            className="field"
            maxLength={120}
            placeholder="Burj Vista Tower 1"
            value={values.title}
            onChange={(event) => {
              set('title', event.target.value)
              if (values.property_id && !editing) set('property_id', '')
            }}
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label" htmlFor="unit">
              Unit
            </label>
            <input
              id="unit"
              name="unit"
              className="field"
              maxLength={40}
              placeholder="Apt 2304"
              value={values.unit}
              onChange={(event) => {
                set('unit', event.target.value)
                if (values.property_id && !editing) set('property_id', '')
              }}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="area">
              Area
            </label>
            <input
              id="area"
              name="area"
              className="field"
              maxLength={80}
              list="areas"
              placeholder="Downtown Dubai"
              value={values.area}
              onChange={(event) => set('area', event.target.value)}
            />
            <datalist id="areas">
              {AREAS.map((area) => (
                <option key={area} value={area} />
              ))}
            </datalist>
          </div>
        </div>
        <div>
          <label className="field-label" htmlFor="details">
            One line the client will recognise
          </label>
          <input
            id="details"
            name="details"
            className="field"
            maxLength={120}
            placeholder="2 bed, Burj Khalifa view"
            value={values.details}
            onChange={(event) => set('details', event.target.value)}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="maps_url">
            Google Maps link
          </label>
          <input
            id="maps_url"
            name="maps_url"
            className="field"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            maxLength={600}
            placeholder="Paste the pin you would share on WhatsApp"
            value={values.maps_url}
            onChange={(event) => set('maps_url', event.target.value)}
            onBlur={(event) => lookUpPin(event.target.value)}
            onPaste={(event) => lookUpPin(event.clipboardData.getData('text'))}
          />
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            <button type="button" className="link inline-flex items-center gap-1.5 text-[15px]" onClick={useMyLocation}>
              <Locate size={17} />
              I&apos;m at the property, use my location
            </button>
          </div>
          <p className="field-hint" aria-live="polite">
            {pinNote === 'none' && 'Without a pin, clients get directions by the building name.'}
            {pinNote === 'looking' && 'Finding the pin'}
            {pinNote === 'found' && 'Pin found. Clients get one-tap directions to this exact spot.'}
            {pinNote === 'device' && 'Pin set to where you are standing now.'}
            {pinNote === 'link-only' && "Couldn't read a pin from that link. Clients will still get the link itself."}
            {pinNote === 'not-a-link' && "That doesn't look like a map link. Paste it straight from Google Maps."}
            {pinNote === 'no-location' && "Couldn't get your location. Allow location access, or paste a map link."}
          </p>
          {hasPin && (
            <div className="mt-3">
              <StaticMap lat={lat} lng={lng} credit="© OpenStreetMap contributors" />
            </div>
          )}
        </div>
      </section>

      {/* -------------------------------------------------------------- when */}
      <section className="grid grid-cols-1 gap-4 border-t border-line pt-7">
        <h2 className="text-[21px] leading-tight font-extrabold tracking-[-0.01em]">When</h2>
        <div>
          <p className="field-label">Day</p>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {days.map((day) => (
              <button
                key={day.key}
                type="button"
                className="pick"
                aria-pressed={values.day === day.key}
                onClick={() => set('day', day.key)}
              >
                {day.label}
              </button>
            ))}
          </div>
          <label className="mt-3 block text-[15px] font-medium text-slate" htmlFor="day">
            {dayIsListed ? 'Or another date' : 'Date'}
          </label>
          <input
            id="day"
            name="day"
            type="date"
            className="field mt-1.5"
            value={values.day}
            onChange={(event) => set('day', event.target.value)}
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label" htmlFor="time">
              Time
            </label>
            <select id="time" name="time" className="field" value={values.time} onChange={(event) => set('time', event.target.value)}>
              {!TIMES.some((option) => option.value === values.time) && <option value={values.time}>{values.time}</option>}
              {TIMES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="duration_min">
              Length
            </label>
            <select
              id="duration_min"
              name="duration_min"
              className="field"
              value={values.duration_min}
              onChange={(event) => set('duration_min', event.target.value)}
            >
              {DURATIONS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} min
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ client */}
      <section className="grid grid-cols-1 gap-4 border-t border-line pt-7">
        <h2 className="text-[21px] leading-tight font-extrabold tracking-[-0.01em]">Client</h2>
        <div>
          <label className="field-label" htmlFor="client_name">
            Name
          </label>
          <input
            id="client_name"
            name="client_name"
            className="field"
            maxLength={80}
            autoComplete="off"
            value={values.client_name}
            onChange={(event) => set('client_name', event.target.value)}
            required
          />
        </div>
        <div>
          <label className="field-label" htmlFor="client_phone">
            WhatsApp number
          </label>
          <input
            id="client_phone"
            name="client_phone"
            type="tel"
            inputMode="tel"
            className="field"
            maxLength={24}
            autoComplete="off"
            placeholder="050 123 4567 or +44 7700 900123"
            value={values.client_phone}
            onChange={(event) => set('client_phone', event.target.value)}
          />
          <p className="field-hint">Optional. With it, the link opens straight in your chat with them.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p className="field-label">Looking to</p>
            <div className="flex gap-2">
              {(['buyer', 'tenant'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  className="pick"
                  aria-pressed={values.client_type === type}
                  onClick={() => set('client_type', type)}
                >
                  {type === 'buyer' ? 'Buy' : 'Rent'}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="field-label">Their language</p>
            <div className="flex gap-2">
              {LANGS.map((code) => (
                <button
                  key={code}
                  type="button"
                  className="pick"
                  aria-pressed={values.lang === code}
                  onClick={() => set('lang', code)}
                  style={code === 'en' ? undefined : { fontFamily: 'system-ui, sans-serif' }}
                >
                  {LANG_NAMES[code]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------- on arrival */}
      <section className="grid grid-cols-1 gap-5 border-t border-line pt-7">
        <div>
          <h2 className="text-[21px] leading-tight font-extrabold tracking-[-0.01em]">On arrival</h2>
          <p className="mt-1 text-[15px] text-slate">
            What stops the &ldquo;where are you?&rdquo; calls. Saved with the property for next time.
          </p>
        </div>
        {(
          [
            ['meeting_point', 'Meeting point', 'Tower 1 lobby, by the concierge'],
            ['parking', 'Parking', 'Visitor parking on P1, entrance on the boulevard side'],
            ['access_notes', 'Getting in', 'Tell security you are viewing 2304 with me'],
          ] as const
        ).map(([key, label, example]) => (
          <div key={key}>
            <label className="field-label" htmlFor={key}>
              {label}
            </label>
            <input
              id={key}
              name={key}
              className="field"
              maxLength={300}
              placeholder={example}
              value={values[key]}
              onChange={(event) => set(key, event.target.value)}
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {QUICK[key].map((phrase) => (
                <button key={phrase} type="button" className="pick !min-h-9 !text-[14px]" onClick={() => addPhrase(key, phrase)}>
                  {phrase}
                </button>
              ))}
            </div>
          </div>
        ))}
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            name="bring_id"
            className="mt-1 size-6 shrink-0 accent-[#0a5fb4]"
            checked={values.bring_id}
            onChange={(event) => set('bring_id', event.target.checked)}
          />
          <span>
            <span className="block text-[17px] font-bold">Ask them to bring Emirates ID or passport</span>
            <span className="block text-[15px] text-slate">For buildings where security registers visitors.</span>
          </span>
        </label>
      </section>

      {/* ------------------------------------------------------------ extras */}
      <details open={extrasOpen} className="border-t border-line pt-6">
        <summary className="link cursor-pointer text-[17px]">Add a listing link or a note</summary>
        <div className="mt-4 grid grid-cols-1 gap-4">
          <div>
            <label className="field-label" htmlFor="listing_url">
              Listing link
            </label>
            <input
              id="listing_url"
              name="listing_url"
              className="field"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              maxLength={600}
              placeholder="https://"
              value={values.listing_url}
              onChange={(event) => set('listing_url', event.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="note">
              Note to the client
            </label>
            <textarea
              id="note"
              name="note"
              className="field"
              maxLength={500}
              rows={2}
              placeholder="The tenant is home, so please be on time."
              value={values.note}
              onChange={(event) => set('note', event.target.value)}
            />
          </div>
        </div>
      </details>

      {state.error && (
        <p className="notice" role="alert">
          {state.error}
        </p>
      )}

      <div className="sticky bottom-0 -mx-4 flex items-center gap-4 border-t border-line bg-canvas/90 px-4 py-3 backdrop-blur">
        <button type="submit" className="btn btn-sign flex-1" disabled={pending}>
          {pending ? 'Saving' : editing ? 'Save changes' : 'Save and get the link'}
        </button>
        <Link href={editing ? `/viewings/${values.id}` : '/dashboard'} className="link text-[15px]">
          Cancel
        </Link>
      </div>
    </form>
  )
}
