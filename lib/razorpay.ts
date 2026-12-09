import 'server-only'

import { createHmac, timingSafeEqual } from 'node:crypto'

type RazorpayOrderResponse = { id: string }
export type RazorpayPayment = { id: string; orderId: string; amount: number; status: string }

function getCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID
  const keySecret = process.env.RAZORPAY_KEY_SECRET
  if (!keyId || !keySecret) throw new Error('Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.')
  return { keyId, keySecret }
}

function basicAuthorization(keyId: string, keySecret: string) {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`
}

export function getRazorpayKeyId() {
  return getCredentials().keyId
}

export async function createRazorpayOrder(amount: number, receipt: string): Promise<RazorpayOrderResponse> {
  const { keyId, keySecret } = getCredentials()
  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: basicAuthorization(keyId, keySecret),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ amount, currency: 'INR', receipt }),
    signal: AbortSignal.timeout(15_000),
  })

  if (!response.ok) throw new Error(`Razorpay order creation failed (${response.status}).`)
  const result: unknown = await response.json()
  if (typeof result !== 'object' || result === null || !('id' in result) || typeof result.id !== 'string') {
    throw new Error('Razorpay returned an invalid order response.')
  }
  return { id: result.id }
}

export async function fetchRazorpayPayment(paymentId: string): Promise<RazorpayPayment> {
  const { keyId, keySecret } = getCredentials()
  const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: basicAuthorization(keyId, keySecret) },
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new Error(`Razorpay payment lookup failed (${response.status}).`)
  const result: unknown = await response.json()
  if (
    typeof result !== 'object'
    || result === null
    || !('id' in result) || typeof result.id !== 'string'
    || !('order_id' in result) || typeof result.order_id !== 'string'
    || !('amount' in result) || typeof result.amount !== 'number'
    || !('status' in result) || typeof result.status !== 'string'
  ) {
    throw new Error('Razorpay returned an invalid payment response.')
  }
  return { id: result.id, orderId: result.order_id, amount: result.amount, status: result.status }
}

export async function captureRazorpayPayment(paymentId: string, amount: number): Promise<RazorpayPayment> {
  const { keyId, keySecret } = getCredentials()
  const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/capture`, {
    method: 'POST',
    headers: {
      Authorization: basicAuthorization(keyId, keySecret),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ amount, currency: 'INR' }),
    signal: AbortSignal.timeout(15_000),
  })

  if (!response.ok) {
    const currentPayment = await fetchRazorpayPayment(paymentId)
    if (currentPayment.status === 'captured' && currentPayment.amount === amount) return currentPayment
    throw new Error(`Razorpay payment capture failed (${response.status}).`)
  }

  const capturedPayment = await fetchRazorpayPayment(paymentId)
  if (capturedPayment.status !== 'captured' || capturedPayment.amount !== amount) {
    throw new Error('Razorpay did not confirm the payment capture.')
  }
  return capturedPayment
}

export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string) {
  const { keySecret } = getCredentials()
  if (!/^[a-f0-9]{64}$/i.test(signature)) return false
  const expected = createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest()
  const received = Buffer.from(signature, 'hex')
  return received.length === expected.length && timingSafeEqual(expected, received)
}

export function verifyWebhookSignature(body: string, signature: string) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET
  if (!webhookSecret) throw new Error('Razorpay webhook is not configured. Set RAZORPAY_WEBHOOK_SECRET.')
  if (!/^[a-f0-9]{64}$/i.test(signature)) return false
  const expected = createHmac('sha256', webhookSecret).update(body).digest()
  const received = Buffer.from(signature, 'hex')
  return received.length === expected.length && timingSafeEqual(expected, received)
}

export async function requestRazorpayRefund(paymentId: string) {
  const { keyId, keySecret } = getCredentials()
  const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    headers: {
      Authorization: basicAuthorization(keyId, keySecret),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ notes: { platform: 'regearbay' } }),
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new Error(`Razorpay refund request failed (${response.status}).`)
}
