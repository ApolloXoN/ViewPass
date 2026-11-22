import { DEFAULT_COUNTRY_CODE } from './config'

/**
 * Turns whatever an agent types into digits with a country code, the form
 * WhatsApp links need: "050 123 4567" and "+971 50 123 4567" both become
 * "971501234567". Numbers typed without a country code are read as UAE numbers.
 */
export function normalizePhone(raw: string): string {
  const text = (raw ?? '').trim()
  const digits = text.replace(/\D/g, '')
  if (!digits) return ''
  if (text.startsWith('+')) return digits
  if (digits.startsWith('00')) return digits.slice(2)
  // UAE mobile written locally: 05x xxx xxxx
  if (digits.length === 10 && digits.startsWith('05')) return DEFAULT_COUNTRY_CODE + digits.slice(1)
  // UAE landline written locally: 04 xxx xxxx
  if (digits.length === 9 && digits.startsWith('0')) return DEFAULT_COUNTRY_CODE + digits.slice(1)
  // UAE mobile without the leading zero: 5x xxx xxxx
  if (digits.length === 9 && digits.startsWith('5')) return DEFAULT_COUNTRY_CODE + digits
  return digits
}

/**
 * True when WhatsApp could not open this number: it still starts with 0 (a
 * foreign number typed without its country code, like "07700 900123") or it
 * is too short or too long to be a real number. Takes normalizePhone() output.
 */
export function needsCountryCode(digits: string): boolean {
  return digits !== '' && (digits.startsWith('0') || digits.length < 8 || digits.length > 15)
}

/** "+971 50 123 4567" and "+971 4 123 4567" for UAE numbers, "+447700900123" otherwise. */
export function prettyPhone(digits: string): string {
  if (!digits) return ''
  const mobile = digits.match(/^971(5\d)(\d{3})(\d{4})$/)
  if (mobile) return `+971 ${mobile[1]} ${mobile[2]} ${mobile[3]}`
  const landline = digits.match(/^971([2-9])(\d{3})(\d{4})$/)
  if (landline) return `+971 ${landline[1]} ${landline[2]} ${landline[3]}`
  return `+${digits}`
}
