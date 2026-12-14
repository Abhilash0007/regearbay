
'use client'

import { useEffect, useState, type FormEvent } from 'react'
import {
  Check,
  Clock,
  LoaderCircle,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react'
import {
  getAdminTradeInRequests,
  reviewTradeInRequest,
  updateTradeInProgress,
  recordTradeInSettlement,
} from '@/app/actions/trade-in'
import { getWhatsAppPhoneNumber } from '@/lib/phone'

type TradeInRow = Awaited<ReturnType<typeof getAdminTradeInRequests>>[number]

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const statusLabels: Record<string, string> = {
  submitted: 'New request',
  reviewing: 'Under review',
  inspection_scheduled: 'Inspection scheduled',
  offer_made: 'Offer awaiting response',
  offer_accepted: 'Offer accepted',
  offer_declined: 'Offer declined',
  device_received: 'Device received',
  verified: 'Verified',
  completed: 'Completed',
  rejected: 'Rejected',
}

export function AdminTradeInManager() {
  const [requests, setRequests] = useState<TradeInRow[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [openDetailsId, setOpenDetailsId] = useState('')

  async function loadRequests() {
    setLoading(true)
    setError('')

    try {
      const result = await getAdminTradeInRequests()
      setRequests(result)
    } catch {
      setError('Trade-in requests could not be loaded. Please refresh the page.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadRequests()
  }, [])

  async function handleReview(
    event: FormEvent<HTMLFormElement>,
    requestId: string,
  ) {
    event.preventDefault()
    setBusyId(requestId)
    setNotice('')
    setError('')

    const formData = new FormData(event.currentTarget)
    const inspectionValue = String(formData.get('inspectionAt') || '')

    const result = await reviewTradeInRequest({
      requestId,
      estimatedOffer: formData.get('estimatedOffer')
        ? Number(formData.get('estimatedOffer'))
        : null,
      finalOffer: formData.get('finalOffer')
        ? Number(formData.get('finalOffer'))
        : null,
      adminNote: String(formData.get('adminNote') || ''),
      inspectionAt: inspectionValue
        ? new Date(inspectionValue).toISOString()
        : null,
    })

    setBusyId('')
    setNotice(result.ok ? 'Trade-in request updated.' : '')
    setError(result.ok ? '' : result.message)

    if (result.ok) await loadRequests()
  }

  async function handleProgress(
    requestId: string,
    status: 'device_received' | 'verified' | 'rejected',
  ) {
    setBusyId(requestId)
    setNotice('')
    setError('')

    const result = await updateTradeInProgress({ requestId, status })

    setBusyId('')
    setNotice(result.ok ? 'Trade-in progress updated.' : '')
    setError(result.ok ? '' : result.message)

    if (result.ok) await loadRequests()
  }

  async function handleSettlement(
    event: FormEvent<HTMLFormElement>,
    requestId: string,
  ) {
    event.preventDefault()
    setBusyId(requestId)
    setNotice('')
    setError('')

    const formData = new FormData(event.currentTarget)

    const result = await recordTradeInSettlement({
      requestId,
      method: String(formData.get('method')),
      reference: String(formData.get('reference') || ''),
    })

    setBusyId('')
    setNotice(result.ok ? 'Settlement recorded.' : '')
    setError(result.ok ? '' : result.message)

    if (result.ok) await loadRequests()
  }

  const pendingCount = requests.filter(
    (item) => !['completed', 'rejected'].includes(item.request.status),
  ).length

  return (
    <section className="trade-in-admin-section" id="admin-trade-ins">
      <div className="trade-in-admin-heading">
        <div>
          <p className="section-kicker">CUSTOMER DEVICE TRADE-INS</p>
          <h2>Trade-in requests</h2>
          <p>
            Review devices, make offers, arrange inspection and record
            settlements after verification.
          </p>
        </div>

        <button
          type="button"
          className="button button-light"
          onClick={() => void loadRequests()}
          disabled={loading}
        >
          {loading ? (
            <LoaderCircle className="spinner" aria-hidden="true" />
          ) : (
            <RefreshCw aria-hidden="true" />
          )}
          Refresh
        </button>
      </div>

      <div className="trade-in-admin-summary">
        <div>
          <span>Total requests</span>
          <strong>{requests.length}</strong>
        </div>
        <div>
          <span>Open requests</span>
          <strong>{pendingCount}</strong>
        </div>
        <div>
          <span>Completed</span>
          <strong>{requests.filter((item) => item.request.status === 'completed').length}</strong>
        </div>
      </div>

      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}

      {loading ? (
        <div className="trade-in-admin-empty">
          <LoaderCircle className="spinner" aria-hidden="true" />
          <p>Loading trade-in requests…</p>
        </div>
      ) : requests.length === 0 ? (
        <div className="trade-in-admin-empty">
          <Smartphone aria-hidden="true" />
          <h3>No trade-in requests yet</h3>
          <p>Customer sell and exchange submissions will appear here.</p>
        </div>
      ) : (
        <div className="trade-in-admin-list">
          {requests.map(({ request, customerEmail, accountName, requestedProductTitle }) => {
            const phone = getWhatsAppPhoneNumber(request.customerPhone)
            const isBusy = busyId === request.id
            const canReview = [
              'submitted',
              'reviewing',
              'inspection_scheduled',
              'offer_made',
            ].includes(request.status)

            return (
              <article className="trade-in-admin-card" key={request.id}>
                <div className="trade-in-admin-card-heading">
                  <div>
                    <span className="product-meta">
                      {request.requestType === 'sell' ? 'SELL REQUEST' : 'EXCHANGE REQUEST'}
                      {' · '}
                      {request.category}
                    </span>
                    <h3>{request.brand} {request.model}</h3>
                    {request.variant && <p>{request.variant}</p>}
                  </div>
                  <span className={`status-pill status-${request.status}`}>
                    {statusLabels[request.status] ?? request.status}
                  </span>
                </div>

                <div className="trade-in-admin-photos">
                  {request.photos.map((photo, index) => (
                    <a
                      key={photo}
                      href={photo}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open customer device photo ${index + 1}`}
                    >
                      <img src={photo} alt={`Customer device photo ${index + 1}`} />
                    </a>
                  ))}
                </div>

                <div className="trade-in-admin-card-actions">
                  <button
                    type="button"
                    className="button button-dark"
                    onClick={() => setOpenDetailsId(request.id)}
                  >
                    View details &amp; manage
                  </button>
                  {phone && (
                    <a
                      className="button button-light"
                      href={`https://wa.me/${phone}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle aria-hidden="true" />
                      WhatsApp
                    </a>
                  )}
                </div>

                {openDetailsId === request.id && (
                  <div
                    className="trade-in-admin-modal-backdrop"
                    role="presentation"
                    onClick={() => setOpenDetailsId('')}
                  >
                    <section
                      className="trade-in-admin-modal"
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby={`trade-in-modal-title-${request.id}`}
                      onClick={(event) => event.stopPropagation()}
                    >
                      <header className="trade-in-admin-modal-header">
                        <div>
                          <span className="product-meta">TRADE-IN REQUEST</span>
                          <h3 id={`trade-in-modal-title-${request.id}`}>
                            {request.brand} {request.model}
                          </h3>
                        </div>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label="Close request details"
                          onClick={() => setOpenDetailsId('')}
                        >
                          <X aria-hidden="true" />
                        </button>
                      </header>

                <div className="trade-in-admin-details">
                  <div>
                    <span>Customer</span>
                    <strong>{request.customerName || accountName}</strong>
                    <small>{customerEmail}</small>
                  </div>
                  <div>
                    <span>Phone</span>
                    <strong>{request.customerPhone}</strong>
                    {phone && (
                      <a
                        href={`https://wa.me/${phone}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="review-seller-whatsapp"
                      >
                        <MessageCircle aria-hidden="true" />
                        WhatsApp customer
                      </a>
                    )}
                  </div>
                  <div>
                    <span>Location</span>
                    <strong>{request.area}</strong>
                    <small>PIN {request.pincode}</small>
                  </div>
                  <div>
                    <span>Device condition</span>
                    <strong>{request.deviceCondition}</strong>
                    <small>
                      Purchase year: {request.purchaseYear ?? 'Not provided'}
                    </small>
                  </div>
                  <div>
                    <span>Accessories</span>
                    <strong>
                      {request.accessories.length
                        ? request.accessories.join(', ')
                        : 'Not specified'}
                    </strong>
                    <small>
                      Bill: {request.billAvailable ? 'Available' : 'No'}
                      {' · '}
                      Box: {request.boxAvailable ? 'Available' : 'No'}
                    </small>
                  </div>
                  <div>
                    <span>Submitted</span>
                    <strong>
                      {new Date(request.createdAt).toLocaleDateString('en-IN')}
                    </strong>
                    <small>
                      {new Date(request.createdAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </small>
                  </div>
                </div>

                {request.deviceIssues && (
                  <div className="trade-in-admin-note">
                    <strong>Customer-reported issues</strong>
                    <p>{request.deviceIssues}</p>
                  </div>
                )}

                {request.requestType === 'exchange' && (
                  <div className="trade-in-admin-note">
                    <strong>Requested exchange product</strong>
                    <p>{requestedProductTitle || 'Product no longer available'}</p>
                  </div>
                )}

                {request.adminNote && (
                  <div className="trade-in-admin-note">
                    <strong>Previous admin note</strong>
                    <p>{request.adminNote}</p>
                  </div>
                )}

                {request.estimatedOffer !== null && (
                  <p className="trade-in-admin-offer">
                    Estimated offer: <strong>{rupees.format(request.estimatedOffer)}</strong>
                  </p>
                )}

                {request.finalOffer !== null && (
                  <p className="trade-in-admin-offer">
                    Final offer: <strong>{rupees.format(request.finalOffer)}</strong>
                  </p>
                )}

                {request.inspectionAt && (
                  <p className="trade-in-admin-timestamp">
                    <Clock aria-hidden="true" />
                    Inspection: {new Date(request.inspectionAt).toLocaleString('en-IN')}
                  </p>
                )}

                {canReview && (
                  <form
                    className="trade-in-admin-form"
                    onSubmit={(event) => void handleReview(event, request.id)}
                  >
                    <h4>Review and valuation</h4>

                    <div className="editor-field-grid">
                      <label className="form-label">
                        Estimated offer (₹)
                        <input
                          name="estimatedOffer"
                          type="number"
                          min="0"
                          max="10000000"
                          step="1"
                          defaultValue={request.estimatedOffer ?? ''}
                        />
                      </label>

                      <label className="form-label">
                        Final offer (₹)
                        <input
                          name="finalOffer"
                          type="number"
                          min="1"
                          max="10000000"
                          step="1"
                          defaultValue={request.finalOffer ?? ''}
                        />
                      </label>
                    </div>

                    <label className="form-label">
                      Inspection date and time
                      <input
                        name="inspectionAt"
                        type="datetime-local"
                        defaultValue={
                          request.inspectionAt
                            ? new Date(request.inspectionAt).toISOString().slice(0, 16)
                            : ''
                        }
                      />
                    </label>

                    <label className="form-label">
                      Admin note
                      <textarea
                        name="adminNote"
                        rows={3}
                        maxLength={1000}
                        defaultValue={request.adminNote ?? ''}
                        placeholder="Add inspection instructions or valuation notes…"
                      />
                    </label>

                    <button
                      className="button button-dark"
                      type="submit"
                      disabled={isBusy}
                    >
                      {isBusy ? (
                        <LoaderCircle className="spinner" aria-hidden="true" />
                      ) : (
                        <Check aria-hidden="true" />
                      )}
                      Save review
                    </button>
                  </form>
                )}

                {request.status === 'offer_accepted' && (
                  <div className="trade-in-admin-actions">
                    <p>The customer accepted the offer. Record the physical device handover.</p>
                    <button
                      className="button button-dark"
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleProgress(request.id, 'device_received')}
                    >
                      <Check aria-hidden="true" />
                      Mark device received
                    </button>
                  </div>
                )}

                {request.status === 'device_received' && (
                  <div className="trade-in-admin-actions">
                    <p>Confirm that the received device has passed physical verification.</p>
                    <button
                      className="button button-dark"
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleProgress(request.id, 'verified')}
                    >
                      <ShieldCheck aria-hidden="true" />
                      Mark device verified
                    </button>
                  </div>
                )}

                {request.status === 'verified' && (
                  <form
                    className="trade-in-admin-form"
                    onSubmit={(event) => void handleSettlement(event, request.id)}
                  >
                    <h4>Record settlement</h4>
                    <p>
                      Device verification is complete. Record the payout or
                      exchange credit after it has actually been completed.
                    </p>

                    <label className="form-label">
                      Settlement method
                      <select
                        name="method"
                        defaultValue={request.requestType === 'sell' ? 'upi' : 'store_credit'}
                      >
                        {request.requestType === 'sell' ? (
                          <>
                            <option value="upi">UPI payout</option>
                            <option value="bank_transfer">Bank transfer</option>
                            <option value="other">Other payout</option>
                          </>
                        ) : (
                          <option value="store_credit">Exchange store credit</option>
                        )}
                      </select>
                    </label>

                    <label className="form-label">
                      Transaction / settlement reference
                      <input
                        name="reference"
                        required
                        minLength={2}
                        maxLength={200}
                        placeholder="Enter the actual transaction reference"
                      />
                    </label>

                    <button className="button button-dark" type="submit" disabled={isBusy}>
                      <Check aria-hidden="true" />
                      Record completed settlement
                    </button>
                  </form>
                )}

                {request.status === 'completed' && (
                  <div className="trade-in-admin-complete">
                    <Check aria-hidden="true" />
                    Settlement recorded · {request.settlementStatus}
                    {request.settlementReference && ` · ${request.settlementReference}`}
                  </div>
                )}

                {request.status === 'rejected' && (
                  <div className="trade-in-admin-complete">
                    <X aria-hidden="true" />
                    This request has been closed.
                  </div>
                )}

                {!['completed', 'rejected', 'verified', 'device_received', 'offer_accepted'].includes(request.status) && (
                  <div className="trade-in-admin-actions">
                    <button
                      className="button button-light review-reject"
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        if (window.confirm('Reject and close this trade-in request?')) {
                          void handleProgress(request.id, 'rejected')
                        }
                      }}
                    >
                      <X aria-hidden="true" />
                      Reject request
                    </button>
                  </div>
                )}

                {isBusy && (
                  <p className="trade-in-admin-working">
                    <LoaderCircle className="spinner" aria-hidden="true" />
                    Updating request…
                  </p>
                )}
                    </section>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
