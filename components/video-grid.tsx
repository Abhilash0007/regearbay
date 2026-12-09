import Link from 'next/link'
import { MessageCircle, Play } from 'lucide-react'
import type { ProductVideoView } from '@/lib/videos'

export function VideoGrid({ videos }: { videos: ProductVideoView[] }) {
  return (
    <div className="product-video-grid">
      {videos.map((video) => (
        <Link className="product-video-tile" href={`/videos/${video.id}`} key={video.id}>
          <img
            src={video.productImage || '/camera-hero.png'}
            alt=""
            loading="lazy"
          />
          <span className="product-video-play" aria-hidden="true"><Play size={18} fill="currentColor" /></span>
          <span className="product-video-tile-caption">
            <strong>{video.caption || video.productTitle}</strong>
            <span><MessageCircle size={13} aria-hidden="true" /> {video.commentCount}</span>
          </span>
          <span className="sr-only">Watch video linked to {video.productTitle}</span>
        </Link>
      ))}
    </div>
  )
}
