import { mapTiles } from '@/lib/maps'

const OSM_COPYRIGHT = 'https://www.openstreetmap.org/copyright'

// A map picture made of six OpenStreetMap tiles, shifted so the pin sits in
// the centre of the frame. No map library and no API key. With `href`, a tap
// on the map opens directions; the credit stays its own link on top.
export function StaticMap({
  lat,
  lng,
  credit,
  href,
  label,
}: {
  lat: number
  lng: number
  credit: string
  href?: string
  label?: string
}) {
  const map = mapTiles(lat, lng)
  return (
    <div className="relative h-[188px] overflow-hidden rounded-[16px] border border-line-strong bg-line" dir="ltr">
      <div
        className="absolute top-1/2 left-1/2"
        style={{ width: map.width, height: map.height, transform: `translate(${-map.pinX}px, ${-map.pinY}px)` }}
      >
        {map.tiles.map((tile) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={tile.src}
            src={tile.src}
            alt=""
            width={256}
            height={256}
            loading="lazy"
            decoding="async"
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute max-w-none select-none"
            style={{ left: tile.left, top: tile.top }}
          />
        ))}
      </div>
      <svg
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-full drop-shadow-[0_2px_2px_rgb(14_33_56/0.35)]"
        width="34"
        height="44"
        viewBox="0 0 34 44"
        aria-hidden="true"
      >
        <path d="M17 43S32 28.5 32 16.5a15 15 0 0 0-30 0C2 28.5 17 43 17 43Z" fill="#c8102e" stroke="#fff" strokeWidth="2.5" />
        <circle cx="17" cy="16.5" r="5.5" fill="#fff" />
      </svg>
      {href && (
        <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="absolute inset-0 rounded-[15px]" />
      )}
      <a
        href={OSM_COPYRIGHT}
        target="_blank"
        rel="noopener noreferrer"
        className="absolute right-0 bottom-0 z-10 rounded-tl-lg bg-surface/90 px-2 text-[11px] leading-[22px] font-medium text-navy hover:underline"
      >
        {credit}
      </a>
    </div>
  )
}
