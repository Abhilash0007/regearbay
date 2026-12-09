'use client'
import { useEffect } from 'react'
import {  X } from 'lucide-react'
import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, LoaderCircle, MapPin, PackageCheck, ShieldCheck } from 'lucide-react'
import { getShippingQuote, type ShippingQuoteResult } from '@/app/actions/orders'
import type { ShopProduct } from '@/app/actions/shopping'

type PaymentResponse = {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}

type CheckoutOptions = {
  key: string
  amount: number
  currency: string
  name: string
  description: string
  order_id: string
  prefill: { name: string; email: string; contact: string }
  theme: { color: string }
  handler: (response: PaymentResponse) => void
  modal: { ondismiss: () => void }
}

declare global {
  interface Window {
    Razorpay?: new (options: CheckoutOptions) => {
      open: () => void
      on: (event: string, callback: (response: { error?: { description?: string } }) => void) => void
    }
  }
}

function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve()
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout]')
    const script = existing ?? document.createElement('script')
    if (!existing) {
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.async = true
      script.dataset.razorpayCheckout = 'true'
      document.body.appendChild(script)
    }
    script.addEventListener('load', () => window.Razorpay ? resolve() : reject(new Error('Secure checkout did not load.')))
    script.addEventListener('error', () => reject(new Error('Secure checkout could not be loaded.')))
  })
}

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
type CheckoutItem = Pick<ShopProduct, 'id' | 'title'> & { quantity: number }
type ShippingQuote = Extract<ShippingQuoteResult, { ok: true }>

