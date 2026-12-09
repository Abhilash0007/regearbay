import { handleUpload } from '@vercel/blob/client'
import { and, eq, inArray } from 'drizzle-orm'
import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { db } from '@/lib/db'
import { products } from '@/lib/db/schema'
import { hasValidRequestOrigin } from '@/lib/request-origin'

const videoContentTypes = ['video/mp4', 'video/webm', 'video/quicktime']
const clientPayloadSchema = z.object({ productId: z.string().uuid() })
const uploadRequestSchema = z.object({
  type: z.literal('blob.generate-client-token'),
  payload: z.object({
    pathname: z.string().min(1),
    clientPayload: z.string().nullable(),
  }),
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
  if (!session?.user) return NextResponse.json({ message: 'Sign in required.' }, { status: 401 })
  if (!isAdminEmail(session.user.email)) return NextResponse.json({ message: 'Admin access required.' }, { status: 403 })

  try {
    const body = await request.json()
    const uploadRequest = uploadRequestSchema.safeParse(body)
    if (!uploadRequest.success) {
      return NextResponse.json({ message: 'Invalid video upload request.' }, { status: 400 })
    }

    let rawPayload: unknown
    try {
      rawPayload = JSON.parse(uploadRequest.data.payload.clientPayload ?? '')
    } catch {
      return NextResponse.json({ message: 'Choose a product to link to this video.' }, { status: 400 })
    }

    const clientPayload = clientPayloadSchema.safeParse(rawPayload)
    if (!clientPayload.success) {
      return NextResponse.json({ message: 'Choose a product to link to this video.' }, { status: 400 })
    }

    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, payload) => {
        if (!pathname.startsWith('product-videos/')) {
          throw new Error('Invalid video upload path.')
        }

        let tokenPayload: unknown
        try {
          tokenPayload = JSON.parse(payload ?? '')
        } catch {
          throw new Error('Invalid linked product.')
        }
        const parsedPayload = clientPayloadSchema.safeParse(tokenPayload)
        if (!parsedPayload.success) throw new Error('Invalid linked product.')

        const [product] = await db.select({ id: products.id }).from(products)
          .where(and(
            eq(products.id, parsedPayload.data.productId),
            inArray(products.status, ['active', 'out_of_stock']),
          ))
          .limit(1)
        if (!product) throw new Error('Choose an active product for this video.')

        return {
          allowedContentTypes: videoContentTypes,
          maximumSizeInBytes: 100 * 1024 * 1024,
          addRandomSuffix: true,
        }
      },
    })

    return NextResponse.json(result)
  } catch (error) {
    console.error(
      '[videos] Admin video upload token could not be generated.',
      error instanceof Error ? { message: error.message } : { type: 'unknown' },
    )
    return NextResponse.json({ message: 'Video upload could not be started. Please try again.' }, { status: 500 })
  }
}
