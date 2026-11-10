import { TIME_ZONE, TIME_ZONE_OFFSET, type Lang } from './config'

// All times are shown in Dubai time, whatever the phone's own time zone is.

const LOCALE: Record<Lang, string> = { en: 'en-GB', ar: 'ar-AE', ru: 'ru-RU' }

/** "4:00 PM" (English and Arabic use the 12-hour clock, Russian the 24-hour clock). */
export function formatTime(iso: string | Date, lang: Lang = 'en'): string {
  const locale = lang === 'en' ? 'en-US' : LOCALE[lang]
  return new Intl.DateTimeFormat(locale, {
    timeZone: TIME_ZONE,
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))
}

/** "Tue 10 Nov" */
export function formatDay(iso: string | Date, lang: Lang = 'en'): string {
  return new Intl.DateTimeFormat(LOCALE[lang], {
    timeZone: TIME_ZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(iso))
}

/** "Tuesday 10 November" */
export function formatDayLong(iso: string | Date, lang: Lang = 'en'): string {
  return new Intl.DateTimeFormat(LOCALE[lang], {
    timeZone: TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(iso))
}

/** "45 minutes", with the right plural in each language. */
export function formatMinutes(minutes: number, lang: Lang = 'en', display: 'long' | 'short' = 'long'): string {
  // Phones and servers disagree on the short English form ("min" or "mins"), so it is fixed here.
  if (lang === 'en' && display === 'short') return `${minutes} min`
  return new Intl.NumberFormat(LOCALE[lang], {
    style: 'unit',
    unit: 'minute',
    unitDisplay: display,
  }).format(minutes)
}

/** The Dubai calendar day as "2026-11-10". */
export function dayKey(iso: string | Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso))
}

/** The Dubai clock time as "16:00". */
export function timeKey(iso: string | Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso))
}

/** A Dubai date and time from the form, as an exact instant. */
export function toInstant(day: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time)) return null
  const date = new Date(`${day}T${time}:00${TIME_ZONE_OFFSET}`)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

/** The Dubai day `offset` days after the day of `from`. */
export function addDays(from: Date, offset: number): string {
  const [y, m, d] = dayKey(from).split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10)
}

/** "Today", "Tomorrow", or "Tue 10 Nov". */
export function relativeDay(iso: string | Date, now: Date, words: { today: string; tomorrow: string }, lang: Lang = 'en'): string {
  const key = dayKey(iso)
  if (key === dayKey(now)) return words.today
  if (key === addDays(now, 1)) return words.tomorrow
  return formatDay(iso, lang)
}

/** "in 2 hours", "10 minutes ago". Picks the unit a person would use. */
export function relativeTime(target: Date, now: Date, lang: Lang = 'en'): string {
  const locale = lang === 'ar' ? 'ar-u-nu-latn' : lang
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'always' })
  const minutes = Math.round((target.getTime() - now.getTime()) / 60000)
  const abs = Math.abs(minutes)
  if (abs < 90) return rtf.format(minutes, 'minute')
  if (abs < 36 * 60) return rtf.format(Math.round(minutes / 60), 'hour')
  return rtf.format(Math.round(minutes / (60 * 24)), 'day')
}

export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? ''
}

export function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  const letters = parts.length > 1 ? [parts[0][0], parts[parts.length - 1][0]] : [parts[0]?.[0] ?? '?']
  return letters.join('').toUpperCase()
}
