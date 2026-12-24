
import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, CalendarDays, MapPin } from 'lucide-react'
import { redirect } from 'next/navigation'
import { CustomerAccountNav } from '@/components/customer-account-nav'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getMyCameraRentalBookings } from '@/lib/rentals'

export const metadata: Metadata = {
  title: 'My rental requests',
  robots: { index: false, follow: true },
}

const dateTime = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
})

const statuses: Record<string, string> = {
  pending: 'Awaiting approval',
  approved: 'Approved',
  declined: 'Declined',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export default async function MyRentalsPage() {
  if (getDatabaseConfigurationError()) return <DatabaseUnavailable />

  const session = await getCurrentSession()

  if (!session?.user) {
    redirect('/sign-in?next=%2Fmy-rentals')
  }

  if (isAdminEmail(session.user.email)) {
    redirect('/admin/rentals')
  }

  const bookings = await getMyCameraRentalBookings(session.user.id)

  return (
    <main className="my-rentals-page">
      <SiteHeader />

      <section className="my-rentals-shell">
        <CustomerAccountNav active="/my-rentals" />

        <p className="section-kicker">YOUR REGEARBAY ACCOUNT</p>
        <h1>My rental requests.</h1>
        <p className="my-rentals-lead">
          Track your camera rental requests and pickup details.
        </p>

        {bookings.length ? (
          <div className="my-rental-list">
            {bookings.map((booking) => (
              <article className="my-rental-card" key={booking.id}>
                <div className="my-rental-title">
                  <div>
                    <span className="product-meta">CAMERA RENTAL</span>
                    <h2>{booking.rentalTitle}</h2>
                  </div>

                  <span className={`status-pill status-${booking.status}`}>
                    {statuses[booking.status] || booking.status}
                  </span>
                </div>

                <div className="my-rental-dates">
                  <span>
                    <CalendarDays size={15} />
                    Pickup · {dateTime.format(new Date(booking.pickupAt))}
                  </span>

                  <span>
                    <CalendarDays size={15} />
                    Return · {dateTime.format(new Date(booking.returnAt))}
                  </span>

                  <span>
                    <MapPin size={15} />
                    ID check at pickup · {booking.idType.replaceAll('_', ' ')}
                  </span>
                </div>

                <Link href={`/rentals/${booking.rentalId}`}>
                  View camera details <ArrowRight size={15} />
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <div className="my-rentals-empty">
            <h2>No rental requests yet.</h2>
            <p>
              Choose a camera and send a booking request to see it here.
            </p>
            <Link className="button button-dark" href="/rentals">
              Browse cameras <ArrowRight size={15} />
            </Link>
          </div>
        )}
      </section>

      <SiteFooter />
    </main>
  )
}
