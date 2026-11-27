import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { getDatabaseConfigurationError } from '@/lib/db/config'

export async function getCurrentSession() {
  const configurationError = getDatabaseConfigurationError()
  if (configurationError) throw new Error(configurationError)
  return auth.api.getSession({ headers: await headers() })
}

export function isAdminEmail(email: string | null | undefined) {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  return Boolean(adminEmail && email?.trim().toLowerCase() === adminEmail)
}

export async function requireAdmin() {
  const session = await getCurrentSession()
  if (!session?.user || !isAdminEmail(session.user.email)) {
    throw new Error('ADMIN_REQUIRED')
  }
  return session
}