export function BuyNowCheckout({
  productId,
  productTitle,
  productSlug,
  items,
  isSignedIn,
  email,
  handlingDays,
  startExpanded = false,
  modal = false,
  onComplete,
}: {
  productId?: string
  productTitle?: string
  productSlug?: string
  items?: CheckoutItem[]
  isSignedIn: boolean
  email: string
  handlingDays?: number
  startExpanded?: boolean
  modal?: boolean
  onComplete?: () => void
}) {
  const router = useRouter()
  const cartCheckout = Boolean(items)
  const checkoutItems = items ?? (productId && productTitle ? [{ id: productId, title: productTitle, quantity: 1 }] : [])
  const shippingDays = checkoutItems.length
    ? checkoutItems.map((item) => handlingDays ?? 2)
    : [handlingDays ?? 2]
  const shortestHandlingDays = Math.min(...shippingDays)
  const longestHandlingDays = Math.max(...shippingDays)
  const checkoutTitle = checkoutItems.length === 1
    ? checkoutItems[0].title
    : `${checkoutItems.length} items in your cart`
  const [pincode, setPincode] = useState('')
  const [quotes, setQuotes] = useState<Array<ShippingQuote & { productId: string }> | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [checkoutStarted, setCheckoutStarted] = useState(startExpanded)
  const [isChecking, setIsChecking] = useState(false)
  const [isPaying, setIsPaying] = useState(false)
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [addressLine1, setAddressLine1] = useState('')
  const [addressLine2, setAddressLine2] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')

  async function checkPincode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    setQuotes(null)
    setIsChecking(true)
    try {
      const results = await Promise.all(checkoutItems.map((item) => getShippingQuote({
        productId: item.id,
        pincode,
        quantity: item.quantity,
      })))
      const unavailable = results.find((result) => !result.ok)
      if (unavailable && !unavailable.ok) {
        setError(unavailable.message)
      } else {
        setQuotes(results.map((result, index) => {
          if (!result.ok) throw new Error(result.message)
          return { ...result, productId: checkoutItems[index].id }
        }))
      }
    } catch {
      setError('PIN code validation is temporarily unavailable. Please try again.')
    } finally {
      setIsChecking(false)
    }
  }

  async function beginPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!quotes || pincode.length !== 6) {
      setError('Check that this PIN code is eligible for delivery before continuing.')
      return
    }
    setIsPaying(true)
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(cartCheckout
            ? { items: quotes.map((quote) => ({
              productId: quote.productId,
              quantity: quote.quantity,
              expectedTotalAmount: quote.totalAmount,
            })) }
            : {
              productId: quotes[0].productId,
              expectedTotalAmount: quotes[0].totalAmount,
            }),
          customerName,
          customerPhone,
          addressLine1,
          addressLine2,
          city,
          state,
          pincode,
        }),
      })
      const order = await response.json() as {
        message?: string
        keyId?: string
        orderId?: string
        amount?: number
        currency?: string
        customerName?: string
        customerEmail?: string
        customerPhone?: string
      }
      if (!response.ok || !order.keyId || !order.orderId || !order.amount || !order.currency) {
        throw new Error(order.message || 'Secure payment could not be started.')
      }

      await loadRazorpayCheckout()
      if (!window.Razorpay) throw new Error('Secure checkout did not load.')
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'regearbay',
        description: checkoutTitle,
        order_id: order.orderId,
        prefill: {
          name: order.customerName || customerName,
          email: order.customerEmail || email,
          contact: order.customerPhone || customerPhone,
        },
        theme: { color: '#159456' },
        handler: async (payment) => {
          try {
            const verification = await fetch('/api/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payment),
            })
            const result = await verification.json() as { message?: string; status?: string }
            if (!verification.ok) throw new Error(result.message || 'Payment verification failed.')
            if (result.status === 'refund_pending') {
              onComplete?.()
              router.push('/my-orders?payment=refund_pending')
              return
            }
            if (result.status === 'pending_payment') {
              router.push('/my-orders?payment=pending')
              return
            }
            onComplete?.()
            router.push('/my-orders?payment=successful')
          } catch (caught) {
            setNotice(caught instanceof Error ? caught.message : 'Payment verification is still processing. Check My Orders shortly.')
          } finally {
            setIsPaying(false)
          }
        },
        modal: {
          ondismiss: () => setIsPaying(false),
        },
      })
      checkout.on('payment.failed', (failure) => {
        setError(failure.error?.description || 'Payment did not complete. You can try again.')
        setIsPaying(false)
      })
      checkout.open()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Secure payment could not be started.')
      setIsPaying(false)
    }
  }

  const checkoutContent = (
    <>
      <div className="buy-now-heading">
        <span><PackageCheck aria-hidden="true" /></span>
        <div>
          <strong>Nationwide shipping</strong>
          <small>
            {shortestHandlingDays === longestHandlingDays
              ? `Seller dispatches in ${shortestHandlingDays} ${shortestHandlingDays === 1 ? 'day' : 'days'}`
              : `Items dispatch in ${shortestHandlingDays}–${longestHandlingDays} days`}
          </small>
        </div>
      </div>

      <form className="buy-now-pincode-form" onSubmit={checkPincode}>
        <label htmlFor={`delivery-pincode-${checkoutItems.map((item) => item.id).join('-')}`}>
          Check delivery to your PIN code
        </label>
        <div className="buy-now-pincode-control">
          <input
            id={`delivery-pincode-${checkoutItems.map((item) => item.id).join('-')}`}
            value={pincode}
            onChange={(event) => {
              setPincode(event.currentTarget.value.replace(/\D/g, '').slice(0, 6))
              setQuotes(null)
              setError('')
            }}
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
            pattern="[0-9]{6}"
            placeholder="6-digit PIN"
            required
          />
          <button className="button button-light" type="submit" disabled={pincode.length !== 6 || isChecking}>
            {isChecking
              ? <LoaderCircle className="spinner" aria-hidden="true" />
              : <MapPin aria-hidden="true" />}
            Check
          </button>
        </div>
      </form>

      {quotes && (
        <div className="buy-now-quote" role="status">
          {quotes.map((quote) => (
            <div key={quote.productId}>
              <span>
                {quote.productTitle} × {quote.quantity} · {quote.shippingFee
                  ? `shipping ${rupees.format(quote.shippingFee)}`
                  : 'free shipping'}
              </span>
              <strong>{rupees.format(quote.totalAmount)}</strong>
            </div>
          ))}
          <div className="buy-now-total">
            <span>Total</span>
            <strong>{rupees.format(quotes.reduce((total, quote) => total + quote.totalAmount, 0))}</strong>
          </div>
          <p>Delivery PIN {pincode} is serviceable. Dispatch estimates are shown for each item before courier handover.</p>
        </div>
      )}

      {quotes && !isSignedIn && (
        <Link
          className="button button-dark buy-now-submit"
          href={`/sign-in?next=${encodeURIComponent(cartCheckout ? '/cart' : `/products/${productSlug}`)}`}
        >
          Sign in to continue <ArrowRight aria-hidden="true" />
        </Link>
      )}

      {quotes && isSignedIn && (
        <form className="buy-now-address-form" onSubmit={beginPayment}>
          <p className="buy-now-form-title">
            <ShieldCheck aria-hidden="true" /> Delivery details
          </p>

          <label>Name
            <input value={customerName} onChange={(event) => setCustomerName(event.currentTarget.value)} autoComplete="name" minLength={2} maxLength={100} required />
          </label>

          <label>Email
            <input value={email} readOnly aria-readonly="true" />
          </label>

          <label>Phone
            <input value={customerPhone} onChange={(event) => setCustomerPhone(event.currentTarget.value)} type="tel" inputMode="tel" autoComplete="tel" pattern="[+0-9 ()-]{8,24}" maxLength={24} required />
          </label>

          <label>Address line 1
            <input value={addressLine1} onChange={(event) => setAddressLine1(event.currentTarget.value)} autoComplete="address-line1" minLength={5} maxLength={200} required />
          </label>

          <label>Address line 2 <span className="buy-now-optional">(optional)</span>
            <input value={addressLine2} onChange={(event) => setAddressLine2(event.currentTarget.value)} autoComplete="address-line2" maxLength={200} />
          </label>

          <div className="buy-now-address-grid">
            <label>City
              <input value={city} onChange={(event) => setCity(event.currentTarget.value)} autoComplete="address-level2" minLength={2} maxLength={100} required />
            </label>
            <label>State
              <input value={state} onChange={(event) => setState(event.currentTarget.value)} autoComplete="address-level1" minLength={2} maxLength={100} required />
            </label>
          </div>

          <label>PIN code
            <input value={pincode} readOnly autoComplete="postal-code" />
          </label>

          <button className="button button-dark buy-now-submit" type="submit" disabled={isPaying}>
            {isPaying
              ? <LoaderCircle className="spinner" aria-hidden="true" />
              : <ShieldCheck aria-hidden="true" />}
            {isPaying
              ? 'Opening secure checkout'
              : `Pay ${rupees.format(quotes.reduce((total, quote) => total + quote.totalAmount, 0))}`}
            {!isPaying && <ArrowRight aria-hidden="true" />}
          </button>
        </form>
      )}

      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && (
        <p className="buy-now-notice" role="status">
          {notice} <Link href="/my-orders">Open My Orders</Link>
        </p>
      )}

      <p className="buy-now-secure-note">
        Payment is verified by regearbay before an order is confirmed. Available payment methods are shown in Razorpay Checkout based on this store&apos;s account settings.
      </p>
    </>
  )

  return (
    <section className="buy-now-panel" aria-label="Nationwide shipping checkout">
      {!checkoutStarted && (
        <button
          className="button button-dark buy-now-submit"
          type="button"
          onClick={() => setCheckoutStarted(true)}
        >
          Buy Now <ArrowRight aria-hidden="true" />
        </button>
      )}

      {checkoutStarted && !modal && checkoutContent}

      {checkoutStarted && modal && (
        <div
          className="buy-now-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setCheckoutStarted(false)
            }
          }}
        >
          <section
            className="buy-now-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="buy-now-modal-title"
          >
            <header className="buy-now-modal-header">
              <div>
                <span>SECURE CHECKOUT</span>
                <h2 id="buy-now-modal-title">Complete your order</h2>
                <p>{checkoutTitle}</p>
              </div>
              <button
                type="button"
                className="buy-now-modal-close"
                onClick={() => setCheckoutStarted(false)}
                aria-label="Close checkout"
              >
                <X size={21} />
              </button>
            </header>

            <div className="buy-now-modal-content">
              {checkoutContent}
            </div>
          </section>
        </div>
      )}
    </section>
  )
}
