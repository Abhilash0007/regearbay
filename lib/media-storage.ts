import 'server-only'

import { createHmac } from 'node:crypto'
import { MEDIA_ORIGIN, MEDIA_UPLOAD_URL } from '@/lib/media-config'

type MediaOperation = 'upload' | 'delete'
type MediaKind = 'images' | 'videos'

const imagePathPattern =
  /^(?:listings\/[A-Za-z0-9][A-Za-z0-9._-]{0,180}|notifications\/[A-Za-z0-9][A-Za-z0-9._-]{0,180}|trade-in-catalogue\/[A-Za-z0-9][A-Za-z0-9._-]{0,180}|(?:seller-submissions|trade-in-submissions)\/[A-Za-z0-9_-]+\/[A-Za-z0-9][A-Za-z0-9._-]{0,180})$/
const videoPathPattern = /^product-videos\/[A-Za-z0-9][A-Za-z0-9._-]{0,180}$/

function getSecret() {
  const secret = process.env.UPLOAD_HMAC_SECRET
  if (!secret || secret.length < 32) {
    throw new Error('Hetzner media signing is not configured.')
  }
  return secret
}

function signToken(payload: {
  v: 1
  op: MediaOperation
  exp: number
  path: string
  maxBytes?: number
}) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const signature = createHmac('sha256', getSecret()).update(encoded).digest('base64url')
  return `${encoded}.${signature}`
}

export function createMediaUploadGrant(path: string, maxBytes: number) {
  const isVideo = videoPathPattern.test(path)
  const maximum = isVideo ? 100 * 1024 * 1024 : 8 * 1024 * 1024
  if (
    (!isVideo && !imagePathPattern.test(path)) ||
    !Number.isSafeInteger(maxBytes) ||
    maxBytes < 1 ||
    maxBytes > maximum
  ) {
    throw new Error('Invalid media upload request.')
  }

  return {
    uploadUrl: MEDIA_UPLOAD_URL,
    token: signToken({
      v: 1,
      op: 'upload',
      exp: Math.floor(Date.now() / 1000) + 300,
      path,
      maxBytes,
    }),
    url: `${MEDIA_ORIGIN}/${path}`,
  }
}

export async function uploadMediaFile(file: File, path: string) {
  const grant = createMediaUploadGrant(path, file.size)
  const response = await fetch(grant.uploadUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${grant.token}`,
      'Content-Type': file.type,
    },
    body: file,
    cache: 'no-store',
  })

  if (!response.ok) {
    throw new Error(`Hetzner media upload failed (HTTP ${response.status}).`)
  }

  return grant.url
}

export async function deleteMediaFiles(urls: string[], kind: MediaKind = 'images') {
  const allowedPath = kind === 'videos' ? videoPathPattern : imagePathPattern

  for (const value of [...new Set(urls)]) {
    let url: URL
    try {
      url = new URL(value)
    } catch {
      continue
    }

    if (url.origin !== MEDIA_ORIGIN) continue

    const path = url.pathname.slice(1)
    if (url.search || url.hash || !allowedPath.test(path)) {
      throw new Error('Hetzner media deletion path is not permitted.')
    }

    const token = signToken({
      v: 1,
      op: 'delete',
      exp: Math.floor(Date.now() / 1000) + 300,
      path,
    })
    const response = await fetch(`${MEDIA_ORIGIN}/__delete`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })

    if (response.status === 404) continue
    if (!response.ok) {
      throw new Error(`Hetzner media deletion failed (HTTP ${response.status}).`)
    }
  }
}
