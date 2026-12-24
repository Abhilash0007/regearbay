import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { VideoReels } from '@/components/video-reels'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getPublishedProductVideos, getPublishedProductVideoMetadata } from '@/lib/videos'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  if (getDatabaseConfigurationError()) {
    return {
      title: 'Product video unavailable',
      robots: { index: false, follow: true },
    }
  }

  const { id } = await params
  const video = await getPublishedProductVideoMetadata(id)

  if (!video) {
    return {
      title: 'Product video not found',
      robots: { index: false, follow: true },
    }
  }

  const caption = video.caption.trim()

  return {
    title: `${video.productTitle} video`,
    description: (caption || `Watch a video of ${video.productTitle} on REGEARBAY.`).slice(0, 160),
    alternates: { canonical: `/videos/${id}` },
  }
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
