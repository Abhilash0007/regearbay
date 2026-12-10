
'use client'

import { upload } from '@vercel/blob/client'

const imageExtensions: Record<string, string> = {
  'image/avif': 'avif',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export async function uploadTradeInImages(
  files: File[],
  userId: string,
): Promise<string[]> {
  const uploadedUrls: string[] = []

  for (const file of files) {
    const extension = imageExtensions[file.type]

    if (
      !extension ||
      file.size === 0 ||
      file.size > 8 * 1024 * 1024
    ) {
      throw new Error(
        'Choose JPG, PNG, WebP or AVIF photos under 8 MB each.',
      )
    }

    const blob = await upload(
      `trade-in-submissions/${userId}/${crypto.randomUUID()}.${extension}`,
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
