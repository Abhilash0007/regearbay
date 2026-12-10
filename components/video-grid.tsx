
import Link from 'next/link'
import { Heart, MessageCircle, Play } from 'lucide-react'
import type { ProductVideoView } from '@/lib/videos'

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export function VideoGrid({ videos }: { videos: ProductVideoView[] }) {
  return (
    <div className="rg-video-grid">
      {videos.map((video) => (
        <Link
          className="rg-video-tile"
          href={`/videos/${video.id}`}
          key={video.id}
          aria-label={`Watch ${video.productTitle}`}
        >
          <div className="rg-video-tile-media">
            <video
              src={video.videoUrl}
              poster={video.productImage || '/camera-hero.png'}
              muted
              playsInline
              preload="metadata"
              aria-hidden="true"
            />

            <span className="rg-video-tile-play">
              <Play size={19} fill="currentColor" />
            </span>

            <span className="rg-video-tile-label">PRODUCT VIDEO</span>
          </div>

          <div className="rg-video-tile-content">
            <strong>{video.productTitle}</strong>

            {video.caption && (
              <p>{video.caption}</p>
            )}

            <div className="rg-video-tile-bottom">
              <span className="rg-video-tile-price">
                {rupees.format(video.productPrice)}
              </span>

              <span className="rg-video-tile-stats">
                <span>
                  <Heart size={13} />
                  {video.likeCount}
                </span>
                <span>
                  <MessageCircle size={13} />
                  {video.commentCount}
                </span>
              </span>
            </div>
          </div>
        </Link>
      ))}
    </div>
  )
}
