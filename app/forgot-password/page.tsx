import type { Metadata } from 'next'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { PasswordResetForm } from '@/components/password-reset-form'
import { getDatabaseConfigurationError } from '@/lib/db/config'

export const metadata: Metadata = {
  title: 'Forgot password',
  robots: { index: false, follow: false },
}

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (getDatabaseConfigurationError()) return <DatabaseUnavailable />

  const params = await searchParams
  const candidate = params.next ?? '/'
  const nextPath = candidate.startsWith('/') && !candidate.startsWith('//') ? candidate : '/'

  return <PasswordResetForm mode="request" nextPath={nextPath} />
}
