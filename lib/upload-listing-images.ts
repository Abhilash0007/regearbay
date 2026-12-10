'use client'

import { upload } from '@vercel/blob/client'

const imageExtensions: Record<string, string> = {
  'image/avif': 'avif',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export async function uploadListingImages(
  files: File[],
  folder: 'listings' | `seller-submissions/${string}`,
) {
  const uploadedUrls: string[] = []

  for (const file of files) {
    const extension = imageExtensions[file.type]
    if (!extension || file.size > 8 * 1024 * 1024) {
      throw new Error('Choose a JPG, PNG, WebP, or AVIF image under 8 MB.')
    }

    const blob = await upload(
      `${folder}/${crypto.randomUUID()}.${extension}`,
      file,
      {
        access: 'public',
        handleUploadUrl: '/api/listings/upload',
        contentType: file.type,
      },
    )

    uploadedUrls.push(blob.url)
  }

  return uploadedUrls
}
