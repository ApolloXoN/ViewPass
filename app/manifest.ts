import type { MetadataRoute } from 'next'
import { APP_NAME } from '@/lib/config'

// Lets agents add ViewPass to their phone's home screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    description: 'One link for every property viewing.',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#efe7d6',
    theme_color: '#efe7d6',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
