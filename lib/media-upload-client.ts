'use client'

import { MEDIA_ORIGIN, MEDIA_UPLOAD_URL } from '@/lib/media-config'

export type MediaUploadGrant = {
  uploadUrl: string
  token: string
  url: string
}

export async function requestMediaUploadGrant(
  endpoint: string,
  request: Record<string, unknown>,
): Promise<MediaUploadGrant> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    credentials: 'same-origin',
    cache: 'no-store',
  })

  let result: unknown
  try {
    result = await response.json()
  } catch {
    throw new Error(`Media upload authorization failed (HTTP ${response.status}).`)
  }

  if (!response.ok) {
    const message = result && typeof result === 'object' && 'message' in result &&
      typeof result.message === 'string'
      ? result.message
      : `Media upload authorization failed (HTTP ${response.status}).`
    throw new Error(message)
  }

  if (
    !result ||
    typeof result !== 'object' ||
    !('uploadUrl' in result) ||
    !('token' in result) ||
    !('url' in result) ||
    typeof result.uploadUrl !== 'string' ||
    typeof result.token !== 'string' ||
    typeof result.url !== 'string'
  ) {
    throw new Error('Media upload authorization returned an invalid grant.')
  }

  const uploadUrl = new URL(result.uploadUrl)
  const mediaUrl = new URL(result.url)
  if (
    uploadUrl.origin !== MEDIA_ORIGIN ||
    uploadUrl.href !== MEDIA_UPLOAD_URL ||
    mediaUrl.origin !== MEDIA_ORIGIN ||
    mediaUrl.search ||
    mediaUrl.hash
  ) {
    throw new Error('Media upload authorization returned an unsafe destination.')
  }

  return {
    uploadUrl: uploadUrl.href,
    token: result.token,
    url: mediaUrl.href,
  }
}

export function uploadFileWithGrant(
  file: File,
  grant: MediaUploadGrant,
  onProgress?: (percentage: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('PUT', grant.uploadUrl)
    request.setRequestHeader('Authorization', `Bearer ${grant.token}`)
    request.setRequestHeader('Content-Type', file.type)
    request.timeout = 180_000

    request.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100))
      }
    }
    request.onload = () => {
      if (request.status !== 201) {
        reject(new Error(`Hetzner media upload failed (HTTP ${request.status}).`))
        return
      }
      onProgress?.(100)
      resolve(grant.url)
    }
    request.onerror = () => reject(new Error('Could not connect to Hetzner media storage.'))
    request.ontimeout = () => reject(new Error('Media upload timed out. Please try again.'))
    request.onabort = () => reject(new Error('Media upload was cancelled.'))
    request.send(file)
  })
}
