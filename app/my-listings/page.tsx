
import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, PackageCheck, ShieldCheck } from 'lucide-react'
import { redirect } from 'next/navigation'
import { SellerContactForm } from '@/components/seller-contact-form'
import { SellerOrderManagement } from '@/components/order-management'
import { CustomerAccountNav } from '@/components/customer-account-nav'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { SiteNotifications } from '@/components/site-notifications'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getMySellerProducts } from '@/lib/products'
import { getNotificationsForUser } from '@/lib/notifications'
import { getSellerOrders } from '@/lib/orders'

export const metadata: Metadata = {
  title: 'My listings',
  description:
    'Track your REGEARBAY seller submissions, review status and marketplace updates.',
  robots: { index: false, follow: true },
}

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const statusLabels: Record<string, string> = {
  pending: 'Under review',
  active: 'Approved · Live',
  out_of_stock: 'Out of stock',
  rejected: 'Not approved',
  draft: 'Draft',
  sold: 'Sold',
}

export default async function MyListingsPage() {
  if (getDatabaseConfigurationError()) return <DatabaseUnavailable />

  const session = await getCurrentSession()

  if (!session?.user) {
    redirect('/sign-in?next=%2Fmy-listings')
  }

  if (isAdminEmail(session.user.email)) {
    redirect('/admin')
  }

  const [listings, notifications, orders] = await Promise.all([
    getMySellerProducts(session.user.id),
    getNotificationsForUser(session.user.id),
    getSellerOrders(session.user.id),
  ])

  return (
    <main className="account-page">
      <SiteHeader />

      <div className="account-main">
        <CustomerAccountNav active="/my-listings" />

        <header className="account-heading">
          <p className="section-kicker">YOUR REGEARBAY ACCOUNT</p>
          <h1>
            My <em>listings.</em>
          </h1>
          <p>
            Check what you have submitted and follow each listing through
            review.
          </p>
        </header>

        <SiteNotifications
          notifications={notifications}
          title="Your updates"
          emptyText="Submission and review updates will show here."
        />

        <SellerOrderManagement orders={orders} />

        <section
          className="my-listings-section"
          aria-labelledby="my-listings-title"
        >
          <div className="my-listings-heading">
            <div>
              <p className="section-kicker">SELLER DASHBOARD</p>
              <h2 id="my-listings-title">Your submissions</h2>
            </div>

            <Link
              className="button button-dark"
              href="/sell-or-exchange"
            >
              Sell or Trade another item
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>

          {listings.length ? (
            <div className="my-listings-list">
              {listings.map((listing) => (
                <article className="my-listing-card" key={listing.id}>
                  <img
                    src={listing.images[0] || '/camera-hero.png'}
                    alt={`Photo of ${listing.title}`}
                  />

                  <div className="my-listing-copy">
                    <div className="my-listing-title-row">
                      <div>
                        <span className="product-meta">
                          {listing.brand} · {listing.category}
                        </span>
                        <h3>{listing.title}</h3>
                      </div>

                      <span
                        className={`status-pill status-${listing.status}`}
                      >
                        {statusLabels[listing.status] ?? listing.status}
                      </span>
                    </div>

                    <div className="my-listing-facts">
                      <strong>{rupees.format(listing.price)}</strong>
                      <span>{listing.condition}</span>
                      <span>
                        Submitted{' '}
                        {new Intl.DateTimeFormat('en-IN', {
                          dateStyle: 'medium',
                        }).format(new Date(listing.createdAt))}
                      </span>
                    </div>

                    {listing.status === 'pending' && (
                      <p className="my-listing-status-note">
                        <ShieldCheck aria-hidden="true" />
                        Your listing is private until the admin reviews it.
                      </p>
                    )}

                    {(listing.status === 'active' ||
                      listing.status === 'out_of_stock') && (
                      <Link
                        className="my-listing-live-link"
                        href={`/products/${listing.slug}`}
                      >
                        {listing.status === 'active'
                          ? 'View live listing'
                          : 'View unavailable listing'}
                        <ArrowRight aria-hidden="true" />
                      </Link>
                    )}

                    {listing.status === 'out_of_stock' && (
                      <p className="my-listing-status-note">
                        This listing remains visible, but buyers cannot
                        contact you while it is out of stock.
                      </p>
                    )}

                    {listing.status === 'rejected' && (
                      <p className="my-listing-status-note">
                        The admin could not approve this listing. Contact
                        the store for more information.
                      </p>
                    )}

                    <SellerContactForm
                      listingId={listing.id}
                      initialValue={
                        listing.sellerWhatsappNumber
                          ? `+${listing.sellerWhatsappNumber}`
                          : ''
                      }
                      isPublic={
                        Boolean(listing.sellerWhatsappNumber) &&
                        listing.whatsappNumber ===
                          listing.sellerWhatsappNumber
                      }
                    />
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="my-listings-empty">
              <span>
                <PackageCheck aria-hidden="true" />
              </span>

              <h3>You have not listed anything yet.</h3>

              <p>
                Submit your gadget through our Sell or Trade process and
                track your request here.
              </p>

              <Link
                className="button button-dark"
                href="/sell-or-exchange"
              >
                Sell or Trade a gadget
                <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          )}
        </section>
      </div>

      <SiteFooter />
    </main>
  )
}
