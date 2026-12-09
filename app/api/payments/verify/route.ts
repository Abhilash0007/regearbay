import { and, eq, gt, inArray, sql } from 'drizzle-orm'
import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { orders, products } from '@/lib/db/schema'
import { captureRazorpayPayment, fetchRazorpayPayment, requestRazorpayRefund, verifyPaymentSignature } from '@/lib/razorpay'
import { sendAdminPaymentWhatsAppNotification } from '@/lib/whatsapp'

const paymentSchema = z.object({
  razorpay_order_id: z.string().min(1).max(100),
  razorpay_payment_id: z.string().min(1).max(100),
  razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/i),
})

function hasValidRequestOrigin(request: NextRequest) {
  const origin = request.headers.get('origin')
  const protocol = request.headers.get('x-forwarded-proto')?.split(',')[0].trim() || request.nextUrl.protocol.slice(0, -1)
  const host = request.headers.get('x-forwarded-host')?.split(',')[0].trim() || request.headers.get('host') || request.nextUrl.host
  if (!origin || !host || (protocol !== 'http' && protocol !== 'https')) return false
  try {
    const originUrl = new URL(origin)
    return originUrl.origin === origin && originUrl.origin === new URL(`${protocol}://${host}`).origin
  } catch {
    return false
  }
}

