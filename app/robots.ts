import type { MetadataRoute } from 'next'

// Viewing links and the agent area are private. Keep them out of search engines.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/v/', '/dashboard', '/viewings', '/profile', '/session-expired'] }],
  }
}
