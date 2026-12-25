
import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  UserRound,
  Package,
  Tag,
  RefreshCw,
  Camera,
  Heart,
  ShoppingBag,
} from 'lucide-react'
import { redirect } from 'next/navigation'
import { CustomerAccountNav } from '@/components/customer-account-nav'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { CustomerProfileForm } from '@/components/customer-profile-form'
import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'

export const metadata: Metadata = {
  title: 'My Account',
  description:
    'Manage your REGEARBAY orders, listings, trade-ins and rentals.',
  robots: { index: false, follow: true },
}

const accountSections = [
  {
    title: 'My Orders',
    description:
      'Track purchases, check order details and follow delivery updates.',
    href: '/my-orders',
    icon: Package,
  },
  {
    title: 'My Listings',
    description:
      'Manage your submitted gadgets and check their approval status.',
    href: '/my-listings',
    icon: Tag,
  },
  {
    title: 'My Trade-ins',
    description:
      'Track device evaluations, offers and trade-in progress.',
    href: '/my-trade-ins',
    icon: RefreshCw,
  },
  {
    title: 'My Rentals',
    description:
      'View your camera rental requests and booking details.',
    href: '/my-rentals',
    icon: Camera,
  },
  {
    title: 'My Wishlist',
    description:
      'Find the gadgets you have saved for later.',
    href: '/wishlist',
    icon: Heart,
  },
]

export default async function MyAccountPage() {
  if (getDatabaseConfigurationError()) {
    return <DatabaseUnavailable />
  }

  const session = await getCurrentSession()

  if (!session?.user) {
    redirect('/sign-in?next=%2Fmy-account')
  }

  if (isAdminEmail(session.user.email)) {
    redirect('/admin')
  }

  const [profile] = await db
    .select({ phone: user.phone })
    .from(user)
    .where(eq(user.id, session.user.id))
    .limit(1)

  return (
    <main className="customer-account-page">
      <SiteHeader />

      <div className="customer-account-shell">
        <div className="mobile-account-header">
          <Link href="/" aria-label="Back to home">
            <ChevronLeft size={24} />
          </Link>
          <h1>My Account</h1>
        </div>

        <div className="mobile-account-profile">
          <span className="mobile-account-avatar">
            <UserRound size={25} aria-hidden="true" />
          </span>
          <div>
            <strong>{session.user.name?.trim() || 'Customer'}</strong>
            <span>{session.user.email}</span>
          </div>
        </div>

        <CustomerAccountNav active="/my-account" />

        <header className="customer-account-heading">
          <div>
            <p className="section-kicker">YOUR REGEARBAY ACCOUNT</p>
            <h1>
              My <em>Account.</em>
            </h1>
            <p>
              Welcome back, {session.user.name?.trim() || 'there'}.
              Manage your purchases, listings and activity in one place.
            </p>
          </div>

          <Link
            href="/sell-or-exchange"
            className="button button-dark"
          >
            <ShoppingBag size={17} aria-hidden="true" />
            Sell or Trade a gadget
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </header>

        <CustomerProfileForm initialPhone={profile?.phone ?? null} />

        <h2 className="mobile-account-activity-title">My Activity</h2>

        <section
          className="customer-account-grid"
          aria-label="Account sections"
        >
          {accountSections.map((section) => {
            const Icon = section.icon

            return (
              <Link
                key={section.href}
                href={section.href}
                className="customer-account-card"
              >
                <span className="customer-account-card-icon">
                  <Icon size={22} aria-hidden="true" />
                </span>

                <span className="customer-account-card-copy">
                  <strong>{section.title}</strong>
                  <span>{section.description}</span>
                </span>

                <ChevronRight
                  className="customer-account-card-arrow"
                  size={18}
                  aria-hidden="true"
                />
              </Link>
            )
          })}
        </section>
      </div>

      <SiteFooter />
    </main>
  )
}
