import type { Metadata } from 'next'
import Link from 'next/link'
import { CalendarDays, Camera, ShieldCheck } from 'lucide-react'
import { CameraRentalCard } from '@/components/camera-rental-card'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getAvailableCameraRentals } from '@/lib/rentals'
import { parseBengaluruDateTime } from '@/lib/rental-validation'
import { getCurrentSession, isAdminEmail } from '@/lib/access'

export const metadata: Metadata = {
  title: 'Rent a GoPro in Bengaluru',
  description: 'Find and book GoPro action cameras for your Bengaluru plans.',
  alternates: { canonical: '/rentals' },
}

export default async function RentalsPage({ searchParams }: { searchParams: Promise<{ pickup?: string; return?: string }> }) {
  if (getDatabaseConfigurationError()) return <DatabaseUnavailable />
  const [params, session] = await Promise.all([searchParams, getCurrentSession()])
  const hasSearch = Boolean(params.pickup || params.return)
  const pickupAt = params.pickup ? parseBengaluruDateTime(params.pickup) : null
  const returnAt = params.return ? parseBengaluruDateTime(params.return) : null
  const validSearch = Boolean(pickupAt && returnAt && pickupAt > new Date() && returnAt > pickupAt)
  const rentals = validSearch && pickupAt && returnAt
    ? await getAvailableCameraRentals(pickupAt, returnAt)
    : hasSearch ? [] : await getAvailableCameraRentals()

  return (
    <main className="rentals-page">
      <SiteHeader isAdminUser={isAdminEmail(session?.user.email)} />
     
<section className="rentals-hero rentals-hero-adventure">
  <div className="rentals-hero-copy">
    <p className="section-kicker">
      <Camera size={15} aria-hidden="true" />
      REGEARBAY CAMERA RENTALS
    </p>

    <h1>
      Make the moment.<br />
      <em>Borrow the adventure.</em>
    </h1>

    <p>
      From mountain trails to road trips and weekend getaways,
      capture your Bengaluru adventures with a GoPro.
    </p>

    <div className="rentals-hero-notes">
      <span><ShieldCheck size={16} /> Admin-confirmed bookings</span>
      <span><CalendarDays size={16} /> Flexible rental dates</span>
    </div>

    <div className="rentals-adventure-strip">
      <div>
        <img
          src="https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=500&q=80"
          alt="Mountain trekking adventure"
        />
        <span>Explore</span>
      </div>
      <div>
        <img
          src="https://images.unsplash.com/photo-1502680390469-be75c86b636f?auto=format&fit=crop&w=500&q=80"
          alt="Surfing ocean adventure"
        />
        <span>Experience</span>
      </div>
      <div>
        <img
          src="https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=500&q=80"
          alt="Mountain landscape"
        />
        <span>Discover</span>
      </div>
    </div>
  </div>

  <div className="rentals-search-card">
    <h2>Find an available camera</h2>
    <p>Choose your pickup and return time to check the schedule.</p>

    <form action="/rentals" method="get" className="rentals-search-form">
      <label className="form-label">
        Pickup date & time
        <input
          type="datetime-local"
          name="pickup"
          required
          defaultValue={params.pickup}
        />
      </label>

      <label className="form-label">
        Return date & time
        <input
          type="datetime-local"
          name="return"
          required
          defaultValue={params.return}
        />
      </label>

      {hasSearch && !validSearch && (
        <p className="form-error" role="alert">
          Choose a future pickup time and a later return time.
        </p>
      )}

      <button type="submit" className="button button-dark">
        Check availability <CalendarDays size={16} />
      </button>
    </form>
  </div>
</section>

      <section className="rentals-catalog" aria-labelledby="rentals-heading">
        <div className="rentals-section-heading">
          <div><p className="section-kicker">{validSearch ? 'MATCHING YOUR DATES' : 'READY FOR YOUR NEXT PLAN'}</p><h2 id="rentals-heading">{validSearch ? 'Available cameras' : 'Rent an action camera'}</h2></div>
          <Link href="/my-rentals">My rental requests</Link>
        </div>
        {rentals.length ? <div className="rental-grid">{rentals.map((rental) => <CameraRentalCard key={rental.id} rental={rental} />)}</div> : (
          <div className="rentals-empty"><span><Camera aria-hidden="true" /></span><h3>{validSearch ? 'No cameras available for those times.' : 'No cameras are listed yet.'}</h3><p>{validSearch ? 'Try another pickup or return time, or check back later.' : 'Check back soon for action cameras available to rent.'}</p>{validSearch && <Link className="button button-light" href="/rentals">View all cameras</Link>}</div>
        )}
      </section>
      <SiteFooter />
    </main>
  )
}
