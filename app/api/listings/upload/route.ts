
import { randomUUID } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { createMediaUploadGrant } from '@/lib/media-storage'
import { hasValidRequestOrigin } from '@/lib/request-origin'

const imageExtensions = {
  'image/avif': 'avif',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const
const uploadRequestSchema = z.object({
  contentType: z.enum(['image/avif', 'image/jpeg', 'image/png', 'image/webp']),
  size: z.number().int().positive().max(8 * 1024 * 1024),
  folder: z.string().max(200),
})

export async function POST(request: NextRequest) {
  if (!hasValidRequestOrigin(request)) {
    return NextResponse.json({ message: 'Invalid request origin.' }, { status: 403 })
  }

  const configurationError = getDatabaseConfigurationError()
  if (configurationError) {
    return NextResponse.json({ message: configurationError }, { status: 503 })
  }

  const session = await auth.api.getSession({ headers: request.headers })

  if (!session?.user) {
    return NextResponse.json({ message: 'Sign in required.' }, { status: 401 })
  }

  try {
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ message: 'Invalid image upload request.' }, { status: 400 })
    }

    const parsed = uploadRequestSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { message: 'Choose a supported image under 8 MB.' },
        { status: 400 },
      )
    }

    const { contentType, size, folder } = parsed.data
    const admin = isAdminEmail(session.user.email)
    const isSellerFolder = /^seller-submissions\/[A-Za-z0-9_-]+$/.test(folder)
    const permittedFolder =
      (admin && (folder === 'listings' || folder === 'notifications' || folder === 'trade-in-catalogue' || isSellerFolder)) ||
      (!admin && folder === `seller-submissions/${session.user.id}`) ||
      (!admin && folder === `trade-in-submissions/${session.user.id}`)

    if (!permittedFolder) {
      return NextResponse.json(
        { message: 'You are not allowed to upload to this folder.' },
        { status: 403 },
      )
    }

    const path = `${folder}/${randomUUID()}.${imageExtensions[contentType]}`
    return NextResponse.json(createMediaUploadGrant(path, size))
  } catch (error) {
    console.error(
      '[media] Image upload grant could not be generated.',
      error instanceof Error ? { message: error.message } : { type: 'unknown' },
    )
    return NextResponse.json(
      { message: 'Image upload could not be started. Please try again.' },
      { status: 500 },
    )
  }
}
