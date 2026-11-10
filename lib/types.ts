import type { Lang } from './config'

export type Agent = {
  id: string
  full_name: string
  phone: string
  brokerage: string
  brn: string
  email: string
}

export type Property = {
  id: string
  title: string
  area: string
  unit: string
  details: string
  maps_url: string
  lat: number | null
  lng: number | null
  listing_url: string
  meeting_point: string
  parking: string
  access_notes: string
  bring_id: boolean
  archived: boolean
  updated_at: string
}

export type Status =
  | 'scheduled'
  | 'confirmed'
  | 'reschedule_requested'
  | 'cancelled'
  | 'completed'
  | 'no_show'

export type Rating = 'interested' | 'maybe' | 'not_interested'

export type ViewingEvent = {
  actor: 'agent' | 'client'
  type: string
  detail: string
  created_at: string
}

// What the agent sees.
export type Viewing = {
  id: string
  token: string
  property_id: string
  client_name: string
  client_phone: string
  client_type: 'buyer' | 'tenant'
  lang: Lang
  starts_at: string
  duration_min: number
  note: string
  status: Status
  confirmed_at: string | null
  reschedule_note: string
  late_minutes: number | null
  arrived_at: string | null
  cancelled_by: 'client' | 'agent' | null
  cancel_reason: string
  feedback_rating: Rating | null
  feedback_comment: string
  feedback_at: string | null
  first_opened_at: string | null
  last_opened_at: string | null
  open_count: number
  created_at: string
  property: Property
}

export type ViewingDetail = Viewing & { events: ViewingEvent[]; agent?: Agent }

// What the client link shows. No ids, no client phone.
export type PublicViewing = {
  token: string
  status: Status
  starts_at: string
  duration_min: number
  client_first_name: string
  client_type: 'buyer' | 'tenant'
  lang: Lang
  note: string
  late_minutes: number | null
  arrived_at: string | null
  cancelled_by: 'client' | 'agent' | null
  reschedule_note: string
  feedback_rating: Rating | null
  property: Pick<
    Property,
    | 'title'
    | 'area'
    | 'unit'
    | 'details'
    | 'maps_url'
    | 'lat'
    | 'lng'
    | 'listing_url'
    | 'meeting_point'
    | 'parking'
    | 'access_notes'
    | 'bring_id'
  >
  agent: { name: string; phone: string; brokerage: string; brn: string }
  siblings: { token: string; title: string; unit: string; starts_at: string; status: Status }[]
}
