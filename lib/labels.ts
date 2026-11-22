import { formatDay, formatTime } from './format'
import type { Rating, Status, Viewing, ViewingEvent } from './types'

// The agent-side words for what state a viewing is in.

export function statusLabel(viewing: Pick<Viewing, 'status' | 'cancelled_by'>): string {
  switch (viewing.status) {
    case 'scheduled':
      return 'Awaiting reply'
    case 'confirmed':
      return 'Confirmed'
    case 'reschedule_requested':
      return 'Wants another time'
    case 'cancelled':
      return viewing.cancelled_by === 'client' ? 'Client cancelled' : 'Cancelled'
    case 'completed':
      return 'Done'
    case 'no_show':
      return 'No-show'
  }
}

export const RATING_LABEL: Record<Rating, string> = {
  interested: 'Interested',
  maybe: 'Maybe',
  not_interested: 'Not for them',
}

export function isOpen(status: Status): boolean {
  return status === 'scheduled' || status === 'confirmed' || status === 'reschedule_requested'
}

/** One line of the activity log, written from the agent's point of view. */
export function eventText(event: ViewingEvent, client: string): { text: string; detail?: string } {
  const who = event.actor === 'client' ? client : 'You'
  switch (event.type) {
    case 'created':
      return { text: 'You created the viewing' }
    case 'opened':
      return { text: `${client} opened the link` }
    case 'confirmed':
      return { text: `${client} confirmed` }
    case 'reschedule_requested':
      return { text: `${client} asked for another time`, detail: event.detail }
    case 'late':
      return { text: `${client} is running about ${event.detail} min late` }
    case 'arrived':
      return { text: `${client} arrived` }
    case 'cancelled':
      return { text: `${who} cancelled`, detail: event.detail }
    case 'feedback': {
      const [rating, ...rest] = event.detail.split(': ')
      const label = RATING_LABEL[rating as Rating] ?? rating
      return { text: `${client} left feedback: ${label}`, detail: rest.join(': ') }
    }
    case 'time_changed':
      return { text: `You moved it to ${formatDay(event.detail)}, ${formatTime(event.detail)}` }
    case 'marked_confirmed':
      return { text: 'You marked it confirmed' }
    case 'reopened':
      return { text: 'You reopened it' }
    case 'completed':
      return { text: 'You marked it done' }
    case 'no_show':
      return { text: 'You marked a no-show' }
    default:
      return { text: event.type }
  }
}
