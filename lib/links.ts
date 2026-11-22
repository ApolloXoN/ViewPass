import { APP_NAME, type Lang } from './config'
import { firstName, formatDay, formatTime, relativeDay } from './format'
import { passWords } from './i18n'

// WhatsApp, phone and calendar links, and the ready-made messages that go with them.

export function whatsappUrl(phoneDigits: string, text: string): string {
  const query = `text=${encodeURIComponent(text)}`
  return phoneDigits ? `https://wa.me/${phoneDigits}?${query}` : `https://wa.me/?${query}`
}

export function telUrl(phoneDigits: string): string {
  return `tel:+${phoneDigits}`
}

type MessageInput = {
  lang: Lang
  clientName: string
  agentName: string
  brokerage: string
  propertyTitle: string
  startsAt: string
  link: string
}

// The date is always written out: the client may read the message a day
// later, when "tomorrow" would point at the wrong day.
function when(input: MessageInput, now: Date): string {
  const words = passWords(input.lang)
  const day = formatDay(input.startsAt, input.lang)
  const relative = relativeDay(input.startsAt, now, words, input.lang)
  const comma = input.lang === 'ar' ? '، ' : ', '
  const dayText = relative === day ? day : `${relative}${comma}${day}`
  const time = formatTime(input.startsAt, input.lang)
  if (input.lang === 'ar') return `${dayText} الساعة ${time}`
  if (input.lang === 'ru') return `${dayText} в ${time}`
  return `${dayText} at ${time}`
}

/** The agent's first message to the client, in the client's language. */
export function inviteMessage(input: MessageInput, now: Date): string {
  const client = firstName(input.clientName)
  const signature = [input.agentName, input.brokerage].filter(Boolean).join(', ')
  const whenText = when({ ...input }, now)
  if (input.lang === 'ar') {
    return [
      `مرحباً ${client}، تم حجز موعد المعاينة:`,
      `*${input.propertyTitle}*`,
      whenText,
      '',
      'الاتجاهات والمواقف ونقطة اللقاء في هذا الرابط. يرجى الضغط على «تأكيد الحضور»:',
      input.link,
      '',
      signature,
    ].join('\n')
  }
  if (input.lang === 'ru') {
    return [
      `Здравствуйте, ${client}! Просмотр назначен:`,
      `*${input.propertyTitle}*`,
      whenText,
      '',
      'Маршрут, парковка и место встречи по ссылке. Пожалуйста, нажмите «Подтвердить»:',
      input.link,
      '',
      signature,
    ].join('\n')
  }
  return [
    `Hi ${client}, your viewing is booked:`,
    `*${input.propertyTitle}*`,
    whenText,
    '',
    'Directions, parking and the meeting point are on this link. Please tap Confirm:',
    input.link,
    '',
    signature,
  ].join('\n')
}

/** A nudge the agent sends before the viewing. */
export function reminderMessage(input: MessageInput, now: Date): string {
  const client = firstName(input.clientName)
  const whenText = when(input, now)
  if (input.lang === 'ar') {
    return `مرحباً ${client}، تذكير بموعد المعاينة: ${input.propertyTitle}، ${whenText}.\nالاتجاهات ونقطة اللقاء: ${input.link}`
  }
  if (input.lang === 'ru') {
    return `Здравствуйте, ${client}! Напоминаю о просмотре: ${input.propertyTitle}, ${whenText}.\nМаршрут и место встречи: ${input.link}`
  }
  return `Hi ${client}, a reminder of your viewing: ${input.propertyTitle}, ${whenText}.\nDirections and meeting point: ${input.link}`
}

/** The agent's message after changing the time. */
export function newTimeMessage(input: MessageInput, now: Date): string {
  const client = firstName(input.clientName)
  const whenText = when(input, now)
  if (input.lang === 'ar') {
    return `مرحباً ${client}، الموعد الجديد للمعاينة: ${input.propertyTitle}، ${whenText}.\nيرجى التأكيد من هنا: ${input.link}`
  }
  if (input.lang === 'ru') {
    return `Здравствуйте, ${client}! Новое время просмотра: ${input.propertyTitle}, ${whenText}.\nПожалуйста, подтвердите по ссылке: ${input.link}`
  }
  return `Hi ${client}, the new time for your viewing: ${input.propertyTitle}, ${whenText}.\nPlease confirm here: ${input.link}`
}

/** The agent's message after cancelling the viewing. */
export function cancelMessage(input: MessageInput, now: Date): string {
  const client = firstName(input.clientName)
  const whenText = when(input, now)
  if (input.lang === 'ar') {
    return `مرحباً ${client}، نعتذر، تم إلغاء موعد المعاينة: ${input.propertyTitle}، ${whenText}.\nيمكنك الرد هنا لنحدد موعداً آخر.`
  }
  if (input.lang === 'ru') {
    return `Здравствуйте, ${client}! К сожалению, просмотр отменён: ${input.propertyTitle}, ${whenText}.\nОтветьте здесь, и мы подберём другое время.`
  }
  return `Hi ${client}, I'm sorry, your viewing is cancelled: ${input.propertyTitle}, ${whenText}.\nReply here and we'll find another time.`
}

