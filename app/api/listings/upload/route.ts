
import { handleUpload } from '@vercel/blob/client'
import { NextResponse, type NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { hasValidRequestOrigin } from '@/lib/request-origin'

const imageContentTypes = [
  'image/avif',
  'image/jpeg',
  'image/png',
  'image/webp',
]

const imagePath =
  /^(?:listings|seller-submissions\/[a-zA-Z0-9_-]+|trade-in-submissions\/[a-zA-Z0-9_-]+)\/[a-zA-Z0-9._-]+$/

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
    const body = await request.json()

    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const isAdmin = isAdminEmail(session.user.email)

        const isListingUpload =
          isAdmin && pathname.startsWith('listings/')

        const isSellerUpload =
          isAdmin ||
          pathname.startsWith(`seller-submissions/${session.user.id}/`)

        const isTradeInUpload =
          !isAdmin &&
          pathname.startsWith(`trade-in-submissions/${session.user.id}/`)

        const allowedPath =
          isListingUpload || isSellerUpload || isTradeInUpload

        if (!imagePath.test(pathname) || !allowedPath) {
          throw new Error('Invalid image upload path.')
        }

        return {
          allowedContentTypes: imageContentTypes,
          maximumSizeInBytes: 8 * 1024 * 1024,
          addRandomSuffix: false,
        }
      },
    })

    return NextResponse.json(result)
  } catch (error) {
    console.error(
      '[listings] Image upload token could not be generated.',
      error instanceof Error
        ? { message: error.message }
        : { type: 'unknown' },
    )

    return NextResponse.json(
      { message: 'Image upload could not be started. Please try again.' },
      { status: 500 },
    )
  }
}
