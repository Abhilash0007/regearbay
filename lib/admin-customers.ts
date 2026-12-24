import { and, desc, gt, inArray, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { session, user } from '@/lib/db/schema'

export const ADMIN_CUSTOMERS_PAGE_SIZE = 50

export type AdminCustomerView = {
  id: string
  name: string
  email: string
  phone: string | null
  createdAt: Date
  isLoggedIn: boolean
}

export async function getAdminCustomerPage(offset: number) {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  if (!adminEmail) return { customers: [] as AdminCustomerView[], hasMore: false }

  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      createdAt: user.createdAt,
    })
    .from(user)
    .where(sql`lower(${user.email}) <> ${adminEmail}`)
    .orderBy(desc(user.createdAt), desc(user.id))
    .limit(ADMIN_CUSTOMERS_PAGE_SIZE + 1)
    .offset(offset)

  const hasMore = rows.length > ADMIN_CUSTOMERS_PAGE_SIZE
  const customers = rows.slice(0, ADMIN_CUSTOMERS_PAGE_SIZE)
  const customerIds = customers.map(({ id }) => id)
  const activeSessions = customerIds.length
    ? await db
        .selectDistinct({ userId: session.userId })
        .from(session)
        .where(and(inArray(session.userId, customerIds), gt(session.expiresAt, new Date())))
    : []
  const activeUserIds = new Set(activeSessions.map(({ userId }) => userId))

  return {
    customers: customers.map((customer) => ({
      ...customer,
      isLoggedIn: activeUserIds.has(customer.id),
    })),
    hasMore,
  }
}
