import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { APP_NAME } from '@/lib/config'
import { metadataOrigin } from '@/lib/origin'
import './globals.css'

const overpass = localFont({
  src: './fonts/overpass-latin-wght-normal.woff2',
  weight: '100 900',
  style: 'normal',
  display: 'swap',
  variable: '--font-overpass',
})

export const metadata: Metadata = {
  metadataBase: metadataOrigin(),
  title: { default: `${APP_NAME}: one link for every property viewing`, template: `%s | ${APP_NAME}` },
  description:
    'Send buyers and tenants one link with the time, the pin, parking and the meeting point. They confirm with one tap.',
  applicationName: APP_NAME,
}

export const viewport: Viewport = {
  themeColor: '#efe7d6',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${overpass.variable} antialiased`}>
      <body>{children}</body>
    </html>
  )
}
