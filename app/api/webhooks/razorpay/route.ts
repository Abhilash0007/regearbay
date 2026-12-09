import { and, eq, gt, inArray, sql } from 'drizzle-orm'
import { NextResponse, type NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { orders, paymentWebhookEvents, products } from '@/lib/db/schema'
import { captureRazorpayPayment, requestRazorpayRefund, verifyWebhookSignature } from '@/lib/razorpay'
import { sendAdminPaymentWhatsAppNotification } from '@/lib/whatsapp'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function getNestedRecord(value: unknown, ...keys: string[]): Record<string, unknown> | null {
  let current: unknown = value
  for (const key of keys) {
    if (!isRecord(current)) return null
    current = current[key]
  }
  return isRecord(current) ? current : null
}

export async function POST(request: NextRequest) {
  const configurationError = getDatabaseConfigurationError()
  if (configurationError) return NextResponse.json({ message: configurationError }, { status: 503 })

  const signature = request.headers.get('x-razorpay-signature')
  const eventId = request.headers.get('x-razorpay-event-id')
  if (!signature || !eventId || eventId.length > 200) {
    return NextResponse.json({ message: 'Missing webhook signature or event identifier.' }, { status: 400 })
  }

  const body = await request.text()
  let validSignature = false
  try {
    validSignature = verifyWebhookSignature(body, signature)
  } catch (error) {
    console.error('[payments] Webhook verification is not configured.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return NextResponse.json({ message: 'Webhook verification is not configured.' }, { status: 503 })
  }
  if (!validSignature) return NextResponse.json({ message: 'Invalid webhook signature.' }, { status: 400 })

  let event: unknown
  try {
    event = JSON.parse(body)
  } catch {
    return NextResponse.json({ message: 'Invalid webhook payload.' }, { status: 400 })
  }
  if (!isRecord(event) || typeof event.event !== 'string') {
    return NextResponse.json({ message: 'Invalid webhook payload.' }, { status: 400 })
  }
  const eventName = event.event
  let processingEventName = eventName

  let razorpayOrderId: string | null = null
  let paymentId: string | null = null
  let shouldRequestRefund = false
  const paymentNotification: { current: { outcome: 'success' | 'failure'; order: { id: string; productTitle: string; totalAmount: number } } | null } = { current: null }
  const payment = getNestedRecord(event, 'payload', 'payment', 'entity')
  const refund = getNestedRecord(event, 'payload', 'refund', 'entity')
  if (payment && typeof payment.order_id === 'string') razorpayOrderId = payment.order_id
  if (payment && typeof payment.id === 'string') paymentId = payment.id
  if (refund && typeof refund.payment_id === 'string') paymentId = refund.payment_id

  if (eventName === 'payment.authorized' && razorpayOrderId && paymentId) {
    const ordersForPayment = await db.select({
      totalAmount: orders.totalAmount,
    }).from(orders).where(eq(orders.razorpayOrderId, razorpayOrderId))
    if (ordersForPayment.length) {
      const expectedAmount = ordersForPayment.reduce((total, order) => total + order.totalAmount, 0)
      if (typeof payment?.amount !== 'number' || payment.amount !== expectedAmount) {
        return NextResponse.json({ message: 'Webhook payment amount does not match the order.' }, { status: 400 })
      }
      try {
        await captureRazorpayPayment(paymentId, expectedAmount)
        processingEventName = 'payment.captured'
      } catch (error) {
        console.error('[payments] Authorized webhook payment capture failed.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
        return NextResponse.json({ message: 'Payment capture is still pending.' }, { status: 503 })
      }
    }
  }

  try {
    await db.transaction(async (tx) => {
      const [newEvent] = await tx.insert(paymentWebhookEvents).values({ id: eventId })
        .onConflictDoNothing()
        .returning({ id: paymentWebhookEvents.id })
      if (!newEvent) return

      if (razorpayOrderId && paymentId && ['payment.captured', 'order.paid', 'payment.failed'].includes(processingEventName)) {
        const firstOrder = await tx.select().from(orders).where(eq(orders.razorpayOrderId, razorpayOrderId)).limit(1)
        const order = firstOrder[0]
        const orderLines = order
          ? await tx.select().from(orders).where(order.checkoutGroupId
            ? eq(orders.checkoutGroupId, order.checkoutGroupId)
            : eq(orders.id, order.id)).for('update')
          : []
        const groupCondition = order?.checkoutGroupId
          ? eq(orders.checkoutGroupId, order.checkoutGroupId)
          : order ? eq(orders.id, order.id) : undefined
        if (order && processingEventName === 'payment.failed') {
          if (orderLines.every((line) => line.status === 'pending_payment' && line.paymentStatus === 'pending')) {
            await tx.update(orders).set({ status: 'cancelled', paymentStatus: 'failed', updatedAt: new Date() })
              .where(and(groupCondition!, eq(orders.status, 'pending_payment')))
            paymentNotification.current = {
              outcome: 'failure',
              order: {
                id: order.checkoutGroupId ?? order.id,
                productTitle: orderLines.map((line) => line.productTitle).join(', '),
                totalAmount: orderLines.reduce((total, line) => total + line.totalAmount, 0),
              },
            }
          }
        } else if (order && processingEventName !== 'payment.failed') {
          const expectedAmount = orderLines.reduce((total, line) => total + line.totalAmount, 0)
          if (typeof payment?.amount !== 'number' || payment.amount !== expectedAmount) {
            throw new Error('PAYMENT_AMOUNT_MISMATCH')
          }
          if (orderLines.every((line) => line.paymentStatus === 'successful' && line.razorpayPaymentId === paymentId)
            && orderLines.some((line) => line.status === 'refund_pending')) {
            if (orderLines.some((line) => !line.refundRequested)) {
              shouldRequestRefund = true
              await tx.update(orders).set({ refundRequested: true, updatedAt: new Date() }).where(groupCondition!)
            }
          } else if (!orderLines.every((line) => line.paymentStatus === 'successful')) {
            const now = new Date()
            const allReservationsValid = orderLines.every((line) =>
              line.status === 'pending_payment' && line.reservedUntil > now,
            )
            const inventory = allReservationsValid
              ? await tx.select({
                id: products.id,
                stockCount: products.stockCount,
                status: products.status,
              }).from(products).where(inArray(products.id, orderLines.map((line) => line.productId)))
                .orderBy(products.id).for('update')
              : []
            const allInventoryAvailable = inventory.length === orderLines.length
              && orderLines.every((line) => {
                const product = inventory.find((item) => item.id === line.productId)
                return product?.status === 'active' && product.stockCount >= line.quantity
              })

            if (allReservationsValid && allInventoryAvailable) {
              for (const line of orderLines) {
                await tx.update(products).set({
                  stockCount: sql`${products.stockCount} - ${line.quantity}`,
                  status: sql`CASE WHEN ${products.stockCount} <= ${line.quantity} THEN 'out_of_stock' ELSE 'active' END`,
                  updatedAt: now,
                }).where(and(
                  eq(products.id, line.productId),
                  eq(products.status, 'active'),
                  gt(products.stockCount, line.quantity - 1),
                ))
              }
              await tx.update(orders).set({
                status: 'seller_confirmation',
                paymentStatus: 'successful',
                stockDeducted: true,
                razorpayPaymentId: paymentId,
                updatedAt: now,
              }).where(groupCondition!)
            } else {
              shouldRequestRefund = true
              await tx.update(orders).set({
                status: 'refund_pending',
                paymentStatus: 'successful',
                refundRequested: true,
                razorpayPaymentId: paymentId,
                updatedAt: now,
              }).where(groupCondition!)
            }
            paymentNotification.current = {
              outcome: 'success',
              order: {
                id: order.checkoutGroupId ?? order.id,
                productTitle: orderLines.map((line) => line.productTitle).join(', '),
                totalAmount: expectedAmount,
              },
            }
          }
        }
      } else if (paymentId && processingEventName.startsWith('refund.')) {
        const refundOrders = await tx.select().from(orders).where(eq(orders.razorpayPaymentId, paymentId)).for('update')
        if (refundOrders.length && refundOrders.every((order) => order.status === 'refund_pending')) {
          if (processingEventName === 'refund.processed') {
            for (const order of refundOrders) {
              if (!order.stockDeducted) continue
              await tx.update(products).set({
                stockCount: sql`${products.stockCount} + ${order.quantity}`,
                status: sql`CASE WHEN ${products.status} = 'out_of_stock' AND ${products.stockCount} + ${order.quantity} > 0 THEN 'active' ELSE ${products.status} END`,
                updatedAt: new Date(),
              }).where(eq(products.id, order.productId))
            }
            await tx.update(orders).set({
              status: 'refunded',
              paymentStatus: 'refunded',
              refundRequested: true,
              stockDeducted: false,
              updatedAt: new Date(),
            })
              .where(inArray(orders.id, refundOrders.map((order) => order.id)))
          } else if (processingEventName === 'refund.failed') {
            await tx.update(orders).set({ status: 'refund_pending', paymentStatus: 'successful', updatedAt: new Date() })
              .where(inArray(orders.id, refundOrders.map((order) => order.id)))
          }
        }
      }

    })
  } catch (error) {
    if (error instanceof Error && error.message === 'PAYMENT_AMOUNT_MISMATCH') {
      return NextResponse.json({ message: 'Webhook payment amount does not match the order.' }, { status: 400 })
    }
    console.error('[payments] Webhook processing failed.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return NextResponse.json({ message: 'Webhook could not be processed.' }, { status: 500 })
  }

  if (paymentNotification.current) {
    await sendAdminPaymentWhatsAppNotification(paymentNotification.current.outcome, paymentNotification.current.order)
  }

  if (shouldRequestRefund && paymentId) {
    try {
      await requestRazorpayRefund(paymentId)
    } catch (error) {
      await db.update(orders).set({ refundRequested: false, updatedAt: new Date() }).where(and(
        eq(orders.razorpayPaymentId, paymentId),
        eq(orders.status, 'refund_pending'),
      ))
      await db.delete(paymentWebhookEvents).where(eq(paymentWebhookEvents.id, eventId))
      console.error('[payments] Stale-payment refund request failed.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
      return NextResponse.json({ message: 'Payment was recorded; refund initiation needs attention.' }, { status: 503 })
    }
  }
  return NextResponse.json({ received: true })
}
