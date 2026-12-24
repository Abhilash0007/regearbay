'use client'

import { useState, type FormEvent } from 'react'
import { LoaderCircle, Save } from 'lucide-react'
import { updateProfilePhone } from '@/app/actions/profile'

export function CustomerProfileForm({ initialPhone }: { initialPhone: string | null }) {
  const [phone, setPhone] = useState(initialPhone ?? '')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')
    setIsSaving(true)

    try {
      const result = await updateProfilePhone(phone)
      if (!result.ok) {
        setError(result.message)
        return
      }

      setPhone(result.phone ?? '')
      setMessage('Your phone number has been saved.')
    } catch {
      setError('Your phone number could not be saved. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className="customer-profile-card" aria-labelledby="customer-profile-title">
      <div>
        <p className="section-kicker">PROFILE DETAILS</p>
        <h2 id="customer-profile-title">Contact phone</h2>
        <p>Keep your number current so the store can contact you about orders and requests.</p>
      </div>
      <form className="customer-profile-form" onSubmit={handleSubmit}>
        <label className="form-label" htmlFor="profile-phone">Phone number</label>
        <div className="customer-profile-control">
          <input
            id="profile-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => setPhone(event.currentTarget.value)}
            maxLength={24}
            pattern="[+0-9 ()-]{8,24}"
            title="Enter a phone number with country code, using 8 to 15 digits."
            placeholder="+91 98765 43210"
          />
          <button className="button button-dark" type="submit" disabled={isSaving}>
            {isSaving ? <LoaderCircle className="spinner" size={16} aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
            Save phone
          </button>
        </div>
        {message && <p className="customer-profile-success" role="status">{message}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </section>
  )
}
