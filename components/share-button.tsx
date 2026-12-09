'use client'

import { Share2 } from 'lucide-react'
import { useState } from 'react'

export function ShareButton({
  title,
  text,
  path,
  className,
  showLabel = false,
}: {
  title: string
  text: string
  path: string
  className: string
  showLabel?: boolean
}) {
  const [feedback, setFeedback] = useState('')

  async function share() {
    const url = new URL(path, window.location.origin).toString()
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url })
        return
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
      }
    }

    try {
      await navigator.clipboard.writeText(url)
      setFeedback('Copied')
    } catch {
      setFeedback('Could not copy')
    }
  }

  return (
    <button
      type="button"
      className={className}
      aria-label={`Share ${title}`}
      onClick={() => void share()}
    >
      <Share2 size={18} aria-hidden="true" />
      <span className={showLabel ? undefined : feedback ? 'share-button-feedback' : 'sr-only'} aria-live="polite">{feedback || 'Share'}</span>
    </button>
  )
}
