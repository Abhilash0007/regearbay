import { put } from '@vercel/blob'
import { randomUUID } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { isAdminEmail } from '@/lib/access'
import { auth } from '@/lib/auth'
import { getDatabaseConfigurationError } from '@/lib/db/config'

const extensions: Record<string, string> = {
  'image/avif': 'avif',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

function hasValidRequestOrigin(request: NextRequest) {
  const origin = request.headers.get('origin')
  const forwardedProtocol = request.headers.get('x-forwarded-proto')?.split(',')[0].trim()
  const protocol = forwardedProtocol || request.nextUrl.protocol.slice(0, -1)
  const host =
    request.headers.get('x-forwarded-host')?.split(',')[0].trim() ||
    request.headers.get('host') ||
    request.nextUrl.host

  if (!origin || !host || (protocol !== 'http' && protocol !== 'https')) return false

  try {
    const originUrl = new URL(origin)
    const expectedOrigin = new URL(`${protocol}://${host}`).origin
    return originUrl.origin === origin && originUrl.origin === expectedOrigin
  } catch {
    return false
  }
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
  if (!session?.user) return NextResponse.json({ message: 'Sign in required.' }, { status: 401 })

  try {
    const formData = await request.formData()
    const file = formData.get('file')
    if (!(file instanceof File) || !extensions[file.type] || file.size > 8 * 1024 * 1024) {
      return NextResponse.json({ message: 'Choose a JPG, PNG, WebP, or AVIF image under 8 MB.' }, { status: 400 })
    }

    const folder = isAdminEmail(session.user.email) ? 'listings' : `seller-submissions/${session.user.id}`
    const blob = await put(`${folder}/${randomUUID()}.${extensions[file.type]}`, file, {
      access: 'public',
      addRandomSuffix: false,
      contentType: file.type,
      cacheControlMaxAge: 31536000,
    })

    return NextResponse.json({ url: blob.url })
  } catch {
    return NextResponse.json({ message: 'Image upload failed. Please try again.' }, { status: 500 })
  }
}
