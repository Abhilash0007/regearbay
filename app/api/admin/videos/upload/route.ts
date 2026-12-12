import { and, eq, inArray } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { db } from '@/lib/db'
import { products } from '@/lib/db/schema'
import { createMediaUploadGrant } from '@/lib/media-storage'
import { hasValidRequestOrigin } from '@/lib/request-origin'

const uploadRequestSchema = z.object({
  productId: z.string().uuid(),
  contentType: z.enum(['video/mp4', 'video/webm', 'video/quicktime']),
  size: z.number().int().positive().max(100 * 1024 * 1024),
})
const videoExtensions = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
} as const

export async function POST(request: NextRequest) {
  if (!hasValidRequestOrigin(request)) {
    return NextResponse.json({ message: 'Invalid request origin.' }, { status: 403 })
  }

  const configurationError = getDatabaseConfigurationError()
  if (configurationError) {
    return NextResponse.json({ message: configurationError }, { status: 503 })
  }

  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return NextResponse.json({ message: 'Sign in required.' }, { status: 401 })
  if (!isAdminEmail(session.user.email)) return NextResponse.json({ message: 'Admin access required.' }, { status: 403 })

  try {
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ message: 'Invalid video upload request.' }, { status: 400 })
    }

    const parsed = uploadRequestSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ message: 'Choose a supported video under 100 MB.' }, { status: 400 })
    }

    const { productId, contentType, size } = parsed.data
    const [product] = await db.select({ id: products.id }).from(products)
      .where(and(
        eq(products.id, productId),
        inArray(products.status, ['active', 'out_of_stock']),
      ))
      .limit(1)
    if (!product) {
      return NextResponse.json(
        { message: 'Choose an active product for this video.' },
        { status: 400 },
      )
    }

    const path = `product-videos/${randomUUID()}.${videoExtensions[contentType]}`
    return NextResponse.json(createMediaUploadGrant(path, size))
  } catch (error) {
    console.error(
      '[videos] Admin video upload grant could not be generated.',
      error instanceof Error ? { message: error.message } : { type: 'unknown' },
    )
    return NextResponse.json({ message: 'Video upload could not be started. Please try again.' }, { status: 500 })
  }
}
