'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Check, LoaderCircle, MapPin, PackageCheck, Truck, X } from 'lucide-react'
import { acceptSellerOrder, cancelBuyerOrder, rejectSellerOrder, updateSellerShipment } from '@/app/actions/orders'
import type { orders } from '@/lib/db/schema'

type OrderRecord = typeof orders.$inferSelect
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const statuses: Record<string, string> = {
  pending_payment: 'Payment pending',
  payment_successful: 'Payment successful',
  seller_confirmation: 'Awaiting seller confirmation',
  preparing: 'Preparing',
  shipped: 'Shipped',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refund_pending: 'Refund pending',
  refunded: 'Refunded',
}
const money = (paise: number) => rupees.format(paise / 100)

export function SellerOrderManagement({ orders: sellerOrders }: { orders: OrderRecord[] }) {
  const router = useRouter()
  const [busyOrder, setBusyOrder] = useState('')
  const [notice, setNotice] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 3
  const pageCount = Math.ceil(sellerOrders.length / pageSize)
  const visibleOrders = sellerOrders.slice((page - 1) * pageSize, page * pageSize)

  useEffect(() => {
    setPage((current) => Math.min(current, Math.max(1, pageCount)))
  }, [pageCount])

  async function handleDecision(orderId: string, decision: 'accept' | 'reject') {
    setBusyOrder(orderId)
    setNotice('')
    const result = decision === 'accept' ? await acceptSellerOrder(orderId) : await rejectSellerOrder(orderId)
    setBusyOrder('')
    setNotice(result.ok ? (decision === 'accept' ? 'Order accepted.' : 'Order rejected; refund requested.') : result.message)
    if (result.ok) router.refresh()
  }

  return (
    <section className="order-management" aria-labelledby="seller-orders-title">
      <div className="order-management-heading"><div><p className="section-kicker">SELLER DASHBOARD</p><h2 id="seller-orders-title">Shipping orders</h2></div><span>{sellerOrders.length} total</span></div>
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {sellerOrders.length ? visibleOrders.map((order) => (
        <article className="managed-order-card" key={order.id}>
          <div className="managed-order-title">
            <div><span className="product-meta">ORDER {order.id.slice(0, 8).toUpperCase()}</span><h3>{order.productTitle}</h3></div>
            <span className={`status-pill status-${order.status}`}>{statuses[order.status] ?? order.status}</span>
          </div>
          <div className="managed-order-summary">
            <span>Quantity: {order.quantity}</span>
            <span>Total: {money(order.totalAmount)}</span>
            <span>Payment: {order.paymentStatus}</span>
            <span>Placed {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(order.createdAt))}</span>
          </div>
          <div className="managed-order-address">
            <strong>{order.customerName} · {order.customerPhone}</strong>
            <span>{order.addressLine1}{order.addressLine2 ? `, ${order.addressLine2}` : ''}</span>
            <span>{order.city}, {order.state} {order.pincode}</span>
            <span>{order.customerEmail}</span>
          </div>
          {order.status === 'seller_confirmation' && (
            <div className="managed-order-actions">
              <button className="button button-dark" type="button" disabled={busyOrder === order.id} onClick={() => handleDecision(order.id, 'accept')}>
                {busyOrder === order.id ? <LoaderCircle className="spinner" aria-hidden="true" /> : <Check aria-hidden="true" />}
                Accept order
              </button>
              <button className="button button-light" type="button" disabled={busyOrder === order.id} onClick={() => handleDecision(order.id, 'reject')}>
                <X aria-hidden="true" /> {order.checkoutGroupId ? 'Reject checkout & refund all' : 'Reject & refund'}
              </button>
            </div>
          )}
          {['preparing', 'shipped', 'out_for_delivery'].includes(order.status) && <SellerTrackingForm order={order} />}
          {order.courierName && <p className="managed-order-tracking"><Truck aria-hidden="true" /> {order.courierName} · {order.trackingNumber}{order.trackingUrl && <> · <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer">Track package <ArrowRight aria-hidden="true" /></a></>}</p>}
        </article>
      )) : (
        <div className="orders-empty"><PackageCheck aria-hidden="true" /><p>Paid shipping orders will appear here. Local WhatsApp enquiries remain unchanged.</p></div>
      )}
      {pageCount > 1 && (
        <nav className="order-pagination" aria-label="Shipping order pages">
          <button type="button" disabled={page === 1} onClick={() => setPage((current) => current - 1)}><ArrowLeft size={15} aria-hidden="true" /> Previous</button>
          <span>Page {page} of {pageCount}</span>
          <button type="button" disabled={page === pageCount} onClick={() => setPage((current) => current + 1)}>Next <ArrowRight size={15} aria-hidden="true" /></button>
        </nav>
      )}
    </section>
  )
}

function SellerTrackingForm({ order }: { order: OrderRecord }) {
  const router = useRouter()
  const [status, setStatus] = useState<'shipped' | 'out_for_delivery' | 'delivered'>(
    order.status === 'out_for_delivery' ? 'out_for_delivery' : order.status === 'delivered' ? 'delivered' : 'shipped',
  )
  const [courier, setCourier] = useState(order.courierName ?? '')
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber ?? '')
  const [trackingUrl, setTrackingUrl] = useState(order.trackingUrl ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function saveTracking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    const result = await updateSellerShipment({ orderId: order.id, status, courier, trackingNumber, trackingUrl: trackingUrl || undefined })
    setSaving(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    router.refresh()
  }

  return (
    <form className="seller-tracking-form" onSubmit={saveTracking}>
      <strong><Truck aria-hidden="true" /> Dispatch and tracking</strong>
      <div className="seller-tracking-fields">
        <label>Status<select value={status} onChange={(event) => {
          const value = event.currentTarget.value
          if (value === 'shipped' || value === 'out_for_delivery' || value === 'delivered') setStatus(value)
        }}>
          {order.status === 'preparing' && <option value="shipped">Shipped</option>}
          {order.status === 'shipped' && <><option value="shipped">Shipped</option><option value="out_for_delivery">Out for delivery</option><option value="delivered">Delivered</option></>}
          {order.status === 'out_for_delivery' && <><option value="out_for_delivery">Out for delivery</option><option value="delivered">Delivered</option></>}
        </select></label>
        <label>Courier<input value={courier} onChange={(event) => setCourier(event.currentTarget.value)} maxLength={100} /></label>
        <label>Tracking number<input value={trackingNumber} onChange={(event) => setTrackingNumber(event.currentTarget.value)} maxLength={100} /></label>
        <label>Tracking URL (optional)<input type="url" value={trackingUrl} onChange={(event) => setTrackingUrl(event.currentTarget.value)} placeholder="https://" /></label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-light" type="submit" disabled={saving}>
        {saving ? <LoaderCircle className="spinner" aria-hidden="true" /> : <Check aria-hidden="true" />}
        Save shipping update
      </button>
    </form>
  )
}

export function BuyerOrderManagement({ orders: buyerOrders }: { orders: OrderRecord[] }) {
  const router = useRouter()
  const [busyOrder, setBusyOrder] = useState('')
  const [error, setError] = useState('')

  async function cancelOrder(orderId: string) {
    setBusyOrder(orderId)
    setError('')
    const result = await cancelBuyerOrder(orderId)
    setBusyOrder('')
    if (!result.ok) {
      setError(result.message)
      return
    }
    router.refresh()
  }

  return (
    <section className="buyer-orders-list" aria-label="Your orders">
      {error && <p className="form-error" role="alert">{error}</p>}
      {buyerOrders.length ? buyerOrders.map((order) => (
        <article className="managed-order-card buyer-order-card" key={order.id}>
          <div className="managed-order-title">
            <div><span className="product-meta">ORDER {order.id.slice(0, 8).toUpperCase()}</span><h2>{order.productTitle}</h2></div>
            <span className={`status-pill status-${order.status}`}>{statuses[order.status] ?? order.status}</span>
          </div>
          <div className="managed-order-summary">
            <span>Quantity: {order.quantity}</span>
            <span>Item: {money(order.productPrice)}</span>
            <span>Shipping: {order.shippingFee ? money(order.shippingFee) : 'Free'}</span>
            <strong>Total: {money(order.totalAmount)}</strong>
          </div>
          <div className="managed-order-address">
            <strong>{order.customerName} · {order.customerPhone}</strong>
            <strong>Payment {order.paymentStatus}</strong>
            <span>Payment reference: {order.razorpayPaymentId || 'Awaiting payment confirmation'}</span>
            <span><MapPin aria-hidden="true" /> {order.addressLine1}{order.addressLine2 ? `, ${order.addressLine2}` : ''}, {order.city}, {order.state} {order.pincode}</span>
          </div>
          {order.courierName && <p className="managed-order-tracking"><Truck aria-hidden="true" /> {order.courierName} · {order.trackingNumber}{order.trackingUrl && <> · <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer">Track package <ArrowRight aria-hidden="true" /></a></>}</p>}
          {['seller_confirmation', 'preparing'].includes(order.status) && (
            <button className="button button-light" type="button" disabled={busyOrder === order.id} onClick={() => cancelOrder(order.id)}>
              {busyOrder === order.id ? <LoaderCircle className="spinner" aria-hidden="true" /> : <X aria-hidden="true" />}
              {order.checkoutGroupId ? 'Cancel checkout and refund all' : 'Cancel order and request refund'}
            </button>
          )}
        </article>
      )) : (
        <div className="orders-empty"><PackageCheck aria-hidden="true" /><p>Your paid online orders and delivery tracking will appear here.</p></div>
      )}
    </section>
  )
}
