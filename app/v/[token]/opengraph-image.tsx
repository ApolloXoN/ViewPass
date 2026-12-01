import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { rpc } from '@/lib/api'
import { APP_NAME } from '@/lib/config'
import { formatDayLong, formatTime } from '@/lib/format'
import type { PublicViewing } from '@/lib/types'

// The picture WhatsApp shows next to the link: the pass, with the time and place.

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
  const state = active || !viewing ? '#0a5fb4' : '#5f6b7a'
  const day = viewing ? formatDayLong(viewing.starts_at, 'en') : APP_NAME
  const time = viewing ? formatTime(viewing.starts_at, 'en') : ''
  const title = clip(viewing ? viewing.property.title : 'One link for every property viewing', 38)
  const sub = clip(viewing ? [viewing.property.unit, viewing.property.area].filter(Boolean).join(', ') : '', 46)

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          background: '#f3f6fa',
          padding: '34px 40px',
          fontFamily: 'Overpass',
        }}
      >
        {/* The ticket: a coloured half with the time, a white half with the place. */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            position: 'relative',
            borderRadius: 46,
            overflow: 'hidden',
            boxShadow: '0 22px 40px -22px rgba(14, 33, 56, 0.45)',
          }}
        >
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              position: 'relative',
              background: state,
              color: '#ffffff',
              padding: '0 60px 6px',
            }}
          >
            <div style={{ display: 'flex', fontSize: 48, fontWeight: 600 }}>{day}</div>
            {time ? (
              <div style={{ display: 'flex', fontSize: 190, fontWeight: 800, letterSpacing: -6, lineHeight: 1, marginTop: 8 }}>
                {time}
              </div>
            ) : null}
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              background: '#ffffff',
              color: '#0e2138',
              padding: '34px 60px 36px',
              borderTop: '5px dashed #c2cddb',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 96,
                height: 96,
                borderRadius: 24,
                background: state,
                marginRight: 30,
                flexShrink: 0,
              }}
            >
              <svg width="58" height="58" viewBox="0 0 24 24">
                <path
                  d="M6 18 18 6M8.5 6H18v9.5"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
              <div style={{ display: 'flex', fontSize: title.length > 26 ? 46 : 60, fontWeight: 800, lineHeight: 1.1 }}>{title}</div>
              {sub ? (
                <div style={{ display: 'flex', fontSize: 36, fontWeight: 600, color: '#55647a', marginTop: 6 }}>{sub}</div>
              ) : null}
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

function clip(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}
