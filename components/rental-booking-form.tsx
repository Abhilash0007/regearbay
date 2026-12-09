'use client'

import Link from 'next/link'
import { ArrowRight, CalendarDays, CheckCircle2, LoaderCircle, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { requestCameraRentalBooking } from '@/app/actions/rentals'

const idOptions = [
  ['aadhaar', 'Aadhaar card'],
  ['driving_license', 'Driving licence'],
  ['voter_id', 'Voter ID'],
  ['passport', 'Passport'],
] as const

function currentIndiaDatetime() {
  return new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }).slice(0, 16).replace(' ', 'T')
}

export function RentalBookingForm({ rentalId, dailyRate, userName }: { rentalId: string; dailyRate: number; userName: string | null }) {
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [pickupValue, setPickupValue] = useState('')
  const [returnValue, setReturnValue] = useState('')
  const minDateTime = currentIndiaDatetime()
  const rentalDays = pickupValue && returnValue
    ? Math.max(0, Math.ceil((new Date(returnValue).getTime() - new Date(pickupValue).getTime()) / 86400000))
    : 0

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsPending(true)
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    try {
      const result = await requestCameraRentalBooking({
        rentalId,
        customerName: String(form.get('customerName') || ''),
        phone: String(form.get('phone') || ''),
        address: String(form.get('address') || ''),
        idType: String(form.get('idType') || ''),
        idWillBeShownAtPickup: form.get('idWillBeShownAtPickup') === 'on',
        pickupAt: String(form.get('pickupAt') || ''),
        returnAt: String(form.get('returnAt') || ''),
      })
      if (result.ok) {
        setSubmitted(true)
        formElement.reset()
      } else {
        setError(result.message)
      }
    } catch {
      setError('Your booking request could not be sent. Please try again.')
    } finally {
      setIsPending(false)
    }
  }

  if (submitted) {
    return (
      <div className="rental-booking-success" role="status">
        <CheckCircle2 aria-hidden="true" />
        <h3>Request sent to regearbay</h3>
        <p>Your dates are held while the admin reviews your request. Check <Link href="/my-rentals">My rentals</Link> for updates.</p>
      </div>
    )
  }

  return (
    <form className="rental-booking-form" onSubmit={(event) => void handleSubmit(event)}>
      <div className="rental-booking-form-heading">
        <div><p className="section-kicker">BOOK THIS CAMERA</p><h2>Choose your dates</h2></div>
        <CalendarDays aria-hidden="true" />
      </div>
      <div className="rental-datetime-grid">
        <label className="form-label">Pickup date & time<input name="pickupAt" type="datetime-local" min={minDateTime} required value={pickupValue} onChange={(event) => setPickupValue(event.currentTarget.value)} /></label>
        <label className="form-label">Return date & time<input name="returnAt" type="datetime-local" min={pickupValue || minDateTime} required value={returnValue} onChange={(event) => setReturnValue(event.currentTarget.value)} /></label>
      </div>
      {rentalDays > 0 && <p className="rental-price-estimate"><span>Estimated rental · {rentalDays} day{rentalDays === 1 ? '' : 's'}</span><strong>{new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(dailyRate * rentalDays)}</strong></p>}
      <label className="form-label">Your name<input name="customerName" autoComplete="name" required minLength={2} maxLength={100} defaultValue={userName || ''} /></label>
      <label className="form-label">Phone number<input name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={24} placeholder="+91 98765 43210" /></label>
      <label className="form-label">Your address<textarea name="address" autoComplete="street-address" rows={3} minLength={10} maxLength={500} required placeholder="Enter your current address" /></label>
      <label className="form-label">Government ID you will show at pickup<select name="idType" required defaultValue=""><option value="" disabled>Select an ID type</option>{idOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
      <label className="rental-id-consent"><input name="idWillBeShownAtPickup" type="checkbox" required /><span>I will show this valid government ID in person when collecting the camera.</span></label>
      <p className="rental-id-privacy"><ShieldCheck size={16} aria-hidden="true" /> We do not collect or store your ID number or a photo of your ID.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-dark rental-submit" type="submit" disabled={isPending}>
        {isPending ? <LoaderCircle className="spinner" aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
        {isPending ? 'Sending request…' : 'Request booking'}
      </button>
      <p className="rental-booking-note">Your booking is pending until the regearbay admin approves it. No online payment is taken here.</p>
    </form>
  )
}
