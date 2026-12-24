
'use client'

import Link from 'next/link'
import {
  ArrowLeft,
  ArrowUpRight,
  Grid2X2,
  Heart,
  MessageCircle,
  Play,
  Send,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react'

import {
  addProductVideoComment,
  getProductVideoComments,
  toggleProductVideoLike,
} from '@/app/actions/videos'
import type { VideoCommentView } from '@/app/actions/videos'
import type { ProductVideoView } from '@/lib/videos'
import { VideoGrid } from '@/components/video-grid'
import { ShareButton } from '@/components/share-button'
import { getWhatsAppPhoneNumber } from '@/lib/phone'

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export function VideoReels({
  videos,
  initialVideoId,
  isSignedIn,
}: {
  videos: ProductVideoView[]
  initialVideoId: string
  isSignedIn: boolean
}) {
  const feedRef = useRef<HTMLDivElement>(null)
  const selectedVideoIdRef = useRef(initialVideoId)
  const previousViewRef = useRef<'reels' | 'grid'>('reels')

  const [activeVideoId, setActiveVideoId] = useState(initialVideoId)
  const [view, setView] = useState<'reels' | 'grid'>('reels')

  const handleActiveVideo = useCallback((videoId: string) => {
    selectedVideoIdRef.current = videoId
    setActiveVideoId(videoId)
  }, [])

  useEffect(() => {
    selectedVideoIdRef.current = initialVideoId
    setActiveVideoId(initialVideoId)
  }, [initialVideoId])

  useEffect(() => {
    if (view === 'grid') {
      previousViewRef.current = 'grid'
      return
    }

    const feed = feedRef.current
    const targetVideoId =
      previousViewRef.current === 'grid'
        ? selectedVideoIdRef.current
        : initialVideoId

    previousViewRef.current = 'reels'

    const index = videos.findIndex(
      (video) => video.id === targetVideoId,
    )

    if (index < 0 || !feed) return

    requestAnimationFrame(() => {
      feed.scrollTo({
        top: index * feed.clientHeight,
      })
    })
  }, [initialVideoId, view, videos])

  return (
    <section
      className={`video-reels-section${view === 'grid' ? ' is-grid-view' : ''}`}
      aria-label="Product videos"
    >
      <div className="video-reels-toolbar">
        {view === 'reels' ? (
          <>
          <div className="video-reels-brand">
  <Link href="/" className="video-reels-home">
    <ArrowLeft size={16} />
    <span>Home</span>
  </Link>

  <strong>REGEARBAY</strong>
  <span>GADGET VIDEOS</span>
</div>

            <button
              type="button"
              className="video-grid-toggle"
              aria-label="Show all videos"
              onClick={() => setView('grid')}
            >
              <Grid2X2 size={17} aria-hidden="true" />
              <span>Explore</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="video-grid-toggle"
              onClick={() => setView('reels')}
            >
              <Play size={15} fill="currentColor" aria-hidden="true" />
              Back to video
            </button>

            <h1>
              Product videos <span>{videos.length}</span>
            </h1>

            <Link className="video-back-link" href="/">
              <ArrowLeft size={16} aria-hidden="true" />
              Shop
            </Link>
          </>
        )}
      </div>

      {view === 'reels' ? (
        <div
          className="video-reel-feed"
          ref={feedRef}
          tabIndex={0}
          aria-label="Scroll between product videos"
        >
          {videos.map((video) => (
            <VideoReelCard
              key={video.id}
              video={video}
              isSignedIn={isSignedIn}
              shouldAutoplay={video.id === initialVideoId}
              feedRef={feedRef}
              onActive={handleActiveVideo}
            />
          ))}
        </div>
      ) : (
        <VideoGrid videos={videos} />
      )}
    </section>
  )
}

function VideoReelCard({
  video,
  isSignedIn,
  shouldAutoplay,
  feedRef,
  onActive,
}: {
  video: ProductVideoView
  isSignedIn: boolean
  shouldAutoplay: boolean
  feedRef: RefObject<HTMLDivElement | null>
  onActive: (videoId: string) => void
}) {
  const [liked, setLiked] = useState(video.likedByViewer)
  const [likeCount, setLikeCount] = useState(video.likeCount)
  const [likePending, setLikePending] = useState(false)
  const [likeError, setLikeError] = useState('')

  const [commentsOpen, setCommentsOpen] = useState(false)
  const [comments, setComments] = useState<VideoCommentView[]>([])
  const [commentsLoaded, setCommentsLoaded] = useState(false)
  const [commentsLoading, setCommentsLoading] = useState(false)
  const [commentDraft, setCommentDraft] = useState('')
  const [commentPending, setCommentPending] = useState(false)
  const [commentError, setCommentError] = useState('')

  const [muted, setMuted] = useState(true)
  const [showDoubleTapHeart, setShowDoubleTapHeart] = useState(false)
  const [doubleTapAnimationKey, setDoubleTapAnimationKey] = useState(0)
  const [isActive, setIsActive] = useState(false)

  const dialogRef = useRef<HTMLDialogElement>(null)
  const slideRef = useRef<HTMLElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const lastTouchTapRef = useRef(0)
  const lastTouchLikeRef = useRef(0)
  const heartTimerRef = useRef<number | null>(null)

  const whatsappPhone = getWhatsAppPhoneNumber(video.whatsappNumber)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (commentsOpen && !dialog.open) {
      dialog.showModal()
    }

    if (!commentsOpen && dialog.open) {
      dialog.close()
    }
  }, [commentsOpen])

  useEffect(() => {
    return () => {
      if (heartTimerRef.current !== null) {
        window.clearTimeout(heartTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    const slide = slideRef.current
    const feed = feedRef.current

    if (!slide || !feed) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        const active =
          entry.isIntersecting && entry.intersectionRatio >= 0.6

        setIsActive(active)

        if (active) {
          onActive(video.id)
        }
      },
      {
        root: feed,
        threshold: [0, 0.6, 1],
      },
    )

    observer.observe(slide)

    return () => observer.disconnect()
  }, [feedRef, onActive, video.id])

  useEffect(() => {
    const player = videoRef.current
    if (!player) return

    if (isActive && !commentsOpen) {
      void player.play().catch(() => {
        player.controls = true
      })
    } else {
      player.pause()
    }
  }, [commentsOpen, isActive])

  async function handleLike() {
    if (likePending) return

    setLikePending(true)
    setLikeError('')

    try {
      const result = await toggleProductVideoLike(video.id)

      if (!result.ok) {
        setLikeError(result.message)
        return
      }

      setLiked(result.liked)
      setLikeCount(result.likeCount)
    } catch (error) {
      setLikeError(
        error instanceof Error
          ? error.message
          : 'Your like could not be saved. Please try again.',
      )
    } finally {
      setLikePending(false)
    }
  }

  function showLikeAnimation() {
    setShowDoubleTapHeart(true)
    setDoubleTapAnimationKey((current) => current + 1)

    if (heartTimerRef.current !== null) {
      window.clearTimeout(heartTimerRef.current)
    }

    heartTimerRef.current = window.setTimeout(() => {
      setShowDoubleTapHeart(false)
    }, 700)
  }

  function handleDoubleTapLike() {
    if (!isSignedIn) {
      setLikeError('Sign in to like videos.')
      return
    }

    showLikeAnimation()

    if (!liked && !likePending) {
      void handleLike()
    }
  }

  function handleVideoPointerUp(
    event: ReactPointerEvent<HTMLVideoElement>,
  ) {
    if (event.pointerType !== 'touch') return

    const now = Date.now()
    const bounds = videoRef.current?.getBoundingClientRect()

    if (bounds && event.clientY >= bounds.bottom - 48) {
      lastTouchTapRef.current = 0
      return
    }

    if (now - lastTouchTapRef.current < 320) {
      lastTouchTapRef.current = 0
      lastTouchLikeRef.current = now
      handleDoubleTapLike()
      return
    }

    lastTouchTapRef.current = now
  }

  function handleVideoDoubleClick(
    event: ReactMouseEvent<HTMLVideoElement>,
  ) {
    event.preventDefault()

    if (Date.now() - lastTouchLikeRef.current < 500) return

    handleDoubleTapLike()
  }

  async function openComments() {
    setCommentsOpen(true)

    if (commentsLoaded || commentsLoading) return

    setCommentsLoading(true)
    setCommentError('')

    try {
      const result = await getProductVideoComments(video.id)

      if (!result.ok) {
        setCommentError(result.message)
        return
      }

      setComments(result.comments)
      setCommentsLoaded(true)
    } catch (error) {
      setCommentError(
        error instanceof Error
          ? error.message
          : 'Comments could not be loaded. Please try again.',
      )
    } finally {
      setCommentsLoading(false)
    }
  }

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (commentPending) return

    setCommentPending(true)
    setCommentError('')

    try {
      const result = await addProductVideoComment({
        videoId: video.id,
        body: commentDraft,
      })

      if (!result.ok) {
        setCommentError(result.message)
        return
      }

      setComments((current) =>
        [result.comment, ...current].slice(0, 50),
      )

      setCommentsLoaded(true)
      setCommentDraft('')
    } catch (error) {
      setCommentError(
        error instanceof Error
          ? error.message
          : 'Your comment could not be posted. Please try again.',
      )
    } finally {
      setCommentPending(false)
    }
  }

  const signInReturn = `/sign-in?next=${encodeURIComponent(
    `/videos/${video.id}`,
  )}`

  return (
    <article
      className="video-reel-slide"
      id={`video-${video.id}`}
      ref={slideRef}
    >
      <div className="video-reel-player">
        <video
          ref={videoRef}
          src={video.videoUrl}
          poster={video.productImage || undefined}
          controls
          autoPlay={shouldAutoplay}
          muted={muted}
          loop
          playsInline
          preload="none"
          aria-label={`Video for ${video.productTitle}`}
          onPointerUp={handleVideoPointerUp}
          onDoubleClick={handleVideoDoubleClick}
          onVolumeChange={(event) =>
            setMuted(event.currentTarget.muted)
          }
        />

        {showDoubleTapHeart && (
          <Heart
            key={doubleTapAnimationKey}
            className="video-double-like"
            fill="currentColor"
            aria-hidden="true"
          />
        )}
      </div>

      <div className="video-reel-actions">
        {isSignedIn ? (
          <button
            type="button"
            className={`video-social-button${liked ? ' is-liked' : ''}`}
            onClick={handleLike}
            disabled={likePending}
            aria-pressed={liked}
          >
            <Heart
              size={22}
              fill={liked ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            <span>{likeCount}</span>
          </button>
        ) : (
          <Link
            className="video-social-button"
            href={signInReturn}
            aria-label={`Sign in to like video for ${video.productTitle}`}
          >
            <Heart size={22} aria-hidden="true" />
            <span>{likeCount}</span>
          </Link>
        )}

        <button
          type="button"
          className="video-social-button"
          onClick={() => void openComments()}
          aria-label={`View ${video.commentCount} comments`}
        >
          <MessageCircle size={22} aria-hidden="true" />
          <span>{video.commentCount}</span>
        </button>

        <ShareButton
          className="video-social-button"
          title={video.productTitle}
          text={
            video.caption ||
            `Watch ${video.productTitle} on REGEARBAY`
          }
          path={`/videos/${video.id}`}
          showLabel
        />

        <button
          type="button"
          className="video-social-button"
          onClick={() => setMuted((current) => !current)}
          aria-label={muted ? 'Unmute video' : 'Mute video'}
          aria-pressed={!muted}
        >
          {muted ? (
            <VolumeX size={22} aria-hidden="true" />
          ) : (
            <Volume2 size={22} aria-hidden="true" />
          )}
          <span>{muted ? 'Muted' : 'Sound'}</span>
        </button>

        {whatsappPhone && (
          <a
            className="video-social-button video-whatsapp-button"
            href={`https://wa.me/${whatsappPhone}?text=${encodeURIComponent(
              `Hi, I'm interested in ${video.productTitle}.`,
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Contact the seller about ${video.productTitle} on WhatsApp`}
          >
            <MessageCircle size={22} aria-hidden="true" />
            <span>WhatsApp</span>
          </a>
        )}
      </div>

      <div className="video-reel-product">
        <div className="video-reel-description">
          <strong>{video.productTitle}</strong>

          {video.caption && <p>{video.caption}</p>}

          <span>{rupees.format(video.productPrice)}</span>
        </div>

        <Link
          href={`/products/${video.productSlug}`}
          className="video-product-link"
        >
          View Product
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </div>

      {likeError && (
        <p className="video-action-error" role="status">
          {likeError}
        </p>
      )}

      <dialog
        className="video-comments-dialog"
        ref={dialogRef}
        aria-label={`Comments for ${video.productTitle}`}
        onClose={() => setCommentsOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) {
            setCommentsOpen(false)
          }
        }}
      >
        <div className="video-comments-content">
          <div className="video-comments-heading">
            <div>
              <h2>Comments</h2>
              <p>{video.productTitle}</p>
            </div>

            <button
              type="button"
              onClick={() => setCommentsOpen(false)}
              aria-label="Close comments"
            >
              <X size={20} />
            </button>
          </div>

          <div className="video-comments-list" aria-live="polite">
            {commentsLoading && (
              <p className="video-comments-empty">
                Loading comments…
              </p>
            )}

            {!commentsLoading &&
              !comments.length &&
              !commentError && (
                <p className="video-comments-empty">
                  Be the first to comment.
                </p>
              )}

            {comments.map((comment) => (
              <article
                className="video-comment"
                key={comment.id}
              >
                <strong>{comment.displayName}</strong>
                <p>{comment.body}</p>
                <time dateTime={comment.createdAt}>
                  {new Intl.DateTimeFormat('en-IN', {
                    dateStyle: 'medium',
                  }).format(new Date(comment.createdAt))}
                </time>
              </article>
            ))}
          </div>

          {commentError && (
            <p className="video-action-error" role="alert">
              {commentError}
            </p>
          )}

          {isSignedIn ? (
            <form
              className="video-comment-form"
              onSubmit={submitComment}
            >
              <label
                className="sr-only"
                htmlFor={`comment-${video.id}`}
              >
                Write a comment
              </label>

              <textarea
                id={`comment-${video.id}`}
                value={commentDraft}
                onChange={(event) =>
                  setCommentDraft(event.target.value)
                }
                placeholder="Add a comment…"
                minLength={2}
                maxLength={500}
                rows={2}
                required
              />

              <button
                type="submit"
                disabled={
                  commentPending ||
                  commentDraft.trim().length < 2
                }
                aria-label="Post comment"
              >
                <Send size={17} aria-hidden="true" />
              </button>
            </form>
          ) : (
            <Link
              className="video-comment-sign-in"
              href={signInReturn}
            >
              Sign in to join the conversation
            </Link>
          )}
        </div>
      </dialog>
    </article>
  )
}
