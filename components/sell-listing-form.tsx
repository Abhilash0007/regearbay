
'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  ArrowRight,
  Check,
  ImagePlus,
  LoaderCircle,
  MapPin,
  Rotate3D,
  ShieldCheck,
  UploadCloud,
  X,
} from 'lucide-react'
import { submitSellerListing, verifyBengaluruPincode } from '@/app/actions/listings'
import { listingCategories } from '@/lib/categories'
import { DeviceTestingForm } from '@/components/device-testing-form'
import { readDeviceTestResults } from '@/lib/device-testing'
import { uploadListingImages } from '@/lib/upload-listing-images'

const conditions = ['Like new', 'Very good', 'Good', 'Fair']

export function SellListingForm({ sellerId }: { sellerId: string }) {
  const photoInputRef = useRef<HTMLInputElement>(null)
  const framesInputRef = useRef<HTMLInputElement>(null)
  const [pincode, setPincode] = useState('')
  const [verifiedPincode, setVerifiedPincode] = useState('')
  const [verificationMessage, setVerificationMessage] = useState('')
  const [pincodeError, setPincodeError] = useState('')

  const [files, setFiles] = useState<File[]>([])
  const [previews, setPreviews] = useState<string[]>([])

  const [files360, setFiles360] = useState<File[]>([])
  const [previews360, setPreviews360] = useState<string[]>([])

  const [error, setError] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file))
    setPreviews(urls)

    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [files])

  // Create and clean up local previews for the selected 360-degree frames.
  useEffect(() => {
    const urls = files360.map((file) => URL.createObjectURL(file))
    setPreviews360(urls)

    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [files360])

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
    setError(
      accepted.length < selected.length
        ? 'Choose up to 6 regular photos for your listing.'
        : '',
    )

    event.currentTarget.value = ''
  }

  function removePhoto(index: number) {
    setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))
    setError('')
  }

  function handle360FilesChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.currentTarget.files ?? [])
    const remainingSlots = Math.max(0, 36 - files360.length)
    const accepted = selected.slice(0, remainingSlots)

    setFiles360((current) => [...current, ...accepted])

    if (accepted.length < selected.length) {
      setError('A 360° gallery can contain a maximum of 36 frames.')
    } else {
      setError('')
    }

    event.currentTarget.value = ''
  }

  function remove360Frame(index: number) {
    setFiles360((current) => current.filter((_, frameIndex) => frameIndex !== index))
    setError('')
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
    const sellerWhatsappNumber = String(formData.get('sellerWhatsappNumber') || '').trim()

    if (!sellerWhatsappNumber) {
      setError('Enter your mobile / WhatsApp number to submit your listing.')
      return
    }

    if (compareAtPrice && Number(compareAtPrice) <= price) {
      setError('Original price must be higher than the asking price.')
      return
    }

    setIsSubmitting(true)

    try {
      // Upload the regular product photos.
      const sellerFolder = `seller-submissions/${sellerId}` as const
      const images = await uploadListingImages(files, sellerFolder)

      // Upload optional 360-degree rotation frames separately.
      const images360 = files360.length
        ? await uploadListingImages(files360, sellerFolder)
        : []

      const result = await submitSellerListing({
        title: String(formData.get('title') || ''),
        brand: String(formData.get('brand') || ''),
        category: String(formData.get('category') || ''),
        condition: String(formData.get('condition') || ''),
        ownershipType: String(formData.get('ownershipType') || 'pre_owned'),
        billAvailable: formData.get('billAvailable') === 'on',
        boxAvailable: formData.get('boxAvailable') === 'on',
        price: Number(formData.get('price')),
        compareAtPrice: formData.get('compareAtPrice')
          ? Number(formData.get('compareAtPrice'))
          : null,
        description: String(formData.get('description') || ''),
        specifications: String(formData.get('specifications') || '')
          .split('\n')
          .map((item) => item.trim())
          .filter(Boolean),
        deviceTestResults: readDeviceTestResults(formData),
        pincode,
        sellerWhatsappNumber,
        sellerContactPublic: formData.get('sellerContactPublic') === 'on',
        images,
        images360,
      })

      if (!result.ok) throw new Error(result.message)

      setSubmitted(true)
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Your listing could not be submitted. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <section className="sell-success" role="status" aria-labelledby="sell-success-title">
        <span className="sell-success-icon">
          <Check aria-hidden="true" />
        </span>
        <p className="section-kicker">SUBMITTED FOR REVIEW</p>
        <h2 id="sell-success-title">Your gear is in good hands.</h2>
        <p>
          Your listing is private while the admin reviews it. Track its status and see
          updates in My listings.
        </p>
        <Link className="button button-dark" href="/my-listings">
          View my listings <ArrowRight aria-hidden="true" />
        </Link>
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
        <span className="sell-form-mark">
          <MapPin aria-hidden="true" />
        </span>
      </div>

      <form className="sell-form" onSubmit={handleSubmit}>
        <div className="photo-dropzone">
          <input
            ref={photoInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple
            onChange={handleFilesChange}
            aria-label="Upload product photos"
            hidden
          />
          <span className="upload-icon">
            <UploadCloud aria-hidden="true" />
          </span>
          <strong>Add clear product photos</strong>
          <small>JPG, PNG, WebP or AVIF · up to 6 photos · max 8 MB each</small>
          <button
            className="button button-light"
            type="button"
            onClick={() => photoInputRef.current?.click()}
            disabled={isSubmitting}
          >
            <ImagePlus aria-hidden="true" /> Choose photos
          </button>
          <span className="selected-files">{files.length}/6 photos selected</span>
        </div>

        {previews.length > 0 && (
          <div
            className="sell-photo-previews"
            role="group"
            aria-label="Selected listing photos"
          >
            {previews.map((preview, index) => (
              <div className="sell-photo-preview" key={preview}>
                <img src={preview} alt={`Listing photo ${index + 1}`} />
                <button
                  type="button"
                  aria-label={`Remove listing photo ${index + 1}`}
                  onClick={() => removePhoto(index)}
                  disabled={isSubmitting}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}

        <section className="sell-360-upload" aria-labelledby="sell-360-title">
          <div className="sell-360-heading">
            <span className="sell-360-icon">
              <Rotate3D aria-hidden="true" />
            </span>
            <div>
              <h3 id="sell-360-title">Add a 360° product view</h3>
              <p>Optional · Upload up to 36 sequential product photos.</p>
            </div>
          </div>

          <input
            ref={framesInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple
            onChange={handle360FilesChange}
            disabled={files360.length >= 36 || isSubmitting}
            aria-label="Upload 360-degree product frames"
            hidden
          />
          <button
            className="sell-360-dropzone"
            type="button"
            onClick={() => framesInputRef.current?.click()}
            disabled={files360.length >= 36 || isSubmitting}
          >
            <UploadCloud aria-hidden="true" />
            <span>
              <strong>
                {files360.length >= 36
                  ? 'Maximum 36 frames selected'
                  : 'Choose 360° frames'}
              </strong>
              <small>JPG, PNG, WebP or AVIF · max 8 MB each</small>
            </span>
            <span className="sell-360-count">{files360.length}/36</span>
          </button>

          {previews360.length > 0 && (
            <div className="sell-360-preview">
              {previews360.map((preview, index) => (
                <div className="sell-360-frame" key={`${preview}-${index}`}>
                  <img src={preview} alt={`360-degree frame ${index + 1}`} />
                  <span>{index + 1}</span>
                  <button
                    type="button"
                    aria-label={`Remove 360-degree frame ${index + 1}`}
                    onClick={() => remove360Frame(index)}
                    disabled={isSubmitting}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <p className="sell-360-help">
            Select frames in rotation order, starting from the front of the product.
            Buyers will be able to drag the product to rotate it.
          </p>
        </section>

        <div className="sell-field-grid">
          <label className="form-label">
            Listing title
            <input name="title" required minLength={3} maxLength={100} placeholder="e.g. GoPro HERO11 Black" />
          </label>
          <label className="form-label">
            Brand
            <input name="brand" required maxLength={60} placeholder="e.g. GoPro" />
          </label>
        </div>

        <div className="sell-field-grid">
          <label className="form-label">
            Category
            <select name="category" defaultValue={listingCategories[0]}>
              {listingCategories.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="form-label">
            Condition
            <select name="condition" defaultValue={conditions[1]}>
              {conditions.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
        </div>

        <div className="sell-field-grid">
          <label className="form-label">
            Item type
            <select name="ownershipType" defaultValue="pre_owned">
              <option value="pre_owned">Pre-owned</option>
              <option value="new">New</option>
            </select>
          </label>
          <div className="listing-check-group">
            <label><input type="checkbox" name="billAvailable" /> Original bill available</label>
            <label><input type="checkbox" name="boxAvailable" /> Original box available</label>
          </div>
        </div>

        <div className="sell-field-grid">
          <label className="form-label">
            Asking price (₹)
            <input name="price" type="number" min="1" step="1" required placeholder="e.g. 18000" />
          </label>
          <label className="form-label">
            Original price (₹)
            <input name="compareAtPrice" type="number" min="1" step="1" placeholder="Optional" />
          </label>
        </div>

        <label className="form-label">
          Your mobile / WhatsApp number (required)
          <input
            name="sellerWhatsappNumber"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            aria-required="true"
            maxLength={24}
            pattern="[+0-9 ()-]{8,24}"
            placeholder="+91 98765 43210"
            required
          />
          <small className="sell-field-help">
            Include your country code. The store admin can see this number; it is public
            only if you opt in below.
          </small>
        </label>

        <div className="listing-check-group">
          <label>
            <input type="checkbox" name="sellerContactPublic" />
            Show my WhatsApp number on my approved listing so buyers can contact me directly.
          </label>
        </div>

        <label className="form-label">
          Description
          <textarea
            name="description"
            required
            minLength={12}
            maxLength={2000}
            rows={4}
            placeholder="Share what is included, how it works and any signs of use."
          />
        </label>

        <label className="form-label">
          Key specifications
          <small>Optional. Add one per line as “Name: value”, such as “RAM: 8 GB”.</small>
          <textarea
            name="specifications"
            rows={4}
            maxLength={2600}
            placeholder={'RAM: 8 GB\nStorage: 256 GB\nProcessor: A16 Bionic'}
          />
        </label>

        <DeviceTestingForm />

        <div className="sell-pincode-field">
          <label className="form-label" htmlFor="seller-pincode">Bengaluru PIN code</label>
          <div className="sell-pincode-control">
            <input
              id="seller-pincode"
              name="pincode"
              type="text"
              inputMode="numeric"
              autoComplete="postal-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={pincode}
              onChange={handlePincodeChange}
              placeholder="6-digit PIN code"
              aria-describedby="pincode-help pincode-feedback"
              aria-invalid={Boolean(pincodeError)}
              required
            />
            <button
              className="button button-light"
              type="button"
              onClick={handleVerifyPincode}
              disabled={isVerifying || pincode.length !== 6}
            >
              {isVerifying
                ? <LoaderCircle className="spinner" aria-hidden="true" />
                : <MapPin aria-hidden="true" />}
              Verify PIN
            </button>
          </div>
          <small id="pincode-help" className="sell-field-help">
            Only valid Bengaluru, Karnataka PIN codes can be listed. Your exact PIN is
            shared with the admin only.
          </small>
          <p
            id="pincode-feedback"
            className={verificationMessage ? 'pincode-success' : 'pincode-feedback'}
            role={pincodeError ? 'alert' : verificationMessage ? 'status' : undefined}
          >
            {verificationMessage || pincodeError}
          </p>
        </div>

        <div className="sell-privacy-note">
          <ShieldCheck aria-hidden="true" />
          <p>
            <strong>Your PIN stays private.</strong> Only the store admin can see your
            PIN code. Your WhatsApp number appears on the public listing only if you
            opt in above; otherwise buyers see the store contact.
          </p>
        </div>

        {error && <p role="alert" className="form-error">{error}</p>}

        <button
          className="button button-dark sell-submit"
          type="submit"
          disabled={isSubmitting || isVerifying}
        >
          {isSubmitting
            ? <LoaderCircle className="spinner" aria-hidden="true" />
            : <Check aria-hidden="true" />}
          Submit for admin review <ArrowRight aria-hidden="true" />
        </button>
      </form>
    </section>
  )
}
