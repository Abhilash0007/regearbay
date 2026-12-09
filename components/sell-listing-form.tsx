'use client'

import Link from 'next/link'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { ArrowRight, Check, ImagePlus, LoaderCircle, MapPin, ShieldCheck, UploadCloud } from 'lucide-react'
import { submitSellerListing, verifyBengaluruPincode } from '@/app/actions/listings'
import { listingCategories } from '@/lib/categories'
import { DeviceTestingForm } from '@/components/device-testing-form'
import { readDeviceTestResults } from '@/lib/device-testing'

const conditions = ['Like new', 'Very good', 'Good', 'Fair']

export function SellListingForm() {
  const [pincode, setPincode] = useState('')
  const [verifiedPincode, setVerifiedPincode] = useState('')
  const [verificationMessage, setVerificationMessage] = useState('')
  const [pincodeError, setPincodeError] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [fileNames, setFileNames] = useState('')
  const [error, setError] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  function handlePincodeChange(event: ChangeEvent<HTMLInputElement>) {
    const nextPincode = event.currentTarget.value.replace(/\D/g, '').slice(0, 6)
    setPincode(nextPincode)
    setVerifiedPincode('')
    setVerificationMessage('')
    setPincodeError('')
    setError('')
  }

  function handleFilesChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.currentTarget.files ?? [])
    const accepted = selected.slice(0, 6)
    setFiles(accepted)
    setFileNames(accepted.map((file) => file.name).join(', '))
    setError(accepted.length < selected.length ? 'Choose up to 6 photos for your listing.' : '')
  }

  async function handleVerifyPincode() {
    setError('')
    setPincodeError('')
    setVerificationMessage('')
    setVerifiedPincode('')
    setIsVerifying(true)
    try {
      const result = await verifyBengaluruPincode(pincode)
      if (!result.ok) {
        setPincodeError(result.message)
        return
      }
      setVerifiedPincode(pincode)
      setVerificationMessage('PIN code verified for Bengaluru, Karnataka.')
    } catch {
      setPincodeError('We could not verify that PIN code right now. Please try again.')
    } finally {
      setIsVerifying(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (!pincode || verifiedPincode !== pincode) {
      setPincodeError('Verify a Bengaluru PIN code before submitting your listing.')
      return
    }
    if (!files.length) {
      setError('Add at least one clear photo of your gadget.')
      return
    }

    const formData = new FormData(event.currentTarget)
    const price = Number(formData.get('price'))
    const compareAtPrice = String(formData.get('compareAtPrice') || '')
    if (compareAtPrice && Number(compareAtPrice) <= price) {
      setError('Original price must be higher than the asking price.')
      return
    }

    setIsSubmitting(true)
    try {
      const images: string[] = []
      for (const file of files) {
        const imageData = new FormData()
        imageData.set('file', file)
        const response = await fetch('/api/upload', { method: 'POST', body: imageData })
        const uploadResult = await response.json()
        if (!response.ok || typeof uploadResult.url !== 'string') {
          throw new Error(uploadResult.message || 'A photo could not be uploaded.')
        }
        images.push(uploadResult.url)
      }

      const result = await submitSellerListing({
        title: String(formData.get('title') || ''),
        brand: String(formData.get('brand') || ''),
        category: String(formData.get('category') || ''),
        condition: String(formData.get('condition') || ''),
        ownershipType: String(formData.get('ownershipType') || 'pre_owned'),
        billAvailable: formData.get('billAvailable') === 'on',
        boxAvailable: formData.get('boxAvailable') === 'on',
        price: Number(formData.get('price')),
        compareAtPrice: formData.get('compareAtPrice') ? Number(formData.get('compareAtPrice')) : null,
        description: String(formData.get('description') || ''),
        specifications: String(formData.get('specifications') || '').split('\n').map((item) => item.trim()).filter(Boolean),
        deviceTestResults: readDeviceTestResults(formData),
        pincode,
        sellerWhatsappNumber: String(formData.get('sellerWhatsappNumber') || ''),
        sellerContactPublic: formData.get('sellerContactPublic') === 'on',
        images,
      })
      if (!result.ok) throw new Error(result.message)
      setSubmitted(true)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Your listing could not be submitted. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <section className="sell-success" role="status" aria-labelledby="sell-success-title">
        <span className="sell-success-icon"><Check aria-hidden="true" /></span>
        <p className="section-kicker">SUBMITTED FOR REVIEW</p>
        <h2 id="sell-success-title">Your gear is in good hands.</h2>
        <p>Your listing is private while the admin reviews it. Track its status and see updates in My listings.</p>
        <Link className="button button-dark" href="/my-listings">View my listings <ArrowRight aria-hidden="true" /></Link>
      </section>
    )
  }

  return (
    <section className="sell-form-card" aria-labelledby="sell-form-title">
      <div className="sell-form-heading">
        <div>
          <p className="section-kicker">BENGALURU SELLER LISTING</p>
          <h2 id="sell-form-title">Tell us about your gear.</h2>
          <p>Your listing stays private until the admin reviews it.</p>
        </div>
        <span className="sell-form-mark"><MapPin aria-hidden="true" /></span>
      </div>

      <form className="sell-form" onSubmit={handleSubmit}>
        <label className="photo-dropzone">
          <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple onChange={handleFilesChange} aria-label="Upload product photos" />
          <span className="upload-icon"><UploadCloud aria-hidden="true" /></span>
          <strong>Add clear product photos</strong>
          <small>JPG, PNG, WebP or AVIF · up to 6 photos · max 8 MB each</small>
          <span className="button button-light"><ImagePlus aria-hidden="true" /> Choose photos</span>
          {fileNames && <span className="selected-files">{fileNames}</span>}
        </label>

        <div className="sell-field-grid">
          <label className="form-label">Listing title<input name="title" required minLength={3} maxLength={100} placeholder="e.g. GoPro HERO11 Black" /></label>
          <label className="form-label">Brand<input name="brand" required maxLength={60} placeholder="e.g. GoPro" /></label>
        </div>
        <div className="sell-field-grid">
          <label className="form-label">Category<select name="category" defaultValue={listingCategories[0]}>{listingCategories.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="form-label">Condition<select name="condition" defaultValue={conditions[1]}>{conditions.map((item) => <option key={item}>{item}</option>)}</select></label>
        </div>
        <div className="sell-field-grid">
          <label className="form-label">Item type<select name="ownershipType" defaultValue="pre_owned"><option value="pre_owned">Pre-owned</option><option value="new">New</option></select></label>
          <div className="listing-check-group"><label><input type="checkbox" name="billAvailable" /> Original bill available</label><label><input type="checkbox" name="boxAvailable" /> Original box available</label></div>
        </div>
        <div className="sell-field-grid">
          <label className="form-label">Asking price (₹)<input name="price" type="number" min="1" step="1" required placeholder="e.g. 18000" /></label>
          <label className="form-label">Original price (₹)<input name="compareAtPrice" type="number" min="1" step="1" placeholder="Optional" /></label>
        </div>
        <label className="form-label">Your WhatsApp number<input name="sellerWhatsappNumber" type="tel" inputMode="tel" autoComplete="tel" maxLength={24} pattern="[+0-9 ()-]{8,24}" placeholder="+91 98765 43210" required /><small className="sell-field-help">Include your country code. The store admin can see this number; it is public only if you opt in below.</small></label>
        <div className="listing-check-group">
          <label><input type="checkbox" name="sellerContactPublic" /> Show my WhatsApp number on my approved listing so buyers can contact me directly.</label>
        </div>
        <label className="form-label">Description<textarea name="description" required minLength={12} maxLength={2000} rows={4} placeholder="Share what is included, how it works and any signs of use." /></label>
        <label className="form-label">Key specifications <small>Optional. Add one per line as “Name: value”, such as “RAM: 8 GB”.</small><textarea name="specifications" rows={4} maxLength={2600} placeholder={'RAM: 8 GB\nStorage: 256 GB\nProcessor: A16 Bionic'} /></label>
        <DeviceTestingForm />

        <div className="sell-pincode-field">
          <label className="form-label" htmlFor="seller-pincode">Bengaluru PIN code</label>
          <div className="sell-pincode-control">
            <input id="seller-pincode" name="pincode" type="text" inputMode="numeric" autoComplete="postal-code" pattern="[0-9]{6}" maxLength={6} value={pincode} onChange={handlePincodeChange} placeholder="6-digit PIN code" aria-describedby="pincode-help pincode-feedback" aria-invalid={Boolean(pincodeError)} required />
            <button className="button button-light" type="button" onClick={handleVerifyPincode} disabled={isVerifying || pincode.length !== 6}>
              {isVerifying ? <LoaderCircle className="spinner" aria-hidden="true" /> : <MapPin aria-hidden="true" />}
              Verify PIN
            </button>
          </div>
          <small id="pincode-help" className="sell-field-help">Only valid Bengaluru, Karnataka PIN codes can be listed. Your exact PIN is shared with the admin only.</small>
          <p id="pincode-feedback" className={verificationMessage ? 'pincode-success' : 'pincode-feedback'} role={pincodeError ? 'alert' : verificationMessage ? 'status' : undefined}>{verificationMessage || pincodeError}</p>
        </div>

        <div className="sell-privacy-note"><ShieldCheck aria-hidden="true" /><p><strong>Your PIN stays private.</strong> Only the store admin can see your PIN code. Your WhatsApp number appears on the public listing only if you opt in above; otherwise buyers see the store contact.</p></div>
        {error && <p role="alert" className="form-error">{error}</p>}
        <button className="button button-dark sell-submit" type="submit" disabled={isSubmitting || isVerifying}>
          {isSubmitting ? <LoaderCircle className="spinner" aria-hidden="true" /> : <Check aria-hidden="true" />}
          Submit for admin review <ArrowRight aria-hidden="true" />
        </button>
      </form>
    </section>
  )
}
