
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  MessageCircle,
  PackageCheck,
  Pencil,
  Save,
  ShieldCheck,
  Trash2,
  Smartphone,
  XCircle,
} from 'lucide-react'
import { deleteMyTradeInRequest, respondToTradeInOffer, updateMyTradeInRequest } from '@/app/actions/trade-in'
import { listingCategories } from '@/lib/categories'
import type { getMyTradeInRequests } from '@/app/actions/trade-in'

type TradeInRows = Awaited<ReturnType<typeof getMyTradeInRequests>>
type TradeInRow = TradeInRows[number]

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const statusLabels: Record<string, string> = {
  submitted: 'Request submitted',
  reviewing: 'Under review',
  inspection_scheduled: 'Inspection scheduled',
  offer_made: 'Offer awaiting your response',
  offer_accepted: 'Offer accepted',
  offer_declined: 'Offer declined',
  device_received: 'Device received',
  verified: 'Device verified',
  completed: 'Completed',
  rejected: 'Request closed',
}

const statusDescriptions: Record<string, string> = {
  submitted: 'Your request has been received. Our team will review your device details.',
  reviewing: 'Our team is reviewing your device and the information you provided.',
  inspection_scheduled: 'Your device inspection has been scheduled. Check the details below.',
  offer_made: 'We have made a final offer for your device. Please accept or decline it.',
  offer_accepted: 'You accepted the offer. The next step is physical device handover.',
  offer_declined: 'You declined the offer. This request is now closed.',
  device_received: 'We have received your device and will verify its condition.',
  verified: 'Your device has passed verification. Settlement is the next step.',
  completed: 'Your trade-in request and settlement have been recorded as completed.',
  rejected: 'This request has been closed. Contact our team if you need assistance.',
}

