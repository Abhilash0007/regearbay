import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { VideoReels } from '@/components/video-reels'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getPublishedProductVideos } from '@/lib/videos'

export const metadata: Metadata = {
  title: 'Watch product videos',
  description: 'Scroll through short videos of regearbay listings.',
}

export default async function ProductVideoReelsPage({ params }: { params: Promise<{ id: string }> }) {
  if (getDatabaseConfigurationError()) return <DatabaseUnavailable />

  const [{ id }, session] = await Promise.all([params, getCurrentSession()])
  const videos = await getPublishedProductVideos(session?.user.id ?? null)
  if (!videos.some((video) => video.id === id)) notFound()

  return (
    <main className="product-videos-page product-video-reels-page">
      <SiteHeader isAdminUser={isAdminEmail(session?.user.email)} />
      <VideoReels videos={videos} initialVideoId={id} isSignedIn={Boolean(session?.user)} />
      <SiteFooter />
    </main>
  )
}
