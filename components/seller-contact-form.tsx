'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Check, LoaderCircle } from 'lucide-react'
import { updateSellerContact } from '@/app/actions/listings'

export function SellerContactForm({ listingId, initialValue = '', isPublic = false }: { listingId: string; initialValue?: string; isPublic?: boolean }) {
  const router = useRouter()
  const [value, setValue] = useState(initialValue)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    setIsSaving(true)
    const result = await updateSellerContact(listingId, value)
    setIsSaving(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setNotice('Your WhatsApp number is saved.')
    router.refresh()
  }

  return (
    <form className="seller-contact-form" onSubmit={handleSubmit}>
      <label className="form-label" htmlFor={`seller-whatsapp-${listingId}`}>Your WhatsApp number <span>{isPublic ? 'Shown on your listing' : 'Private to the store admin'}</span></label>
      <div className="seller-contact-control">
        <input
          id={`seller-whatsapp-${listingId}`}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={24}
          pattern="[+0-9 ()-]{8,24}"
          value={value}
          onChange={(event) => setValue(event.currentTarget.value)}
          placeholder="+91 98765 43210"
          required
        />
        <button className="button button-light" type="submit" disabled={isSaving}>
          {isSaving ? <LoaderCircle className="spinner" aria-hidden="true" /> : <Check aria-hidden="true" />}
          Save number
        </button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="seller-contact-success" role="status">{notice}</p>}
    </form>
  )
}
