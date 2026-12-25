import { Analytics } from '@vercel/analytics/next'
import { GoogleAnalytics } from '@next/third-parties/google'
import type { Metadata, Viewport } from 'next'
import { Suspense } from 'react'

import { MarketplaceChat } from '@/components/marketplace-chat'
import { RouteProgress } from '@/components/route-progress'
import { ShopProvider } from '@/components/shop-provider'

import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL('https://www.regearbay.com'),

  title: {
    default: 'REGEARBAY | Better Tech. Better Value.',
    template: '%s | REGEARBAY',
  },

  description:
    'Discover pre-owned smartphones, laptops, cameras, gaming consoles and electronics in Bengaluru. Buy and sell quality second-hand gadgets with REGEARBAY.',

  applicationName: 'REGEARBAY',
  generator: 'REGEARBAY',

  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        sizes: '32x32',
        type: 'image/png',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#fff9fa',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" data-scroll-behavior="smooth">
      <body className="antialiased">
        <Suspense fallback={null}>
          <RouteProgress />
        </Suspense>

        <ShopProvider>
          {children}
          <MarketplaceChat />
        </ShopProvider>

        {process.env.NODE_ENV === 'production' && <Analytics />}

        {process.env.NEXT_PUBLIC_GA_ID && (
          <GoogleAnalytics
            gaId={process.env.NEXT_PUBLIC_GA_ID}
          />
        )}
      </body>
    </html>
  )
}