export function MyTradeIns({ requests }: { requests: TradeInRows }) {
  const router = useRouter()
  const [busyId, setBusyId] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState('')
  const [editBusy, setEditBusy] = useState(false)

  async function handleResponse(requestId: string, response: 'accept' | 'decline') {
    if (
      response === 'decline' &&
      !window.confirm('Are you sure you want to decline this trade-in offer?')
    ) {
      return
    }

    setBusyId(requestId)
    setNotice('')
    setError('')

    try {
      const result = await respondToTradeInOffer({ requestId, response })

      if (!result.ok) {
        setError(result.message)
        return
      }

      setNotice(
        response === 'accept'
          ? 'You accepted the trade-in offer.'
          : 'You declined the trade-in offer.',
      )
      router.refresh()
    } catch {
      setError('We could not save your response. Please try again.')
    } finally {
      setBusyId('')
    }
  }


  async function handleEditSubmit(
    event: React.FormEvent<HTMLFormElement>,
    requestId: string,
    requestedProductId: string | null,
  ) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)

    const purchaseYearValue = String(form.get('purchaseYear') ?? '').trim()
    const payload = {
      requestId,
      requestType: String(form.get('requestType')),
      category: String(form.get('category')),
      brand: String(form.get('brand') ?? ''),
      model: String(form.get('model') ?? ''),
      variant: String(form.get('variant') ?? '').trim() || null,
      purchaseYear: purchaseYearValue ? Number(purchaseYearValue) : null,
      deviceCondition: String(form.get('deviceCondition')),
      deviceIssues: String(form.get('deviceIssues') ?? ''),
      accessories: form.getAll('accessories').map(String),
      billAvailable: form.has('billAvailable'),
      boxAvailable: form.has('boxAvailable'),
      customerName: String(form.get('customerName') ?? ''),
      customerPhone: String(form.get('customerPhone') ?? ''),
      pincode: String(form.get('pincode') ?? ''),
      area: String(form.get('area') ?? ''),
      requestedProductId,
    }

    setEditBusy(true)
    setNotice('')
    setError('')

    try {
      const result = await updateMyTradeInRequest(payload)
      if (!result.ok) {
        setError(result.message)
        return
      }

      setNotice('Your trade-in request has been updated.')
      setEditingId('')
      router.refresh()
    } catch {
      setError('Could not update your request. Please try again.')
    } finally {
      setEditBusy(false)
    }
  }

  async function handleDelete(requestId: string) {
    if (!window.confirm('Delete this trade-in request? This action cannot be undone.')) {
      return
    }

    setBusyId(requestId)
    setNotice('')
    setError('')

    try {
      const result = await deleteMyTradeInRequest({ requestId })
      if (!result.ok) {
        setError(result.message)
        return
      }

      setNotice('Your trade-in request has been deleted.')
      router.refresh()
    } catch {
      setError('Could not delete your request. Please try again.')
    } finally {
      setBusyId('')
    }
  }

  if (requests.length === 0) {
    return (
      <section className="my-trade-ins-empty">
        <div className="my-trade-ins-empty-icon">
          <Smartphone aria-hidden="true" />
        </div>
        <h2>No trade-in requests yet</h2>
        <p>
          Your sell and exchange requests will appear here after you submit
          your device details.
        </p>
        <a className="button button-dark" href="/sell-or-exchange">
          Start a trade-in <ArrowRight size={16} />
        </a>
      </section>
    )
  }

  return (
    <section className="my-trade-ins-section">
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="my-trade-ins-list">
        {requests.map(({ request, requestedProductTitle }: TradeInRow) => {
          const isBusy = busyId === request.id
          const isSell = request.requestType === 'sell'

          return (
            <article className="my-trade-in-card" key={request.id}>
              <div className="my-trade-in-card-top">
                <div className="my-trade-in-device-heading">
                  <span className="product-meta">
                    {isSell ? 'SELL REQUEST' : 'EXCHANGE REQUEST'} · {request.category}
                  </span>
                  <h2>{request.brand} {request.model}</h2>
                  {request.variant && <p>{request.variant}</p>}
                </div>

                <span className={`status-pill status-${request.status}`}>
                  {statusLabels[request.status] ?? request.status}
                </span>
              </div>

              {request.status === 'submitted' && (
                <div className="my-trade-in-customer-actions">
                  <button
                    type="button"
                    className="button button-light"
                    disabled={isBusy || editBusy}
                    onClick={() => {
                      setError('')
                      setEditingId(editingId === request.id ? '' : request.id)
                    }}
                  >
                    <Pencil size={15} /> {editingId === request.id ? 'Close editor' : 'Edit request'}
                  </button>
                  <button
                    type="button"
                    className="button button-light my-trade-in-delete"
                    disabled={isBusy || editBusy}
                    onClick={() => void handleDelete(request.id)}
                  >
                    {isBusy ? <LoaderCircle className="spinner" /> : <Trash2 size={15} />}
                    Delete
                  </button>
                </div>
              )}


              {request.photos.length > 0 && (
                <div className="my-trade-in-photos">
                  {request.photos.map((photo, index) => (
                    <a
                      href={photo}
                      target="_blank"
                      rel="noopener noreferrer"
                      key={photo}
                      aria-label={`View device photo ${index + 1}`}
                    >
                      <img src={photo} alt={`${request.brand} ${request.model} photo ${index + 1}`} />
                    </a>
                  ))}
                </div>
              )}

              {editingId === request.id && request.status === 'submitted' && (
                <form
                  className="my-trade-in-edit-form"
                  onSubmit={(event) => void handleEditSubmit(
                    event,
                    request.id,
                    request.requestedProductId,
                  )}
                >
                  <h3>Edit your device details</h3>
                  <input type="hidden" name="requestType" value={request.requestType} />
                  <input type="hidden" name="requestedProductId" value={request.requestedProductId ?? ''} />

                  <div className="my-trade-in-edit-grid">
                    <label>
                      Category
                      <select name="category" defaultValue={request.category} required>
                        {listingCategories.map((category) => (
                          <option key={category} value={category}>{category}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Brand
                      <input name="brand" defaultValue={request.brand} maxLength={60} required />
                    </label>
                    <label>
                      Model
                      <input name="model" defaultValue={request.model} maxLength={100} required />
                    </label>
                    <label>
                      Variant
                      <input name="variant" defaultValue={request.variant ?? ''} maxLength={100} />
                    </label>
                    <label>
                      Purchase year
                      <input
                        name="purchaseYear"
                        type="number"
                        min="1990"
                        max={new Date().getFullYear()}
                        defaultValue={request.purchaseYear ?? ''}
                      />
                    </label>
                    <label>
                      Device condition
                      <select name="deviceCondition" defaultValue={request.deviceCondition} required>
                        {['Like new', 'Very good', 'Good', 'Fair', 'Not working'].map((condition) => (
                          <option key={condition} value={condition}>{condition}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="my-trade-in-edit-full">
                    Device issues or defects
                    <textarea
                      name="deviceIssues"
                      defaultValue={request.deviceIssues ?? ''}
                      maxLength={1000}
                      rows={3}
                    />
                  </label>

                  <fieldset className="my-trade-in-edit-options">
                    <legend>Included accessories</legend>
                    {[
                      'Original charger',
                      'Cable',
                      'Earphones',
                      'Memory card',
                      'Battery',
                      'Protective case',
                      'Other accessories',
                    ].map((accessory) => (
                      <label key={accessory}>
                        <input
                          type="checkbox"
                          name="accessories"
                          value={accessory}
                          defaultChecked={request.accessories.includes(accessory)}
                        />
                        {accessory}
                      </label>
                    ))}
                  </fieldset>

                  <div className="my-trade-in-edit-options">
                    <label>
                      <input type="checkbox" name="billAvailable" defaultChecked={request.billAvailable} />
                      Original bill available
                    </label>
                    <label>
                      <input type="checkbox" name="boxAvailable" defaultChecked={request.boxAvailable} />
                      Original box available
                    </label>
                  </div>

                  <div className="my-trade-in-edit-grid">
                    <label>
                      Customer name
                      <input name="customerName" defaultValue={request.customerName} maxLength={100} required />
                    </label>
                    <label>
                      Phone number
                      <input name="customerPhone" defaultValue={request.customerPhone} required />
                    </label>
                    <label>
                      Bengaluru PIN code
                      <input name="pincode" defaultValue={request.pincode} inputMode="numeric" maxLength={6} required />
                    </label>
                    <label>
                      Area / locality
                      <input name="area" defaultValue={request.area} maxLength={120} required />
                    </label>
                  </div>

                  <p className="my-trade-in-edit-note">
                    Your existing device photos and exchange selection will be retained.
                  </p>

                  <div className="my-trade-in-edit-buttons">
                    <button type="submit" className="button button-dark" disabled={editBusy}>
                      {editBusy ? <LoaderCircle className="spinner" /> : <Save size={16} />}
                      Save changes
                    </button>
                    <button
                      type="button"
                      className="button button-light"
                      disabled={editBusy}
                      onClick={() => setEditingId('')}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}


              <div className="my-trade-in-status-message">
                <div className="my-trade-in-status-icon">
                  {request.status === 'completed' ? (
                    <CheckCircle2 aria-hidden="true" />
                  ) : request.status === 'rejected' || request.status === 'offer_declined' ? (
                    <XCircle aria-hidden="true" />
                  ) : (
                    <Clock3 aria-hidden="true" />
                  )}
                </div>
                <div>
                  <strong>{statusLabels[request.status] ?? request.status}</strong>
                  <p>{statusDescriptions[request.status] ?? 'Your request is being processed.'}</p>
                </div>
              </div>

              {request.finalOffer !== null && (
                <div className="my-trade-in-offer">
                  <span>Final offer from REGEARBAY</span>
                  <strong>{rupees.format(request.finalOffer)}</strong>
                  <small>
                    {isSell
                      ? 'Proposed payout after physical device verification.'
                      : 'Proposed exchange value after physical device verification.'}
                  </small>
                </div>
              )}

              {request.estimatedOffer !== null && request.finalOffer === null && (
                <div className="my-trade-in-estimate">
                  <span>Estimated value</span>
                  <strong>{rupees.format(request.estimatedOffer)}</strong>
                  <small>This is an estimate, not the final offer.</small>
                </div>
              )}

              {request.status === 'offer_made' && request.finalOffer !== null && (
                <div className="my-trade-in-response">
                  <p>Please review the final offer and choose how you would like to proceed.</p>
                  <div className="my-trade-in-response-buttons">
                    <button
                      type="button"
                      className="button button-dark"
                      disabled={isBusy}
                      onClick={() => void handleResponse(request.id, 'accept')}
                    >
                      {isBusy ? <LoaderCircle className="spinner" /> : <CheckCircle2 />}
                      Accept offer
                    </button>
                    <button
                      type="button"
                      className="button button-light"
                      disabled={isBusy}
                      onClick={() => void handleResponse(request.id, 'decline')}
                    >
                      <XCircle />
                      Decline
                    </button>
                  </div>
                </div>
              )}

              <details className="my-trade-in-details">
                <summary>
                  <span>View request details</span>
                  <span className="my-trade-in-details-hint">Inspection, messages and reference</span>
                </summary>
                <div className="my-trade-in-details-content">
                  <p className="my-trade-in-details-status">
                    {statusDescriptions[request.status] ?? 'Your request is being processed.'}
                  </p>
              {request.inspectionAt && (
                <div className="my-trade-in-detail-row">
                  <Clock3 aria-hidden="true" />
                  <span>
                    Inspection: {new Date(request.inspectionAt).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>
              )}

              {!isSell && (
                <div className="my-trade-in-detail-row">
                  <PackageCheck aria-hidden="true" />
                  <span>Exchange product: {requestedProductTitle || 'Product details unavailable'}</span>
                </div>
              )}

              {request.adminNote && (
                <div className="my-trade-in-admin-note">
                  <strong>Message from REGEARBAY</strong>
                  <p>{request.adminNote}</p>
                </div>
              )}

              {request.status === 'completed' && (
                <div className="my-trade-in-settlement">
                  <ShieldCheck aria-hidden="true" />
                  <div>
                    <strong>Settlement recorded</strong>
                    <p>
                      {request.settlementStatus === 'paid'
                        ? 'Your payout has been recorded by our team.'
                        : request.settlementStatus === 'applied'
                          ? 'Your exchange value has been recorded by our team.'
                          : 'Settlement status is being updated.'}
                    </p>
                    {request.settlementReference && (
                      <small>Reference: {request.settlementReference}</small>
                    )}
                  </div>
                </div>
              )}

              <div className="my-trade-in-footer">
                <span>
                  Request ID: {request.id.slice(0, 8).toUpperCase()}
                </span>
                <span>
                  Submitted {new Date(request.createdAt).toLocaleDateString('en-IN')}
                </span>
              </div>
                </div>
              </details>

              {isBusy && (
                <p className="my-trade-in-working">
                  <LoaderCircle className="spinner" aria-hidden="true" />
                  Saving your response…
                </p>
              )}
            </article>
          )
        })}
      </div>

      <p className="my-trade-ins-help">
        Need help with a request? Contact our team through WhatsApp.
        {' '}
        <a
          href={`https://wa.me/${(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '').replace(/\D/g, '')}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle size={15} /> Contact REGEARBAY
        </a>
      </p>
    </section>
  )
}
