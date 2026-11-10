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

/** "+971 50 123 4567" for UAE numbers, "+447700900123" otherwise. */
export function prettyPhone(digits: string): string {
  if (!digits) return ''
  const uae = digits.match(/^971(5\d)(\d{3})(\d{4})$/)
  if (uae) return `+971 ${uae[1]} ${uae[2]} ${uae[3]}`
  return `+${digits}`
}
