// Directions without a maps account: links that open the client's own
// navigation app, and a small map picture built from OpenStreetMap tiles.

export type Place = {
  title: string
  area: string
  maps_url: string
  lat: number | null
  lng: number | null
}

export type LatLng = { lat: number; lng: number }

function validLatLng(lat: number, lng: number): LatLng | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  if (lat === 0 && lng === 0) return null
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) }
}

// A stray "%" in pasted text makes decodeURIComponent throw; read the text as it is then.
function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

/**
 * Reads a pin out of pasted text: a Google Maps or Apple Maps link, a
 * WhatsApp location link, or plain "25.1972, 55.2744".
 */
export function parseLatLng(text: string): LatLng | null {
  const input = safeDecode((text ?? '').trim().replace(/\+/g, ' '))
  const patterns = [
    /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/, // the place's own pin in a Google Maps link
    /[?&](?:q|query|ll|sll|daddr|destination|center|loc)=(?:loc:)?\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/,
    /@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/, // the map's centre in a Google Maps link
    /^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/,
  ]
  for (const pattern of patterns) {
    const match = input.match(pattern)
    if (match) {
      const found = validLatLng(Number(match[1]), Number(match[2]))
      if (found) return found
    }
  }
  return null
}

const SHORT_LINK_HOSTS = new Set(['maps.app.goo.gl', 'goo.gl', 'g.co', 'share.google'])
const MAP_HOSTS = new Set([
  ...SHORT_LINK_HOSTS,
  'www.google.com',
  'google.com',
  'maps.google.com',
  'www.google.ae',
  'google.ae',
  'maps.apple.com',
  'maps.apple',
])

export function isMapLink(text: string): boolean {
  try {
    const url = new URL(text.trim())
    return url.protocol === 'https:' && MAP_HOSTS.has(url.hostname.toLowerCase())
  } catch {
    return false
  }
}

/**
 * Finds the pin behind a pasted link. Short Google links ("maps.app.goo.gl/…")
 * only reveal their coordinates when followed, so this follows them, a few
 * steps at most and only between known map hosts.
 */
export async function resolvePin(text: string): Promise<LatLng | null> {
  const direct = parseLatLng(text)
  if (direct) return direct
  if (!isMapLink(text)) return null

  let current = text.trim()
  for (let step = 0; step < 4; step++) {
    const host = new URL(current).hostname.toLowerCase()
    if (!SHORT_LINK_HOSTS.has(host)) return null
    let res: Response
    try {
      res = await fetch(current, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(3500),
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ViewPass link reader)' },
        cache: 'no-store',
      })
    } catch {
      return null
    }
    const next = res.headers.get('location')
    if (!next) return null
    const found = parseLatLng(next)
    if (found) return found
    let nextUrl: URL
    try {
      nextUrl = new URL(next, current)
    } catch {
      return null
    }
    if (nextUrl.protocol !== 'https:' || !MAP_HOSTS.has(nextUrl.hostname.toLowerCase())) return null
    current = nextUrl.toString()
  }
  return null
}

function searchText(place: Place): string {
  return [place.title, place.area, 'UAE'].filter(Boolean).join(', ')
}

/** Opens Google Maps with the route already set. */
export function googleMapsUrl(place: Place): string {
  if (place.lat != null && place.lng != null) {
    return `https://www.google.com/maps/dir/?api=1&destination=${place.lat}%2C${place.lng}`
  }
  if (place.maps_url) return place.maps_url
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(searchText(place))}`
}

/** Opens Waze with navigation started. */
export function wazeUrl(place: Place): string {
  if (place.lat != null && place.lng != null) {
    return `https://waze.com/ul?ll=${place.lat}%2C${place.lng}&navigate=yes`
  }
  return `https://waze.com/ul?q=${encodeURIComponent(searchText(place))}&navigate=yes`
}

// ---- Map picture ---------------------------------------------------------

const TILE = 256

export type MapTiles = {
  tiles: { src: string; left: number; top: number }[]
  /** Where the pin sits inside the tile grid, in pixels. */
  pinX: number
  pinY: number
  width: number
  height: number
}

/**
 * A 3 x 2 grid of map tiles with the pin somewhere near the middle. The page
 * shifts the grid so the pin lands in the centre of the frame.
 */
export function mapTiles(lat: number, lng: number, zoom = 16): MapTiles {
  const n = 2 ** zoom
  const x = ((lng + 180) / 360) * n
  const latRad = (lat * Math.PI) / 180
  const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  const tileX = Math.floor(x)
  const tileY = Math.floor(y)
  const offsetY = (y - tileY) * TILE
  // Two rows: the pin's row plus whichever neighbour is closer to the pin.
  const firstRow = offsetY < TILE / 2 ? tileY - 1 : tileY
  const tiles = []
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const tx = (((tileX - 1 + col) % n) + n) % n
      const ty = firstRow + row
      if (ty < 0 || ty >= n) continue
      tiles.push({
        src: `https://tile.openstreetmap.org/${zoom}/${tx}/${ty}.png`,
        left: col * TILE,
        top: row * TILE,
      })
    }
  }
  return {
    tiles,
    pinX: TILE + (x - tileX) * TILE,
    pinY: (tileY - firstRow) * TILE + offsetY,
    width: TILE * 3,
    height: TILE * 2,
  }
}
