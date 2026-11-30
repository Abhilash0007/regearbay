import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Suspense } from 'react'
import { MarketplaceChat } from '@/components/marketplace-chat'
import { RouteProgress } from '@/components/route-progress'
import './globals.css'

export const metadata: Metadata = {
    metadataBase: new URL('https://www.regearbay.com'),

  title: {
    default: 'RE:GEAR | Better Tech. Better Value.',
    template: '%s | RE:GEAR',
  },
description: 'Discover quality pre-owned gadgets from trusted sellers in Bengaluru. Buy and sell smartphones, laptops, cameras and gaming consoles with RE:GEAR.',  applicationName: 'RE:GEAR',
  generator: 'RE:GEAR',
icons: {
  icon: [
    { url: '/icon-light-32x32.png', sizes: '32x32', type: 'image/png' },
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
