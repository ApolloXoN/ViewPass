// One place to rename the product or move it to another time zone.
export const APP_NAME = 'ViewPass'
export const TIME_ZONE = 'Asia/Dubai'
export const TIME_ZONE_OFFSET = '+04:00' // the UAE has no daylight saving
export const DEFAULT_COUNTRY_CODE = '971'

export const LANGS = ['en', 'ar', 'ru'] as const
export type Lang = (typeof LANGS)[number]
export const LANG_NAMES: Record<Lang, string> = { en: 'English', ar: 'العربية', ru: 'Русский' }

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANGS as readonly string[]).includes(value)
}
