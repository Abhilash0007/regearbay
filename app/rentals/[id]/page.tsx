import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Camera, Check, MapPin, ShieldCheck } from 'lucide-react'
import { ProductGallery } from '@/components/product-gallery'
import { RentalBookingForm } from '@/components/rental-booking-form'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getCameraRentalById } from '@/lib/rentals'

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  if (getDatabaseConfigurationError()) return { title: 'Camera rental unavailable' }
  const { id } = await params
  const rental = await getCameraRentalById(id)
  return rental
    ? {
        title: `Rent ${rental.title}`,
        description: rental.description,
        alternates: { canonical: `/rentals/${id}` },
      }
    : { title: 'Camera rental not found' }
}

export default async function CameraRentalPage({ params }: { params: Promise<{ id: string }> }) {
  if (getDatabaseConfigurationError()) return <DatabaseUnavailable />
  const { id } = await params
  const [rental, session] = await Promise.all([getCameraRentalById(id), getCurrentSession()])
  if (!rental) notFound()
  const adminUser = isAdminEmail(session?.user.email)

  return (
    <main className="rental-detail-page">
      <SiteHeader isAdminUser={adminUser} />
      <div className="rental-detail-shell">
        <Link href="/rentals" className="detail-back"><ArrowLeft size={16} /> All camera rentals</Link>
        <div className="rental-detail-layout">
          <div className="rental-detail-media"><ProductGallery title={rental.title} images={rental.images} /></div>
          <section className="rental-detail-copy">
            <p className="section-kicker"><Camera size={14} /> GO PRO RENTAL · BENGALURU</p>
            <h1>{rental.title}</h1>
            <p className="rental-detail-rate"><strong>{rupees.format(rental.dailyRate)}</strong> per day</p>
            <p className="rental-detail-description">{rental.description}</p>
            <div className="rental-detail-pickup"><MapPin aria-hidden="true" /><div><strong>Exact pickup location</strong><p>{rental.pickupLocation}</p></div></div>
            <div className="rental-detail-availability"><strong>Available from</strong><span>{new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(`${rental.availabilityStart}T12:00:00+05:30`))}{rental.availabilityEnd ? ` – ${new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(`${rental.availabilityEnd}T12:00:00+05:30`))}` : ' onward'}</span></div>
            {rental.specifications.length > 0 && <div className="rental-specifications"><h2>Camera specifications</h2><ul>{rental.specifications.map((specification) => <li key={specification}><Check size={16} aria-hidden="true" />{specification}</li>)}</ul></div>}
            <p className="rental-id-note"><ShieldCheck size={16} /> Bring the selected government ID to pickup. We do not collect or store the ID number or image.</p>
          </section>
        </div>

        <section className="rental-booking-section" aria-labelledby="booking-heading">
          <div className="rental-booking-intro"><p className="section-kicker">PLAN YOUR RENTAL</p><h2 id="booking-heading">Request your dates.</h2><p>Choose pickup and return times, and share your contact details. Our admin will confirm availability before your booking is final.</p></div>
          {adminUser ? <p className="rental-admin-booking-note">You are signed in as the store admin. Manage rental requests in <Link href="/admin/rentals">Camera rentals</Link>.</p> : session?.user ? <RentalBookingForm rentalId={rental.id} dailyRate={rental.dailyRate} userName={session.user.name} /> : (
            <div className="rental-sign-in-prompt"><p>Sign in to request this camera. You can review your requests from My rentals.</p><Link className="button button-dark" href={`/sign-in?next=${encodeURIComponent(`/rentals/${rental.id}`)}`}>Sign in to book <ArrowLeft size={15} /></Link></div>
          )}
        </section>
      </div>
      <SiteFooter />
    </main>
  )
}
