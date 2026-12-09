'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { CalendarDays, Check, Clock3, ImagePlus, LoaderCircle, MapPin, Pencil, Plus, ShieldCheck, UploadCloud, X } from 'lucide-react'
import { saveCameraRental, updateCameraRentalBookingStatus } from '@/app/actions/rentals'
import type { CameraRental, CameraRentalBooking } from '@/lib/rentals'
import { SiteNotifications } from '@/components/site-notifications'
import type { NotificationView } from '@/lib/notifications'
import { SiteHeader } from '@/components/site-header'

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const dateTime = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
const todayInBengaluru = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }).slice(0, 10)

export function CameraRentalsAdmin({ rentals, bookings, notifications }: { rentals: CameraRental[]; bookings: CameraRentalBooking[]; notifications: NotificationView[] }) {
  const router = useRouter()
  const [editing, setEditing] = useState<CameraRental | null | undefined>(undefined)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [updatingId, setUpdatingId] = useState('')

  async function updateBooking(id: string, status: 'approved' | 'declined' | 'completed') {
    setError('')
    setNotice('')
    setUpdatingId(id)
    const result = await updateCameraRentalBookingStatus({ id, status })
    setUpdatingId('')
    if (!result.ok) setError(result.message)
    else {
      setNotice(`Booking ${status}.`)
      router.refresh()
    }
  }

  return (
    <main className="admin-page">
      <SiteHeader isAdminUser />
      <div className="admin-layout">
        <aside className="admin-sidebar">
          <p className="admin-side-label">STORE MANAGEMENT</p>
          <Link className="rental-admin-nav-link" href="/admin">Listings</Link>
          <div className="admin-side-active"><span className="side-active-dot" /> Camera rentals</div>
          <div className="admin-sidebar-note"><ShieldCheck aria-hidden="true" /><span>Customer contact and address details are visible only to the store admin.</span></div>
        </aside>
        <section className="admin-main rental-admin-main">
          <div className="admin-heading">
            <div><p className="section-kicker">regearbay RENTALS</p><h1>Camera rentals, <em>in your hands.</em></h1><p>Add GoPro cameras, set pickup details and review booking requests.</p></div>
            <button type="button" className="button button-dark" onClick={() => { setEditing(null); setError(''); setNotice('') }}><Plus aria-hidden="true" /> Add a camera</button>
          </div>
          {notice && <p className="admin-notice" role="status">{notice}</p>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <SiteNotifications notifications={notifications} title="Rental updates" emptyText="New camera rental requests will appear here." />

          <section className="rental-admin-section" aria-labelledby="camera-inventory-heading">
            <div className="admin-list-heading"><div><h2 id="camera-inventory-heading">Camera inventory</h2><span>{rentals.length} camera{rentals.length === 1 ? '' : 's'}</span></div></div>
            {rentals.length ? <div className="rental-admin-inventory">{rentals.map((rental) => (
              <article className="rental-admin-card" key={rental.id}>
                <img src={rental.images[0] || '/camera-hero.png'} alt={rental.title} />
                <div className="rental-admin-card-copy">
                  <div className="rental-admin-card-heading"><h3>{rental.title}</h3><span className={`status-pill ${rental.isActive ? 'status-active' : 'status-draft'}`}>{rental.isActive ? 'Bookable' : 'Hidden'}</span></div>
                  <p>{rupees.format(rental.dailyRate)} / day · Available from {rental.availabilityStart}{rental.availabilityEnd ? ` to ${rental.availabilityEnd}` : ' onward'}</p>
                  <span className="rental-admin-location"><MapPin size={14} aria-hidden="true" /> {rental.pickupLocation}</span>
                </div>
                <button className="icon-button" type="button" aria-label={`Edit ${rental.title}`} onClick={() => { setEditing(rental); setError(''); setNotice('') }}><Pencil aria-hidden="true" /></button>
              </article>
            ))}</div> : <div className="rental-admin-empty"><p>No cameras listed for rent yet.</p><button className="button button-dark" type="button" onClick={() => setEditing(null)}>Add your first camera</button></div>}
          </section>

          <section className="rental-admin-section" aria-labelledby="rental-bookings-heading">
            <div className="admin-list-heading"><div><h2 id="rental-bookings-heading">Booking requests</h2><span>{bookings.filter((booking) => booking.status === 'pending').length} awaiting review</span></div></div>
            {bookings.length ? <div className="rental-booking-admin-list">{bookings.map((booking) => (
              <article className="rental-booking-admin-card" key={booking.id}>
                <div className="rental-booking-admin-heading">
                  <div><span className="product-meta">{booking.rentalTitle}</span><h3>{booking.customerName}</h3></div>
                  <span className={`status-pill status-${booking.status}`}>{booking.status}</span>
                </div>
                <div className="rental-booking-admin-details">
                  <p><strong>Phone</strong><a href={`tel:${booking.phone}`}>{booking.phone}</a></p>
                  <p><strong>Account</strong>{booking.accountEmail || booking.accountName || 'Customer account'}</p>
                  <p><strong>Pickup</strong><span><CalendarDays size={14} /> {dateTime.format(new Date(booking.pickupAt))}</span></p>
                  <p><strong>Return</strong><span><Clock3 size={14} /> {dateTime.format(new Date(booking.returnAt))}</span></p>
                  <p className="rental-booking-admin-address"><strong>Customer address</strong>{booking.address}</p>
                  <p><strong>ID at pickup</strong>{booking.idType.replaceAll('_', ' ')} · customer will show ID in person</p>
                </div>
                {booking.status === 'pending' && <div className="rental-booking-admin-actions">
                  <button className="button button-dark" type="button" disabled={updatingId === booking.id} onClick={() => void updateBooking(booking.id, 'approved')}>{updatingId === booking.id ? <LoaderCircle className="spinner" /> : <Check />} Approve request</button>
                  <button className="button button-light" type="button" disabled={updatingId === booking.id} onClick={() => void updateBooking(booking.id, 'declined')}><X /> Decline</button>
                </div>}
                {booking.status === 'approved' && <div className="rental-booking-admin-actions"><button className="button button-light" type="button" disabled={updatingId === booking.id} onClick={() => void updateBooking(booking.id, 'completed')}>Mark completed</button></div>}
              </article>
            ))}</div> : <div className="rental-admin-empty"><p>No customer requests yet. New requests will appear here.</p></div>}
          </section>
        </section>
      </div>
      {editing !== undefined && <RentalEditor rental={editing} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); setNotice(editing ? 'Camera listing updated.' : 'Camera listing added.'); router.refresh() }} />}
    </main>
  )
}

