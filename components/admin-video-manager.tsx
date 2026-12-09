'use client'

import { upload } from '@vercel/blob/client'
import { useRouter } from 'next/navigation'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Check, LoaderCircle, Play, Trash2, UploadCloud } from 'lucide-react'
import { createProductVideo, deleteProductVideo } from '@/app/actions/videos'
import type { ProductView } from '@/lib/products'
import type { AdminProductVideoView } from '@/lib/videos'

const videoExtensions: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
}

export function AdminVideoManager({ products, videos }: {
  products: ProductView[]
  videos: AdminProductVideoView[]
}) {
  const router = useRouter()
  const availableProducts = products.filter((product) => ['active', 'out_of_stock'].includes(product.status))
  const [productId, setProductId] = useState(availableProducts[0]?.id ?? '')
  const [file, setFile] = useState<File | null>(null)
  const [caption, setCaption] = useState('')
  const [progress, setProgress] = useState(0)
  const [busy, setBusy] = useState(false)
  const [deletingId, setDeletingId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function chooseVideo(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.currentTarget.files?.[0] ?? null
    setError('')
    if (selected && (!videoExtensions[selected.type] || selected.size > 100 * 1024 * 1024)) {
      setFile(null)
      setError('Choose an MP4, WebM, or MOV video under 100 MB.')
      event.currentTarget.value = ''
      return
    }
    setFile(selected)
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!file || !productId || busy) return
    setBusy(true)
    setProgress(0)
    setError('')
    setNotice('')
    try {
      const blob = await upload(
        `product-videos/${crypto.randomUUID()}.${videoExtensions[file.type]}`,
        file,
        {
          access: 'public',
          handleUploadUrl: '/api/admin/videos/upload',
          contentType: file.type,
          clientPayload: JSON.stringify({ productId }),
          multipart: true,
          onUploadProgress: ({ percentage }) => setProgress(Math.round(percentage)),
        },
      )
      const result = await createProductVideo({ productId, videoUrl: blob.url, caption })
      if (!result.ok) {
        setError(result.message)
        return
      }
      setFile(null)
      setCaption('')
      setProgress(100)
      setNotice('Video added to the Reels feed.')
      router.refresh()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The video could not be uploaded. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function removeVideo(video: AdminProductVideoView) {
    if (!window.confirm(`Remove the video for “${video.productTitle}”?`)) return
    setDeletingId(video.id)
    setError('')
    setNotice('')
    try {
      const result = await deleteProductVideo(video.id)
      if (!result.ok) {
        setError(result.message)
        return
      }
      setNotice(result.message || 'Video removed.')
      router.refresh()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The video could not be removed. Please try again.')
    } finally {
      setDeletingId('')
    }
  }

  return (
    <section className="admin-video-manager" id="admin-videos" aria-labelledby="admin-videos-title">
      <div className="admin-video-heading">
        <div>
          <p className="section-kicker">SHORT-FORM PRODUCT VIDEOS</p>
          <h2 id="admin-videos-title">Videos &amp; Reels</h2>
          <p>Only store admins can publish videos. Every video links directly to one live listing.</p>
        </div>
        <span className="admin-video-count">{videos.length} published</span>
      </div>

      <form className="admin-video-upload" onSubmit={handleUpload}>
        <label className="form-label">
          Link to listing
          <select value={productId} onChange={(event) => setProductId(event.target.value)} required disabled={!availableProducts.length}>
            {availableProducts.map((product) => <option value={product.id} key={product.id}>{product.title}</option>)}
          </select>
        </label>
        <label className="form-label">
          Short caption <small>Optional · up to 180 characters</small>
          <input value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={180} placeholder="What should shoppers notice?" />
        </label>
        <label className="admin-video-file">
          <input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={chooseVideo} aria-label="Choose a product video" />
          <UploadCloud size={18} aria-hidden="true" />
          <span>{file?.name || 'Choose a video · MP4, WebM, or MOV · max 100 MB'}</span>
        </label>
        <div className="admin-video-submit">
          {busy && <span className="admin-video-progress" role="status">Uploading {progress}%</span>}
          <button type="submit" className="button button-dark" disabled={!file || !productId || busy}>
            {busy ? <LoaderCircle className="spinner" aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
            {busy ? 'Uploading…' : 'Publish video'}
          </button>
        </div>
        {!availableProducts.length && <p className="form-error">Publish a listing before attaching a video.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="admin-notice" role="status"><Check size={15} aria-hidden="true" /> {notice}</p>}
      </form>

      {videos.length ? (
        <div className="admin-video-list">
          {videos.map((video) => (
            <article className="admin-video-row" key={video.id}>
              <video src={video.videoUrl} controls playsInline preload="none" aria-label={`Video for ${video.productTitle}`} />
              <div>
                <strong>{video.productTitle}</strong>
                <span>{video.caption || 'No caption'}</span>
                <a href={`/products/${video.productSlug}`} target="_blank" rel="noopener noreferrer">Open linked listing</a>
              </div>
              <button
                className="icon-button danger"
                type="button"
                aria-label={`Remove video for ${video.productTitle}`}
                disabled={deletingId === video.id}
                onClick={() => void removeVideo(video)}
              >
                {deletingId === video.id ? <LoaderCircle className="spinner" aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
              </button>
            </article>
          ))}
        </div>
      ) : (
        <p className="admin-video-empty">No videos have been published yet.</p>
      )}
    </section>
  )
}