export async function POST(request: NextRequest) {
  if (!hasValidRequestOrigin(request)) return NextResponse.json({ message: 'Invalid request origin.' }, { status: 403 })
  const configurationError = getDatabaseConfigurationError()
  if (configurationError) return NextResponse.json({ message: configurationError }, { status: 503 })

  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return NextResponse.json({ message: 'Sign in to verify payment.' }, { status: 401 })

  let input: unknown
  try {
    input = await request.json()
  } catch {
    return NextResponse.json({ message: 'Invalid payment response.' }, { status: 400 })
  }
  const parsed = paymentSchema.safeParse(input)
  if (!parsed.success) return NextResponse.json({ message: 'Invalid payment response.' }, { status: 400 })

  const existingOrders = await db.select({
    id: orders.id,
    buyerId: orders.buyerId,
    razorpayOrderId: orders.razorpayOrderId,
    totalAmount: orders.totalAmount,
    checkoutGroupId: orders.checkoutGroupId,
  }).from(orders).where(eq(orders.razorpayOrderId, parsed.data.razorpay_order_id))
  const existing = existingOrders[0]
  if (!existing || existing.buyerId !== session.user.id) return NextResponse.json({ message: 'Order not found.' }, { status: 404 })
  if (existingOrders.some((order) => order.buyerId !== session.user.id)) return NextResponse.json({ message: 'Order not found.' }, { status: 404 })

  let signatureIsValid = false
  try {
    signatureIsValid = verifyPaymentSignature(
      parsed.data.razorpay_order_id,
      parsed.data.razorpay_payment_id,
      parsed.data.razorpay_signature,
    )
  } catch (error) {
    console.error('[payments] Signature verification is not configured.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return NextResponse.json({ message: 'Payment verification is not configured.' }, { status: 503 })
  }
  if (!signatureIsValid) return NextResponse.json({ message: 'Payment signature could not be verified.' }, { status: 400 })

  let razorpayPayment: Awaited<ReturnType<typeof fetchRazorpayPayment>>
  try {
    razorpayPayment = await fetchRazorpayPayment(parsed.data.razorpay_payment_id)
  } catch (error) {
    console.error('[payments] Provider payment lookup failed.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return NextResponse.json({ message: 'Payment is being checked with the payment provider. Check My Orders shortly.' }, { status: 503 })
  }
  if (razorpayPayment.id !== parsed.data.razorpay_payment_id || razorpayPayment.orderId !== parsed.data.razorpay_order_id) {
    return NextResponse.json({ message: 'The payment does not match this order.' }, { status: 400 })
  }
  const expectedAmount = existingOrders.reduce((total, order) => total + order.totalAmount, 0)
  if (razorpayPayment.amount !== expectedAmount) {
    return NextResponse.json({ message: 'The verified payment amount does not match this order.' }, { status: 400 })
  }
  if (razorpayPayment.status === 'authorized') {
    try {
      razorpayPayment = await captureRazorpayPayment(parsed.data.razorpay_payment_id, expectedAmount)
    } catch (error) {
      console.error('[payments] Authorized payment capture failed.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
      return NextResponse.json({ message: 'Payment authorization is awaiting capture. Check My Orders shortly.' }, { status: 503 })
    }
  }
  if (razorpayPayment.status !== 'captured') {
    return NextResponse.json({ message: 'Payment has not been captured yet. Check My Orders for the latest status.' }, { status: 409 })
  }

  let refundRequired = false
  let finalStatus: 'seller_confirmation' | 'refund_pending' = 'seller_confirmation'
  let paymentNotification: { id: string; productTitle: string; totalAmount: number } | null = null
  try {
    await db.transaction(async (tx) => {
      const orderLines = await tx.select().from(orders).where(and(
        existing.checkoutGroupId
          ? eq(orders.checkoutGroupId, existing.checkoutGroupId)
          : eq(orders.id, existing.id),
        eq(orders.buyerId, session.user.id),
      )).for('update')
      if (!orderLines.length || orderLines.length !== existingOrders.length) throw new Error('ORDER_NOT_FOUND')

      const allAlreadyPaid = orderLines.every((order) =>
        order.paymentStatus === 'successful' && order.razorpayPaymentId === parsed.data.razorpay_payment_id,
      )
      if (allAlreadyPaid) {
        if (orderLines.some((order) => order.status === 'refund_pending')) {
          finalStatus = 'refund_pending'
          if (orderLines.some((order) => !order.refundRequested)) {
            refundRequired = true
            await tx.update(orders).set({ refundRequested: true, updatedAt: new Date() })
              .where(existing.checkoutGroupId
                ? eq(orders.checkoutGroupId, existing.checkoutGroupId)
                : eq(orders.id, existing.id))
          }
        }
        return
      }
      if (orderLines.some((order) => order.paymentStatus === 'successful' || order.razorpayPaymentId)) {
        throw new Error('PAYMENT_ALREADY_RECORDED')
      }

      const now = new Date()
      const allReservationsValid = orderLines.every((order) =>
        order.status === 'pending_payment' && order.reservedUntil > now,
      )
      const inventory = allReservationsValid
        ? await tx.select({
          id: products.id,
          stockCount: products.stockCount,
          status: products.status,
        }).from(products).where(inArray(products.id, orderLines.map((order) => order.productId)))
          .orderBy(products.id).for('update')
        : []
      const allInventoryAvailable = inventory.length === orderLines.length
        && orderLines.every((order) => {
          const product = inventory.find((item) => item.id === order.productId)
          return product?.status === 'active' && product.stockCount >= order.quantity
        })

      if (allReservationsValid && allInventoryAvailable) {
        for (const order of orderLines) {
          await tx.update(products).set({
            stockCount: sql`${products.stockCount} - ${order.quantity}`,
            status: sql`CASE WHEN ${products.stockCount} <= ${order.quantity} THEN 'out_of_stock' ELSE 'active' END`,
            updatedAt: now,
          }).where(and(
            eq(products.id, order.productId),
            eq(products.status, 'active'),
            gt(products.stockCount, order.quantity - 1),
          ))
        }
        await tx.update(orders).set({
          status: 'seller_confirmation',
          paymentStatus: 'successful',
          stockDeducted: true,
          razorpayPaymentId: parsed.data.razorpay_payment_id,
          updatedAt: now,
        }).where(existing.checkoutGroupId
          ? eq(orders.checkoutGroupId, existing.checkoutGroupId)
          : eq(orders.id, existing.id))
      } else {
        await tx.update(orders).set({
          status: 'refund_pending',
          paymentStatus: 'successful',
          refundRequested: true,
          razorpayPaymentId: parsed.data.razorpay_payment_id,
          updatedAt: now,
        }).where(existing.checkoutGroupId
          ? eq(orders.checkoutGroupId, existing.checkoutGroupId)
          : eq(orders.id, existing.id))
        refundRequired = true
        finalStatus = 'refund_pending'
      }
      paymentNotification = {
        id: existing.checkoutGroupId ?? existing.id,
        productTitle: orderLines.map((order) => order.productTitle).join(', '),
        totalAmount: expectedAmount,
      }
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message === 'ORDER_NOT_FOUND') return NextResponse.json({ message: 'Order not found.' }, { status: 404 })
    if (message === 'PAYMENT_ALREADY_RECORDED') return NextResponse.json({ message: 'A different payment is already recorded for this order.' }, { status: 409 })
    console.error('[payments] Verified payment could not be recorded.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return NextResponse.json({ message: 'Payment is verified but could not be recorded. Please contact support.' }, { status: 500 })
  }

  if (paymentNotification) {
    await sendAdminPaymentWhatsAppNotification('success', paymentNotification)
  }

  if (refundRequired) {
    try {
      await requestRazorpayRefund(parsed.data.razorpay_payment_id)
    } catch (error) {
      await db.update(orders).set({ refundRequested: false, updatedAt: new Date() }).where(and(
        existing.checkoutGroupId
          ? eq(orders.checkoutGroupId, existing.checkoutGroupId)
          : eq(orders.id, existing.id),
        eq(orders.status, 'refund_pending'),
      ))
      console.error('[payments] Expired-order refund request failed.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
      return NextResponse.json({ ok: true, status: 'refund_pending' })
    }
    return NextResponse.json({ ok: true, status: 'refund_pending' })
  }

  return NextResponse.json({ ok: true, status: finalStatus })
}
