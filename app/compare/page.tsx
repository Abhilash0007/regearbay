import { ComparePage } from '@/components/compare-page'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'

export const metadata = {
title: 'Compare Gadgets',
  description: 'Compare pre-owned gadgets and get AI-powered buying guidance.',
  robots: { index: false, follow: true },
}

export default async function CompareRoute({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string | string[] }>
}) {
  if (getDatabaseConfigurationError()) {
    return <DatabaseUnavailable />
  }

  const params = await searchParams

  const rawIds = Array.isArray(params.ids)
    ? params.ids.join(',')
    : params.ids ?? ''

  const ids = [...new Set(
    rawIds.split(',').map((id) => id.trim()).filter(Boolean),
  )].slice(0, 3)

  const session = await getCurrentSession()

  return (
    <ComparePage
      ids={ids}
      isAdminUser={isAdminEmail(session?.user.email)}
    />
  )
}