
import { randomUUID } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { isAdminEmail } from '@/lib/access'
import { auth } from '@/lib/auth'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { uploadMediaFile } from '@/lib/media-storage'
import { hasValidRequestOrigin } from '@/lib/request-origin'

const extensions: Record<string, string> = {
  'image/avif': 'avif',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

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
    const formData = await request.formData()
    const file = formData.get('file')
    const uploadType = formData.get('type')

    if (
      !(file instanceof File) ||
      !extensions[file.type] ||
      file.size === 0 ||
      file.size > 8 * 1024 * 1024
    ) {
      return NextResponse.json(
        { message: 'Choose a JPG, PNG, WebP, or AVIF image under 8 MB.' },
        { status: 400 },
      )
    }

    let folder: string

    if (uploadType === 'trade-in') {
      if (isAdminEmail(session.user.email)) {
        return NextResponse.json(
          { message: 'Administrators cannot submit customer trade-in photos.' },
          { status: 403 },
        )
      }

      folder = `trade-in-submissions/${session.user.id}`
    } else {
      folder = isAdminEmail(session.user.email)
        ? 'listings'
        : `seller-submissions/${session.user.id}`
    }

    const url = await uploadMediaFile(
      file,
      `${folder}/${randomUUID()}.${extensions[file.type]}`,
    )
    return NextResponse.json({ url })
  } catch (error) {
    console.error(
      '[media] Rental image upload failed.',
      error instanceof Error ? { message: error.message } : { type: 'unknown' },
    )
    return NextResponse.json(
      { message: 'Image upload failed. Please try again.' },
      { status: 502 },
    )
  }
}
