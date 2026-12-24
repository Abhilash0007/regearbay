'use server'

import { z } from 'zod'
import { requireAdmin } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getAdminCustomerPage } from '@/lib/admin-customers'

export async function loadMoreAdminCustomers(offset: number) {
  const configurationError = getDatabaseConfigurationError()
  if (configurationError) return { ok: false as const, message: configurationError }

  try {
    await requireAdmin()
  } catch {
    return { ok: false as const, message: 'Administrator access is required to view customers.' }
  }

  const parsedOffset = z.number().int().min(0).max(1_000_000).safeParse(offset)
  if (!parsedOffset.success) {
    return { ok: false as const, message: 'That customer page could not be loaded.' }
  }

  try {
    return { ok: true as const, ...await getAdminCustomerPage(parsedOffset.data) }
  } catch {
    return { ok: false as const, message: 'Customers could not be loaded. Please try again.' }
  }
}
