
import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { redirect } from 'next/navigation'
import { BuyerOrderManagement } from '@/components/order-management'
import { CustomerAccountNav } from '@/components/customer-account-nav'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getBuyerOrders } from '@/lib/orders'

export const metadata: Metadata = {
  title: 'My orders',
  description:
    'View your REGEARBAY payment details, delivery addresses and shipping updates.',
  robots: { index: false, follow: true },
}

export default async function MyOrdersPage() {
  if (getDatabaseConfigurationError()) {
    return <DatabaseUnavailable />
  }

  const session = await getCurrentSession()

  if (!session?.user) {
    redirect('/sign-in?next=%2Fmy-orders')
  }

  const isAdmin = isAdminEmail(session.user.email)
  const orders = await getBuyerOrders(session.user.id)

  return (
    <main className="account-page">
      <SiteHeader isAdminUser={isAdmin} />

      <div className="account-main">
        {!isAdmin && (
          <CustomerAccountNav active="/my-orders" />
        )}

        <header className="account-heading">
          <p className="section-kicker">YOUR REGEARBAY ACCOUNT</p>
          <h1>
            My <em>orders.</em>
          </h1>
          <p>
            Payment confirmations, delivery addresses and tracking
            for your online purchases.
          </p>
        </header>

        <BuyerOrderManagement orders={orders} />

        <Link
          className="detail-continue"
          href="/#catalog"
        >
          Continue browsing <ArrowRight size={15} />
        </Link>
      </div>

      <SiteFooter />
    </main>
  )
}
