import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { rpc } from '@/lib/api'
import { APP_NAME } from '@/lib/config'
import { formatDayLong, formatTime } from '@/lib/format'
import type { PublicViewing } from '@/lib/types'

// The picture WhatsApp shows next to the link: the sign, with the time and place.

export const alt = 'Viewing time and place'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const semibold = await readFile(join(process.cwd(), 'assets/fonts/overpass-latin-600-normal.woff'))
const extrabold = await readFile(join(process.cwd(), 'assets/fonts/overpass-latin-800-normal.woff'))

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const viewing = /^[A-Za-z0-9]{8,40}$/.test(token)
    ? await rpc<PublicViewing | null>('vp_get_viewing', { p_token: token }).catch(() => null)
    : null

  const active = viewing && viewing.status !== 'cancelled'
  const day = viewing ? formatDayLong(viewing.starts_at, 'en') : APP_NAME
  const time = viewing ? formatTime(viewing.starts_at, 'en') : ''
  const title = viewing ? viewing.property.title : 'One link for every property viewing'
  const sub = viewing ? [viewing.property.unit, viewing.property.area].filter(Boolean).join(', ') : ''

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          background: '#efe7d6',
          padding: 28,
          fontFamily: 'Overpass',
        }}
      >
        <div
          style={{
            flex: 1,
            display: 'flex',
            borderRadius: 44,
            background: active || !viewing ? '#0a5fb4' : '#5f6b7a',
            padding: 14,
          }}
        >
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              border: '5px solid #ffffff',
              borderRadius: 32,
              padding: '38px 48px 40px',
              color: '#ffffff',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', fontSize: 50, fontWeight: 600 }}>{day}</div>
              {time ? (
                <div style={{ display: 'flex', fontSize: 196, fontWeight: 800, letterSpacing: -6, lineHeight: 1, marginTop: 6 }}>
                  {time}
                </div>
              ) : null}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', height: 5, background: '#ffffff', marginBottom: 26 }} />
              <div style={{ display: 'flex', alignItems: 'flex-start' }}>
                <svg width="76" height="76" viewBox="0 0 24 24" style={{ marginRight: 22, marginTop: 2 }}>
                  <path
                    d="M6 18 18 6M8.5 6H18v9.5"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                  <div style={{ display: 'flex', fontSize: 64, fontWeight: 800, lineHeight: 1.1 }}>
                    {title.length > 44 ? `${title.slice(0, 43)}…` : title}
                  </div>
                  {sub ? (
                    <div style={{ display: 'flex', fontSize: 40, fontWeight: 600, marginTop: 6 }}>
                      {sub.length > 52 ? `${sub.slice(0, 51)}…` : sub}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Overpass', data: semibold, style: 'normal', weight: 600 },
        { name: 'Overpass', data: extrabold, style: 'normal', weight: 800 },
      ],
    },
  )
}
