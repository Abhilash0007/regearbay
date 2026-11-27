import type { Metadata } from 'next'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { PasswordResetForm } from '@/components/password-reset-form'
import { getDatabaseConfigurationError } from '@/lib/db/config'

export const metadata: Metadata = {
  title: 'Reset password',
  robots: { index: false, follow: false },
}

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ next?: string; token?: string; error?: string }> }) {
  if (getDatabaseConfigurationError()) return <DatabaseUnavailable />

  const params = await searchParams
  const candidate = params.next ?? '/'
  const nextPath = candidate.startsWith('/') && !candidate.startsWith('//') ? candidate : '/'

  return (
    <PasswordResetForm
      mode="reset"
      token={params.token ?? null}
      invalidToken={params.error === 'INVALID_TOKEN'}
      nextPath={nextPath}
    />
  )
}