function RentalEditor({ rental, onClose, onSaved }: { rental: CameraRental | null; onClose: () => void; onSaved: () => void }) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [images, setImages] = useState(rental?.images ?? [])
  const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState('')
  const [isPending, setIsPending] = useState(false)

  function chooseFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.currentTarget.files ?? [])
    const accepted = selected.slice(0, Math.max(0, 6 - images.length))
    setFiles(accepted)
    setError(accepted.length < selected.length ? 'You can use up to 6 photos per camera.' : '')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsPending(true)
    const form = new FormData(event.currentTarget)
    try {
      const uploaded: string[] = []
      for (const file of files) {
        const data = new FormData()
        data.set('file', file)
        const response = await fetch('/api/upload', { method: 'POST', body: data })
        const result = await response.json()
        if (!response.ok || !result.url) throw new Error(result.message || 'An image could not be uploaded.')
        uploaded.push(result.url as string)
      }

      const result = await saveCameraRental({
        id: rental?.id,
        title: String(form.get('title') || ''),
        description: String(form.get('description') || ''),
        specifications: String(form.get('specifications') || '').split('\n').map((item) => item.trim()).filter(Boolean),
        dailyRate: Number(form.get('dailyRate')),
        images: [...images, ...uploaded],
        pickupLocation: String(form.get('pickupLocation') || ''),
        availabilityStart: String(form.get('availabilityStart') || ''),
        availabilityEnd: String(form.get('availabilityEnd') || '') || null,
        isActive: form.get('isActive') === 'on',
      })
      if (!result.ok) throw new Error(result.message)
      onSaved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Camera details could not be saved.')
    } finally {
      setIsPending(false)
    }
  }

  return (
    <div className="editor-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="listing-editor rental-editor" role="dialog" aria-modal="true" aria-labelledby="rental-editor-title">
        <div className="editor-heading"><div><p className="section-kicker">CAMERA RENTAL</p><h2 id="rental-editor-title">{rental ? 'Edit camera' : 'Add a camera'}</h2></div><button className="icon-button" type="button" aria-label="Close editor" onClick={onClose}><X aria-hidden="true" /></button></div>
        <form className="editor-form" onSubmit={(event) => void handleSubmit(event)}>
          <label className="photo-dropzone"><input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple onChange={chooseFiles} aria-label="Upload camera photos" /><span className="upload-icon"><UploadCloud aria-hidden="true" /></span><strong>Add camera photos</strong><small>JPG, PNG, WebP or AVIF · max 8 MB each · up to 6 photos</small><span className="button button-light"><ImagePlus aria-hidden="true" /> Choose photos</span></label>
          {images.length > 0 && <div className="existing-images">{images.map((image, index) => <div className="existing-image" key={image}><img src={image} alt={`Camera photo ${index + 1}`} /><button type="button" aria-label={`Remove photo ${index + 1}`} onClick={() => setImages((current) => current.filter((item) => item !== image))}><X aria-hidden="true" /></button></div>)}</div>}
          <label className="form-label rental-editor-label">Camera listing title<input name="title" required minLength={3} maxLength={100} defaultValue={rental?.title} placeholder="e.g. GoPro HERO12 Black" /></label>
          <label className="form-label rental-editor-label">Description<textarea name="description" rows={3} required minLength={12} maxLength={2000} defaultValue={rental?.description} placeholder="Describe the camera, included accessories and rental details." /></label>
          <label className="form-label rental-editor-label">Specifications <small>Enter one specification per line.</small><textarea name="specifications" rows={5} required defaultValue={rental?.specifications.join('\n')} placeholder={'5.3K video\\nWaterproof to 10 m\\n2 batteries included'} /></label>
          <label className="form-label rental-editor-label">Rental price per day (₹)<input name="dailyRate" type="number" min="1" step="1" required defaultValue={rental?.dailyRate} placeholder="e.g. 800" /></label>
          <label className="form-label rental-editor-label">Exact camera pickup location<textarea name="pickupLocation" rows={3} minLength={10} maxLength={500} required defaultValue={rental?.pickupLocation} placeholder="Building, street, locality, Bengaluru, PIN code" /></label>
          <div className="editor-field-grid rental-date-fields">
            <label className="form-label">Available from<input name="availabilityStart" type="date" required defaultValue={rental?.availabilityStart ?? todayInBengaluru} /></label>
            <label className="form-label">Available through <small>Optional end date</small><input name="availabilityEnd" type="date" defaultValue={rental?.availabilityEnd ?? ''} /></label>
          </div>
          <label className="feature-toggle"><input name="isActive" type="checkbox" defaultChecked={rental?.isActive ?? true} /><span><strong>Show this camera for bookings</strong><small>Turn off to hide it from customers without deleting its booking history.</small></span></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="editor-footer"><button className="button button-light" type="button" onClick={onClose}>Cancel</button><button className="button button-dark" type="submit" disabled={isPending}>{isPending ? <LoaderCircle className="spinner" aria-hidden="true" /> : <Check aria-hidden="true" />}{rental ? 'Save camera' : 'Publish camera'}</button></div>
        </form>
      </section>
    </div>
  )
}
