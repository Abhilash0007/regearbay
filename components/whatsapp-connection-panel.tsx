'use client'

import { useState } from 'react'
import { Link2, LoaderCircle, MessageCircle } from 'lucide-react'
import { startWhatsAppAuthorization } from '@/app/actions/whatsapp'
import type { WhatsAppConnectionStatus } from '@/lib/whatsapp'

export function WhatsAppConnectionPanel({ status }: { status: WhatsAppConnectionStatus }) {
  const [isStarting, setIsStarting] = useState(false)
  const [error, setError] = useState('')

  async function connectWhatsApp() {
    setIsStarting(true)
    setError('')
    const result = await startWhatsAppAuthorization()
    setIsStarting(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    if (window.self !== window.top) {
      window.open(result.url, '_blank', 'noopener,noreferrer')
    } else {
      window.location.href = result.url
    }
  }

  return (
    <section className={`whatsapp-connection whatsapp-connection-${status}`} aria-labelledby="whatsapp-connection-title">
      <span className="whatsapp-connection-icon"><MessageCircle aria-hidden="true" /></span>
      <div className="whatsapp-connection-copy">
        <p className="section-kicker">MESSAGING</p>
        <h2 id="whatsapp-connection-title">WhatsApp notifications</h2>
        {status === 'connected' && <p>Vercel Connect is ready for seller submission alerts. For payment alerts, configure approved templates with one body variable: WHATSAPP_PAYMENT_SUCCESS_TEMPLATE_NAME and WHATSAPP_PAYMENT_FAILURE_TEMPLATE_NAME.</p>}
        {status === 'authorization_required' && <p>Authorize the admin account to send seller submission and payment outcome alerts through WhatsApp.</p>}
        {status === 'missing_configuration' && <p>Configure WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_ADMIN_RECIPIENT, WHATSAPP_TEMPLATE_NAME and approved WHATSAPP_PAYMENT_SUCCESS_TEMPLATE_NAME / WHATSAPP_PAYMENT_FAILURE_TEMPLATE_NAME templates in project variables. Online payment alerts also require RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET.</p>}
        {status === 'unavailable' && <p>The WhatsApp connection could not be checked. Seller submissions will remain visible in store notifications.</p>}
        {error && <p className="whatsapp-connection-error" role="alert">{error}</p>}
      </div>
      {(status === 'authorization_required' || status === 'unavailable') && (
        <button className="button button-light whatsapp-connect-button" type="button" disabled={isStarting} onClick={() => void connectWhatsApp()}>
          {isStarting ? <LoaderCircle className="spinner" aria-hidden="true" /> : <Link2 aria-hidden="true" />}
          Connect WhatsApp
        </button>
      )}
    </section>
  )
}
