
import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { redirect } from 'next/navigation'
import { MyTradeIns } from '@/components/my-trade-ins'
import { CustomerAccountNav } from '@/components/customer-account-nav'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getMyTradeInRequests } from '@/app/actions/trade-in'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'

export const metadata: Metadata = {
  title: 'My trade-ins',
  description:
    'Track your REGEARBAY sell and exchange requests, review offers and follow settlement progress.',
  robots: { index: false, follow: true },
}

export default async function MyTradeInsPage() {
  if (getDatabaseConfigurationError()) return <DatabaseUnavailable />

  const session = await getCurrentSession()

  if (!session?.user) {
    redirect('/sign-in?next=%2Fmy-trade-ins')
  }

  if (isAdminEmail(session.user.email)) {
    redirect('/admin')
  }

  const requests = await getMyTradeInRequests()

  return (
    <main className="account-page">
      <SiteHeader isAdminUser={false} />

      <div className="account-main">
        <CustomerAccountNav active="/my-trade-ins" />

        <header className="account-heading">
          <p className="section-kicker">YOUR REGEARBAY ACCOUNT</p>
          <h1>
            My <em>trade-ins.</em>
          </h1>
          <p>
            Track your device sell and exchange requests, review offers
            and follow every step until completion.
          </p>
        </header>

        <MyTradeIns requests={requests} />

        <Link
          className="detail-continue"
          href="/sell-or-exchange"
        >
          Submit another device <ArrowRight size={15} />
        </Link>
      </div>

      <SiteFooter />
    </main>
  )
}
