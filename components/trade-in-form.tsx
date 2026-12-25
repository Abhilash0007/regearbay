
'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ArrowRight,
  ArrowRightLeft,
  Check,
  ImagePlus,
  LoaderCircle,
  MapPin,
  ShieldCheck,
  UploadCloud,
  X,
} from 'lucide-react'
import { submitTradeInRequest } from '@/app/actions/trade-in'
import { verifyBengaluruPincode } from '@/app/actions/listings'
import { listingCategories } from '@/lib/categories'
import type { ProductView } from '@/lib/products'
import { uploadTradeInImages } from '@/lib/upload-trade-in-images'
import { calculateTradeInEstimate } from '@/lib/trade-in-valuation'

const conditions = [
  'Like new',
  'Very good',
  'Good',
  'Fair',
  'Not working',
] as const

const accessoryOptions = [
  'Original charger',
  'Cable',
  'Earphones',
  'Memory card',
  'Battery',
  'Protective case',
  'Other accessories',
]

type RequestType = 'sell' | 'exchange'

type CatalogueDevice = {
  id: string
  category: string
  brand: string
  model: string
  variant: string
  basePrice: number | null
  imageUrl: string | null
}

export function TradeInForm({
  userId,
  products,
  catalogue,
}: {
  userId: string
  products: ProductView[]
  catalogue: CatalogueDevice[]
}) {
  const photoInputRef = useRef<HTMLInputElement>(null)

  const [category, setCategory] = useState<string>(listingCategories[0])
  const [manualDevice, setManualDevice] = useState(false)
  const [brand, setBrand] = useState('')
  const [model, setModel] = useState('')
  const [catalogueId, setCatalogueId] = useState('')
  const [deviceVariant, setDeviceVariant] = useState('')
  const [deviceCondition, setDeviceCondition] =
    useState<(typeof conditions)[number]>('Good')

  const categoryDevices = catalogue.filter((d) => d.category === category)
  const brands = [...new Set(categoryDevices.map((d) => d.brand))].sort()
  const models = [...new Set(
    categoryDevices.filter((d) => d.brand === brand).map((d) => d.model),
  )].sort()
  const variants = categoryDevices
    .filter((d) => d.brand === brand && d.model === model)
    .sort((a, b) => a.variant.localeCompare(b.variant))

  const useManualDevice = manualDevice || categoryDevices.length === 0
  const selectedDevice = catalogue.find((d) => d.id === catalogueId)
  const estimatedTradeInValue = selectedDevice
    ? calculateTradeInEstimate(selectedDevice.basePrice, deviceCondition)
    : null

  const [requestType, setRequestType] = useState<RequestType>('sell')
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [previews, setPreviews] = useState<string[]>([])
  const [selectedAccessories, setSelectedAccessories] = useState<string[]>([])
  const [pincode, setPincode] = useState('')
  const [verifiedPincode, setVerifiedPincode] = useState('')
  const [verificationMessage, setVerificationMessage] = useState('')
  const [pincodeError, setPincodeError] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [requestId, setRequestId] = useState('')

  useEffect(() => {
    const urls = selectedFiles.map((file) => URL.createObjectURL(file))
    setPreviews(urls)

    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [selectedFiles])

  const availableProducts = products.filter(
    (product) => product.status === 'active' && product.stockCount > 0,
  )

  function handlePhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.currentTarget.files ?? [])
    const remaining = Math.max(0, 6 - selectedFiles.length)
    const accepted = selected.slice(0, remaining)

    setSelectedFiles((current) => [...current, ...accepted])

    if (accepted.length < selected.length) {
      setError('You can upload a maximum of 6 device photos.')
    } else {
      setError('')
    }

    event.currentTarget.value = ''
  }

  function removePhoto(index: number) {
    setSelectedFiles((current) =>
      current.filter((_, fileIndex) => fileIndex !== index),
    )
    setError('')
  }

  function handlePincodeChange(value: string) {
    const nextValue = value.replace(/\D/g, '').slice(0, 6)

    setPincode(nextValue)
    setVerifiedPincode('')
    setVerificationMessage('')
    setPincodeError('')
  }

  async function handleVerifyPincode() {
    setIsVerifying(true)
    setPincodeError('')
    setVerificationMessage('')
    setVerifiedPincode('')
    setError('')

    try {
      const result = await verifyBengaluruPincode(pincode)

      if (!result.ok) {
        setPincodeError(result.message)
        return
      }

      setVerifiedPincode(pincode)
      setVerificationMessage('PIN code verified for Bengaluru, Karnataka.')
    } catch {
      setPincodeError(
        'We could not verify your PIN code right now. Please try again.',
      )
    } finally {
      setIsVerifying(false)
    }
  }

  function toggleAccessory(accessory: string) {
    setSelectedAccessories((current) =>
      current.includes(accessory)
        ? current.filter((item) => item !== accessory)
        : [...current, accessory],
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (!selectedFiles.length) {
      setError('Add at least one clear photo of your device.')
      return
    }

    if (verifiedPincode !== pincode) {
      setPincodeError('Verify your Bengaluru PIN code before submitting.')
      return
    }

    const formData = new FormData(event.currentTarget)
    const requestedProductId = String(
      formData.get('requestedProductId') || '',
    )
    const customerPhone = String(formData.get('customerPhone') || '').trim()

    if (requestType === 'exchange' && !requestedProductId) {
      setError('Select the REGEARBAY product you want to exchange for.')
      return
    }

    if (!customerPhone) {
      setError('Enter your mobile / WhatsApp number to submit your request.')
      return
    }

    setIsSubmitting(true)

    try {
      const photos = await uploadTradeInImages(selectedFiles, userId)

      const purchaseYearValue = String(formData.get('purchaseYear') || '')

      const result = await submitTradeInRequest({
        requestType,
        catalogueId: useManualDevice ? null : catalogueId || null,
        category: String(formData.get('category') || ''),
        brand: String(formData.get('brand') || ''),
        model: String(formData.get('model') || ''),
        variant: String(formData.get('variant') || '') || null,
        purchaseYear: purchaseYearValue
          ? Number(purchaseYearValue)
          : null,
        deviceCondition: String(formData.get('deviceCondition') || ''),
        deviceIssues: String(formData.get('deviceIssues') || ''),
        accessories: selectedAccessories,
        billAvailable: formData.get('billAvailable') === 'on',
        boxAvailable: formData.get('boxAvailable') === 'on',
        photos,
        customerName: String(formData.get('customerName') || ''),
        customerPhone,
        pincode,
        area: String(formData.get('area') || ''),
        requestedProductId:
          requestType === 'exchange' ? requestedProductId : null,
      })

      if (!result.ok) {
        throw new Error(result.message)
      }

      setRequestId(result.requestId)
      setSubmitted(true)
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'Your request could not be submitted. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <section
        className="trade-in-success"
        role="status"
        aria-labelledby="trade-in-success-title"
      >
        <span className="trade-in-success-icon">
          <Check aria-hidden="true" />
        </span>

        <p className="section-kicker">REQUEST RECEIVED</p>

        <h2 id="trade-in-success-title">
          Your device has a new opportunity.
        </h2>

        <p>
          Your {requestType === 'sell' ? 'selling' : 'exchange'} request has
          been submitted successfully. Our team will review your details and
          contact you to arrange the next steps and physical inspection.
        </p>

        <div className="trade-in-reference">
          <small>YOUR REQUEST REFERENCE</small>
          <strong>{requestId}</strong>
        </div>

        <p className="trade-in-success-note">
          No final price or exchange value is confirmed until the device has
          been physically inspected and verified.
        </p>

        <Link className="button button-dark" href="/shop">
          Continue shopping <ArrowRight aria-hidden="true" />
        </Link>
      </section>
    )
  }

  return (
    <section className="trade-in-form-card" aria-labelledby="trade-in-form-title">
      <div className="trade-in-form-heading">
        <div>
          <p className="section-kicker">YOUR DEVICE DETAILS</p>
          <h2 id="trade-in-form-title">Let's get started.</h2>
          <p>Tell us about the device you want to pass on.</p>
        </div>

        <span className="trade-in-form-mark">
          <ArrowRightLeft aria-hidden="true" />
        </span>
      </div>

      <form className="trade-in-form" onSubmit={handleSubmit}>
        <fieldset className="trade-in-type-field">
          <legend>What would you like to do?</legend>

          <div className="trade-in-type-options">
            <label className={requestType === 'sell' ? 'is-selected' : ''}>
              <input
                type="radio"
                name="requestType"
                value="sell"
                checked={requestType === 'sell'}
                onChange={() => setRequestType('sell')}
              />
              <span>
                <strong>Sell my device</strong>
                <small>Get an offer for your old gadget.</small>
              </span>
            </label>

            <label className={requestType === 'exchange' ? 'is-selected' : ''}>
              <input
                type="radio"
                name="requestType"
                value="exchange"
                checked={requestType === 'exchange'}
                onChange={() => setRequestType('exchange')}
              />
              <span>
                <strong>Exchange my device</strong>
                <small>Trade it towards another REGEARBAY product.</small>
              </span>
            </label>
          </div>
        </fieldset>

        {requestType === 'exchange' && (
          <div className="trade-in-exchange-select">
            <label className="form-label" htmlFor="trade-in-product">
              Choose the product you want
              <select
                id="trade-in-product"
                name="requestedProductId"
                required
                defaultValue=""
              >
                <option value="" disabled>
                  Select an available product
                </option>

                {availableProducts.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.title} — ₹{product.price.toLocaleString('en-IN')}
                  </option>
                ))}
              </select>
            </label>

            {availableProducts.length === 0 && (
              <p className="trade-in-field-help">
                There are currently no available products to select for an
                exchange. You can still submit a selling request.
              </p>
            )}

            <p className="trade-in-field-help">
              Your device value will be assessed after physical inspection.
              The exchange difference, if any, will be confirmed by our team.
            </p>
          </div>
        )}

        <div className="trade-in-section-heading">
          <h3>About your device</h3>
          <p>Provide accurate details so we can assess it properly.</p>
        </div>

        <div className="trade-in-field-grid">
          <label className="form-label">
            Category
            <select
              name="category"
              value={category}
              required
              onChange={(event) => {
                setCategory(event.target.value)
                setBrand('')
                setModel('')
                setCatalogueId('')
                setDeviceVariant('')
                setManualDevice(false)
              }}
            >
              {listingCategories.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>

          {categoryDevices.length > 0 && (
            <label className="form-label">
              Device entry
              <select
                value={manualDevice ? 'manual' : 'catalogue'}
                onChange={(event) => {
                  setManualDevice(event.target.value === 'manual')
                  setBrand('')
                  setModel('')
                  setCatalogueId('')
                  setDeviceVariant('')
                }}
              >
                <option value="catalogue">Select from catalogue</option>
                <option value="manual">Device not listed</option>
              </select>
            </label>
          )}
        </div>

        {useManualDevice ? (
          <>
            <p className="trade-in-field-help">
              Enter your device details manually. Our team will assess its value.
            </p>
            <div className="trade-in-field-grid">
              <label className="form-label">
                Brand
                <input name="brand" required maxLength={60}
                  placeholder="e.g. Apple, Samsung, GoPro" />
              </label>
              <label className="form-label">
                Model
                <input name="model" required maxLength={100}
                  placeholder="e.g. iPhone 15 Pro" />
              </label>
            </div>
            <label className="form-label">
              Variant
              <input name="variant" maxLength={100}
                placeholder="e.g. 256 GB, Black" />
            </label>
          </>
        ) : (
          <>
            <div className="trade-in-field-grid">
              <label className="form-label">
                Brand
                <select
                  value={brand}
                  required
                  onChange={(event) => {
                    setBrand(event.target.value)
                    setModel('')
                    setCatalogueId('')
                    setDeviceVariant('')
                  }}
                >
                  <option value="">Select brand</option>
                  {brands.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </label>

              <label className="form-label">
                Model
                <select
                  value={model}
                  required
                  disabled={!brand}
                  onChange={(event) => {
                    setModel(event.target.value)
                    setCatalogueId('')
                    setDeviceVariant('')
                  }}
                >
                  <option value="">Select model</option>
                  {models.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="form-label">
              Variant
              <select
                value={catalogueId}
                required
                disabled={!model}
                onChange={(event) => {
                  const selected = variants.find(
                    (device) => device.id === event.target.value,
                  )
                  setCatalogueId(event.target.value)
                  setDeviceVariant(
                    selected && selected.variant !== 'Configuration to be confirmed'
                      ? selected.variant
                      : '',
                  )
                }}
              >
                <option value="">Select catalogue entry</option>
                {variants.map((device) => (
                  <option key={device.id} value={device.id}>
                    {device.variant === 'Configuration to be confirmed'
                      ? 'Enter configuration manually'
                      : device.variant}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-label">
              Actual variant / configuration
              <input
                name="variant"
                value={deviceVariant}
                onChange={(event) => setDeviceVariant(event.target.value)}
                required
                maxLength={100}
                disabled={!catalogueId}
                placeholder="e.g. 8 GB RAM, 256 GB storage, Black"
              />
            </label>

            <input type="hidden" name="brand" value={selectedDevice?.brand ?? ''} />
            <input type="hidden" name="model" value={selectedDevice?.model ?? ''} />

            <p className="trade-in-field-help">
              Cannot find your device? Choose “Device not listed” above.
            </p>

            {selectedDevice && (
              <section className="trade-in-selected-device" aria-live="polite">
                <div className="trade-in-selected-device-image">
                  {selectedDevice.imageUrl ? (
                    <img
                      src={selectedDevice.imageUrl}
                      alt={`${selectedDevice.brand} ${selectedDevice.model}`}
                    />
                  ) : (
                    <ImagePlus aria-hidden="true" />
                  )}
                </div>

                <div className="trade-in-selected-device-details">
                  <span className="trade-in-selected-device-label">
                    SELECTED DEVICE
                  </span>
                  <strong>
                    {selectedDevice.brand} {selectedDevice.model}
                  </strong>
                  <span>{deviceVariant || selectedDevice.variant}</span>
                  <div className="trade-in-estimate">
                    <span>Estimated trade-in value</span>
                    <strong>
                      {estimatedTradeInValue !== null
                        ? `₹${estimatedTradeInValue.toLocaleString('en-IN')}`
                        : 'Estimate being prepared'}
                    </strong>
                  </div>
                </div>
              </section>
            )}
          </>
        )}

        <div className="trade-in-field-grid">
          <label className="form-label">
            Purchase year
            <input
              name="purchaseYear"
              type="number"
              min="1990"
              max={new Date().getFullYear()}
              step="1"
              placeholder="Optional"
            />
          </label>

          <label className="form-label">
            Device condition
            <select
              name="deviceCondition"
              value={deviceCondition}
              onChange={(event) => setDeviceCondition(
                event.target.value as (typeof conditions)[number],
              )}
              required
            >
              {conditions.map((condition) => (
                <option key={condition} value={condition}>
                  {condition}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="form-label">
          Known issues or damage
          <textarea
            name="deviceIssues"
            rows={3}
            maxLength={1000}
            placeholder="Mention scratches, dents, battery issues, repairs or other faults. Write 'None' if there are no known issues."
          />
        </label>

        <fieldset className="trade-in-accessories">
          <legend>What accessories are included?</legend>

          <div className="trade-in-accessory-grid">
            {accessoryOptions.map((accessory) => (
              <label key={accessory}>
                <input
                  type="checkbox"
                  checked={selectedAccessories.includes(accessory)}
                  onChange={() => toggleAccessory(accessory)}
                />
                <span>{accessory}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="trade-in-document-options">
          <label>
            <input type="checkbox" name="billAvailable" />
            Original purchase bill available
          </label>

          <label>
            <input type="checkbox" name="boxAvailable" />
            Original box available
          </label>
        </div>

        <div className="trade-in-section-heading">
          <h3>Device photos</h3>
          <p>
            Add clear photos of the front, back, sides and any visible damage.
          </p>
        </div>

        <div className="trade-in-photo-upload">
          <input
            ref={photoInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple
            onChange={handlePhotoChange}
            aria-label="Upload device photos"
            hidden
          />

          <span className="trade-in-upload-icon">
            <UploadCloud aria-hidden="true" />
          </span>

          <strong>Show us your device</strong>
          <small>
            JPG, PNG, WebP or AVIF · Up to 6 photos · Maximum 8 MB each
          </small>

          <button
            className="button button-light"
            type="button"
            onClick={() => photoInputRef.current?.click()}
            disabled={isSubmitting || selectedFiles.length >= 6}
          >
            <ImagePlus aria-hidden="true" />
            Choose photos
          </button>

          <span className="trade-in-photo-count">
            {selectedFiles.length}/6 photos selected
          </span>
        </div>

        {previews.length > 0 && (
          <div className="trade-in-photo-previews">
            {previews.map((preview, index) => (
              <div className="trade-in-photo-preview" key={preview}>
                <img src={preview} alt={`Device photo ${index + 1}`} />

                <button
                  type="button"
                  aria-label={`Remove photo ${index + 1}`}
                  onClick={() => removePhoto(index)}
                  disabled={isSubmitting}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="trade-in-section-heading">
          <h3>Your contact and location</h3>
          <p>Our team will use these details to arrange an inspection.</p>
        </div>

        <label className="form-label">
          Your full name
          <input
            name="customerName"
            required
            minLength={2}
            maxLength={100}
            autoComplete="name"
            placeholder="Enter your name"
          />
        </label>

        <label className="form-label">
          Mobile / WhatsApp number (required)
          <input
            name="customerPhone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            aria-required="true"
            required
            maxLength={24}
            pattern="[+0-9 ()-]{8,24}"
            placeholder="+91 98765 43210"
          />
          <small className="trade-in-field-help">
            Include your country code. This number is visible only to the
            REGEARBAY team.
          </small>
        </label>

        <label className="form-label">
          Locality / Area
          <input
            name="area"
            required
            minLength={2}
            maxLength={120}
            placeholder="e.g. Indiranagar, Whitefield, Jayanagar"
          />
        </label>

        <div className="trade-in-pincode-field">
          <label className="form-label" htmlFor="trade-in-pincode">
            Bengaluru PIN code
          </label>

          <div className="trade-in-pincode-control">
            <input
              id="trade-in-pincode"
              name="pincode"
              type="text"
              inputMode="numeric"
              autoComplete="postal-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={pincode}
              onChange={(event) => handlePincodeChange(event.currentTarget.value)}
              placeholder="6-digit PIN code"
              aria-describedby="trade-in-pincode-help trade-in-pincode-feedback"
              aria-invalid={Boolean(pincodeError)}
              required
            />

            <button
              className="button button-light"
              type="button"
              onClick={handleVerifyPincode}
              disabled={isVerifying || pincode.length !== 6 || isSubmitting}
            >
              {isVerifying ? (
                <LoaderCircle className="spinner" aria-hidden="true" />
              ) : (
                <MapPin aria-hidden="true" />
              )}
              Verify PIN
            </button>
          </div>

          <small
            id="trade-in-pincode-help"
            className="trade-in-field-help"
          >
            Only Bengaluru, Karnataka PIN codes are accepted. Your exact PIN
            is shared with the REGEARBAY team only.
          </small>

          <p
            id="trade-in-pincode-feedback"
            className={
              verificationMessage
                ? 'trade-in-pincode-success'
                : 'trade-in-pincode-error'
            }
            role={
              pincodeError
                ? 'alert'
                : verificationMessage
                  ? 'status'
                  : undefined
            }
          >
            {verificationMessage || pincodeError}
          </p>
        </div>

        <div className="trade-in-privacy-note">
          <ShieldCheck aria-hidden="true" />
          <p>
            <strong>Your information stays private.</strong>
            <br />
            Your contact details, PIN code and device photos are shared with
            the REGEARBAY team to review your request and arrange inspection.
          </p>
        </div>

        <div className="trade-in-inspection-note">
          <strong>How valuation works</strong>
          <p>
            Submitting this form does not guarantee an offer or confirm an
            exchange. Our team will inspect your device physically, confirm
            its condition and communicate the final value before proceeding.
          </p>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button
          className="button button-dark trade-in-submit"
          type="submit"
          disabled={
            isSubmitting ||
            isVerifying ||
            (requestType === 'exchange' && availableProducts.length === 0)
          }
        >
          {isSubmitting ? (
            <LoaderCircle className="spinner" aria-hidden="true" />
          ) : (
            <Check aria-hidden="true" />
          )}
          Submit {requestType === 'sell' ? 'selling' : 'exchange'} request
          <ArrowRight aria-hidden="true" />
        </button>
      </form>
    </section>
  )
}
