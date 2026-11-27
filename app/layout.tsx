import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Suspense } from 'react'
import { MarketplaceChat } from '@/components/marketplace-chat'
import { RouteProgress } from '@/components/route-progress'
import './globals.css'

export const metadata: Metadata = {
  title: {
    default: 'RE:GEAR | Better Tech. Better Value.',
    template: '%s | RE:GEAR',
  },
  description: 'Discover quality pre-owned gadgets from trusted sellers in Bengaluru. Better tech, better value with RE:GEAR.',
  applicationName: 'RE:GEAR',
  generator: 'v0.app',
  icons: {
    icon: [
      { url: '/icon-light-32x32.png', media: '(prefers-color-scheme: light)' },
      { url: '/icon-dark-32x32.png', media: '(prefers-color-scheme: dark)' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#ffffff',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" data-scroll-behavior="smooth">
      <body className="antialiased">
        <Suspense fallback={null}>
          <RouteProgress />
        </Suspense>
        {children}
        <MarketplaceChat />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
