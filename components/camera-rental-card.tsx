import Link from 'next/link'
import { ArrowRight, CalendarDays, MapPin } from 'lucide-react'
import type { CameraRental } from '@/lib/rentals'

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export function CameraRentalCard({ rental }: { rental: CameraRental }) {
  return (
    <article className="rental-card">
      <Link href={`/rentals/${rental.id}`} className="rental-card-image-link" aria-label={`View ${rental.title}`}>
        <div className="rental-card-image-wrap">
          <img src={rental.images[0] || '/camera-hero.png'} alt={rental.title} loading="lazy" />
          <span className="rental-daily-price">{rupees.format(rental.dailyRate)} <small>/ day</small></span>
        </div>
      </Link>
      <div className="rental-card-body">
        <p className="section-kicker">ACTION CAMERA RENTAL</p>
        <Link href={`/rentals/${rental.id}`} className="rental-card-title">{rental.title}</Link>
        <p className="rental-card-description">{rental.description}</p>
        <div className="rental-card-info">
          <span><MapPin size={14} aria-hidden="true" /> Pickup in Bengaluru</span>
          <span><CalendarDays size={14} aria-hidden="true" /> {rental.availabilityEnd ? `Until ${new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(`${rental.availabilityEnd}T12:00:00+05:30`))}` : 'Dates available'}</span>
        </div>
        <Link className="rental-card-cta" href={`/rentals/${rental.id}`}>View camera & book <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
    </article>
  )
}