export type ClientAction = 'confirm' | 'reschedule' | 'late' | 'arrived' | 'cancel' | 'general'

/** What the client sends the agent on WhatsApp after acting on the pass. */
export function clientMessage(
  action: ClientAction,
  lang: Lang,
  info: { propertyTitle: string; startsAt: string; detail?: string; minutes?: number; meetingPoint?: string },
): string {
  const day = formatDay(info.startsAt, lang)
  const time = formatTime(info.startsAt, lang)
  const what =
    lang === 'ar'
      ? `معاينة ${info.propertyTitle} (${day}، ${time})`
      : lang === 'ru'
        ? `просмотр ${info.propertyTitle} (${day}, ${time})`
        : `the ${info.propertyTitle} viewing (${day}, ${time})`
  const detail = info.detail?.trim()

  if (lang === 'ar') {
    switch (action) {
      case 'confirm':
        return `تم تأكيد حضوري: ${what}.`
      case 'reschedule':
        return `أود تغيير موعد ${what}.${detail ? ` الوقت المناسب لي: ${detail}` : ''}`
      case 'late':
        return `سأتأخر نحو ${info.minutes} دقيقة عن ${what}.`
      case 'arrived':
        return `وصلت إلى ${info.meetingPoint || info.propertyTitle}.`
      case 'cancel':
        return `أعتذر، لن أتمكن من حضور ${what}.${detail ? ` ${detail}` : ''}`
      default:
        return `مرحباً، بخصوص ${what}: `
    }
  }
  if (lang === 'ru') {
    switch (action) {
      case 'confirm':
        return `Подтверждаю ${what}.`
      case 'reschedule':
        return `Прошу перенести ${what}.${detail ? ` Мне удобно: ${detail}` : ''}`
      case 'late':
        return `Опаздываю примерно на ${info.minutes} мин: ${what}.`
      case 'arrived':
        return `Я на месте: ${info.meetingPoint || info.propertyTitle}.`
      case 'cancel':
        return `К сожалению, не смогу прийти на ${what}.${detail ? ` ${detail}` : ''}`
      default:
        return `Здравствуйте! По поводу: ${what}. `
    }
  }
  switch (action) {
    case 'confirm':
      return `Confirmed for ${what}. See you there.`
    case 'reschedule':
      return `Could we move ${what}?${detail ? ` This suits me better: ${detail}` : ''}`
    case 'late':
      return `I'm running about ${info.minutes} min late for ${what}.`
    case 'arrived':
      return `I've arrived at ${info.meetingPoint || info.propertyTitle}.`
    case 'cancel':
      return `Sorry, I can't make ${what}.${detail ? ` ${detail}` : ''}`
    default:
      return `Hi, about ${what}: `
  }
}

// ---- Calendar ------------------------------------------------------------

type CalendarEvent = {
  token: string
  title: string
  location: string
  description: string
  startsAt: string
  durationMin: number
}

function stamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
}

export function googleCalendarUrl(event: CalendarEvent): string {
  const start = new Date(event.startsAt)
  const end = new Date(start.getTime() + event.durationMin * 60000)
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${stamp(start)}/${stamp(end)}`,
    details: event.description,
    location: event.location,
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

function icsText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1')
}

// Calendar files allow 75 bytes per line; longer lines continue on the next
// line after a space (RFC 5545). Splits between characters, never inside one.
function fold(line: string): string {
  const encoder = new TextEncoder()
  if (encoder.encode(line).length <= 75) return line
  const parts: string[] = []
  let current = ''
  let size = 0
  for (const char of line) {
    const bytes = encoder.encode(char).length
    const limit = parts.length === 0 ? 75 : 74 // continuation lines start with a space
    if (size + bytes > limit) {
      parts.push(current)
      current = ''
      size = 0
    }
    current += char
    size += bytes
  }
  parts.push(current)
  return parts.join('\r\n ')
}

/** A calendar file with alerts one day and one hour before. */
export function icsFile(event: CalendarEvent, createdAt: Date): string {
  const start = new Date(event.startsAt)
  const end = new Date(start.getTime() + event.durationMin * 60000)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${APP_NAME}//Viewing//EN`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event.token}@viewpass`,
    `DTSTAMP:${stamp(createdAt)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${icsText(event.title)}`,
    `LOCATION:${icsText(event.location)}`,
    `DESCRIPTION:${icsText(event.description)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsText(event.title)}`,
    'TRIGGER:-P1D',
    'END:VALARM',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsText(event.title)}`,
    'TRIGGER:-PT1H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.map(fold).join('\r\n') + '\r\n'
}
