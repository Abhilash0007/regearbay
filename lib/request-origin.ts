export function hasValidRequestOrigin(request: Request) {
  const origin = request.headers.get('origin')
  const forwardedProtocol = request.headers.get('x-forwarded-proto')?.split(',')[0].trim()
  const protocol = forwardedProtocol || new URL(request.url).protocol.slice(0, -1)
  const host =
    request.headers.get('x-forwarded-host')?.split(',')[0].trim() ||
    request.headers.get('host') ||
    new URL(request.url).host

  if (!origin || !host || (protocol !== 'http' && protocol !== 'https')) return false

  try {
    const originUrl = new URL(origin)
    const expectedOrigin = new URL(`${protocol}://${host}`).origin
    return originUrl.origin === origin && originUrl.origin === expectedOrigin
  } catch {
    return false
  }
}
