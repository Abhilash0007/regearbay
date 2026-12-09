import { redirect } from 'next/navigation'
import { AdminDashboard } from '@/components/admin-dashboard'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getAdminProducts } from '@/lib/products'
import { getAdminProductVideos } from '@/lib/videos'
import { getSellerOrders } from '@/lib/orders'
import { getNotificationsForUser } from '@/lib/notifications'
import { getWhatsAppConnectionStatus } from '@/lib/whatsapp'

export default async function AdminPage() {
  if (getDatabaseConfigurationError()) return <DatabaseUnavailable />

  const session = await getCurrentSession()
  if (!session?.user) redirect('/sign-in?next=%2Fadmin')
  if (!isAdminEmail(session.user.email)) redirect('/')

  const [products, orders, notifications, whatsappStatus, videos] = await Promise.all([
    getAdminProducts(),
    getSellerOrders(session.user.id),
    getNotificationsForUser(session.user.id),
    getWhatsAppConnectionStatus(session.user.id),
    getAdminProductVideos(),
  ])
  return <AdminDashboard products={products} orders={orders} notifications={notifications} videos={videos} defaultWhatsAppNumber={process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? ''} whatsappStatus={whatsappStatus} />
}
