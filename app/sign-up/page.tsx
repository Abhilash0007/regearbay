import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/auth-form'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (getDatabaseConfigurationError()) return <DatabaseUnavailable />

  const params = await searchParams
  const candidate = params.next ?? '/'
  const nextPath = candidate.startsWith('/') && !candidate.startsWith('//') ? candidate : '/'
  const session = await getCurrentSession()
  if (session?.user) redirect(isAdminEmail(session.user.email) ? '/admin' : nextPath)
  return <AuthForm mode="sign-up" nextPath={nextPath} />
}
