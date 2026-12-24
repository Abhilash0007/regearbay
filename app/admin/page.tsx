import { redirect } from 'next/navigation'
import { count, gte } from 'drizzle-orm'
import { db } from '@/lib/db'
import { productWhatsappClickEvents } from '@/lib/db/schema'
import { AdminDashboard } from '@/components/admin-dashboard'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getAdminProducts } from '@/lib/products'
import { getAdminProductVideos } from '@/lib/videos'
import { getSellerOrders } from '@/lib/orders'
import { getNotificationsForUser } from '@/lib/notifications'
import { getWhatsAppConnectionStatus } from '@/lib/whatsapp'
import { getAdminCustomerPage } from '@/lib/admin-customers'

export default async function AdminPage() {
  if (getDatabaseConfigurationError()) return <DatabaseUnavailable />

  const session = await getCurrentSession()
  if (!session?.user) redirect('/sign-in?next=%2Fadmin')
  if (!isAdminEmail(session.user.email)) redirect('/')

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

  const [products, orders, notifications, whatsappStatus, videos, whatsappTotal, whatsappLast7Days, customerPage] = await Promise.all([
    getAdminProducts(),
    getSellerOrders(session.user.id),
    getNotificationsForUser(session.user.id),
    getWhatsAppConnectionStatus(session.user.id),
    getAdminProductVideos(),
    db.select({ total: count() }).from(productWhatsappClickEvents),
    db.select({ total: count() }).from(productWhatsappClickEvents).where(gte(productWhatsappClickEvents.createdAt, sevenDaysAgo)),
    getAdminCustomerPage(0),
  ])
  return <AdminDashboard products={products} orders={orders} notifications={notifications} videos={videos} customers={customerPage.customers} customersHasMore={customerPage.hasMore} defaultWhatsAppNumber={process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? ''} whatsappStatus={whatsappStatus} whatsappClickTotal={whatsappTotal[0]?.total ?? 0} whatsappClickLast7Days={whatsappLast7Days[0]?.total ?? 0} />
}
