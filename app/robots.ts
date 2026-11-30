
import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin/',
        '/my-listings/',
        '/my-rentals/',
        '/sign-in/',
        '/sign-up/',
        '/forgot-password/',
        '/reset-password/',
        '/api/',
      ],
    },
    sitemap: 'https://www.regearbay.com/sitemap.xml',
    host: 'https://www.regearbay.com',
  }
}
