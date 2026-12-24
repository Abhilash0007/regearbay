'use client'

import { requestMediaUploadGrant, uploadFileWithGrant } from '@/lib/media-upload-client'

const imageExtensions: Record<string, string> = {
  'image/avif': 'avif',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export async function uploadNotificationImage(file: File) {
  if (!imageExtensions[file.type] || file.size === 0 || file.size > 8 * 1024 * 1024) {
    throw new Error('Choose a JPG, PNG, WebP or AVIF image under 8 MB.')
  }

  const grant = await requestMediaUploadGrant('/api/listings/upload', {
    contentType: file.type,
    size: file.size,
    folder: 'notifications',
  })

  return uploadFileWithGrant(file, grant)
}
