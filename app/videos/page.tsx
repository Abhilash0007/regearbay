import Link from 'next/link'
import type { Metadata } from 'next'
import { Play } from 'lucide-react'
import { VideoReels } from '@/components/video-reels'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getPublishedProductVideos } from '@/lib/videos'

export const metadata: Metadata = {
  title: 'Product videos',
  description: 'Watch short videos of gadgets available on REGEARBAY.',
  alternates: { canonical: '/videos' },
}

export default async function ProductVideosPage() {
  if (getDatabaseConfigurationError()) return <DatabaseUnavailable />

  const session = await getCurrentSession()
  const videos = await getPublishedProductVideos(session?.user.id ?? null)

  return (
    <main className="product-videos-page">
      <SiteHeader isAdminUser={isAdminEmail(session?.user.email)} />
      {videos.length ? (
        <VideoReels videos={videos} initialVideoId={videos[0].id} isSignedIn={Boolean(session?.user)} />
      ) : (
        <div className="product-videos-shell">
          <div className="product-videos-heading">
            <div>
              <p className="section-kicker">SEE THE GEAR IN ACTION</p>
              <h1>Product videos</h1>
              <p>Short looks at gadgets listed on REGEARBAY. Tap a video to watch and browse.</p>
            </div>
            <span className="product-videos-count">0 videos</span>
          </div>
          <div className="product-videos-empty">
            <span><Play size={22} fill="currentColor" aria-hidden="true" /></span>
            <h2>Videos are on the way</h2>
            <p>Product videos will appear here when the store admin shares them.</p>
            <Link href="/">Browse the shop</Link>
          </div>
        </div>
      )}
      <SiteFooter />
    </main>
  )
}
