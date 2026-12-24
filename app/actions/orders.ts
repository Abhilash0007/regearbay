'use server'

import { randomUUID } from 'node:crypto'
import { and, eq, inArray } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getCurrentSession } from '@/lib/access'
import { db } from '@/lib/db'
import { notifications, orders, products } from '@/lib/db/schema'
import { lookupIndiaPincode } from '@/lib/pincode'
import { requestRazorpayRefund } from '@/lib/razorpay'
import { sellerConfiguredShippingProvider } from '@/lib/shipping'

const pincodeSchema = z.string().regex(/^\d{6}$/)
const quoteSchema = z.object({
  productId: z.string().uuid(),
  pincode: pincodeSchema,
  quantity: z.number().int().min(1).max(100).default(1),
})
export type ShippingQuoteResult =
  | { ok: true; productTitle: string; productPrice: number; quantity: number; shippingFee: number; totalAmount: number; handlingDays: number }
  | { ok: false; message: string }

export async function getShippingQuote(input: unknown): Promise<ShippingQuoteResult> {
  const parsed = quoteSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: 'Enter a valid six-digit Indian PIN code.' }

  const postalLookup = await lookupIndiaPincode(parsed.data.pincode)
  if (postalLookup.status === 'invalid') return { ok: false, message: 'That PIN code was not found. Check the six digits and try again.' }
  if (postalLookup.status === 'unavailable') return { ok: false, message: 'PIN code validation is temporarily unavailable. Please try again.' }

  const [product] = await db.select({
    id: products.id,
    title: products.title,
    price: products.price,
    stockCount: products.stockCount,
    status: products.status,
    shippingEnabled: products.shippingEnabled,
    shippingFee: products.shippingFee,
    handlingDays: products.handlingDays,
    sellerPincode: products.sellerPincode,
  }).from(products).where(eq(products.id, parsed.data.productId)).limit(1)

  if (!product || product.status !== 'active') return { ok: false, message: 'This item is no longer available.' }
  if (parsed.data.quantity > product.stockCount) return { ok: false, message: `Only ${product.stockCount} ${product.stockCount === 1 ? 'item is' : 'items are'} in stock.` }
  if (!product.shippingEnabled) return { ok: false, message: 'Online shipping is not enabled for this listing.' }

  const shippingQuote = await sellerConfiguredShippingProvider.quote({
    originPincode: product.sellerPincode,
    destinationPincode: parsed.data.pincode,
    productPrice: product.price,
    sellerShippingFee: product.shippingFee,
    handlingDays: product.handlingDays,
  })
  if (!shippingQuote.available) return { ok: false, message: 'The seller cannot ship to this PIN code.' }

  return {
    ok: true,
    productTitle: product.title,
    productPrice: product.price * parsed.data.quantity,
    quantity: parsed.data.quantity,
    shippingFee: shippingQuote.fee,
    totalAmount: product.price * parsed.data.quantity + shippingQuote.fee,
    handlingDays: shippingQuote.handlingDays,
  }
}

export async function acceptSellerOrder(orderId: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in as the seller for this order.' }

  const parsedId = z.string().uuid().safeParse(orderId)
  if (!parsedId.success) return { ok: false, message: 'That order could not be found.' }

  let updatedId: string | undefined
  try {
    await db.transaction(async (tx) => {
      const [updated] = await tx.update(orders)
        .set({ status: 'preparing', updatedAt: new Date() })
        .where(and(
          eq(orders.id, parsedId.data),
          eq(orders.sellerId, session.user.id),
          eq(orders.status, 'seller_confirmation'),
        ))
        .returning({ id: orders.id, buyerId: orders.buyerId, productTitle: orders.productTitle })
      if (!updated) return

      updatedId = updated.id
      await tx.insert(notifications).values({
        id: randomUUID(),
        userId: updated.buyerId,
        listingId: updated.id,
        kind: 'order_update',
        title: 'Your order was accepted',
        message: `The seller accepted your order for ${updated.productTitle} and is preparing it.`,
      })
    })
  } catch (error) {
    console.error('[orders] Seller could not accept the order.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return { ok: false, message: 'The order could not be accepted. Please try again.' }
  }

  if (!updatedId) return { ok: false, message: 'This order is no longer awaiting your confirmation.' }
  revalidatePath('/my-listings')
  revalidatePath('/my-orders')
  return { ok: true }
}

type GroupRefundResult =
  | { kind: 'ready'; orderIds: string[]; paymentId: string }
  | { kind: 'not_found' }
  | { kind: 'not_cancellable' }
  | { kind: 'payment_missing' }
  | { kind: 'payment_mismatch' }

async function markCheckoutGroupForRefund(orderId: string, userId: string, owner: 'seller' | 'buyer'): Promise<GroupRefundResult> {
  return db.transaction(async (tx) => {
    const [selected] = await tx.select({
      id: orders.id,
      checkoutGroupId: orders.checkoutGroupId,
    }).from(orders).where(eq(orders.id, orderId)).limit(1)
    if (!selected) return { kind: 'not_found' }

    const groupCondition = selected.checkoutGroupId
      ? eq(orders.checkoutGroupId, selected.checkoutGroupId)
      : eq(orders.id, selected.id)
    const lines = await tx.select({
      id: orders.id,
      buyerId: orders.buyerId,
      sellerId: orders.sellerId,
      status: orders.status,
      razorpayPaymentId: orders.razorpayPaymentId,
    }).from(orders).where(groupCondition).orderBy(orders.id).for('update')

    const selectedLine = lines.find((line) => line.id === selected.id)
    if (!selectedLine || (owner === 'seller' ? selectedLine.sellerId !== userId : selectedLine.buyerId !== userId)) {
      return { kind: 'not_found' }
    }
    if (lines.some((line) => !['seller_confirmation', 'preparing'].includes(line.status))) {
      return { kind: 'not_cancellable' }
    }

    const paymentIds = new Set(lines.map((line) => line.razorpayPaymentId).filter((id): id is string => Boolean(id)))
    if (paymentIds.size > 1) return { kind: 'payment_mismatch' }
    const [paymentId] = paymentIds
    if (!paymentId || lines.some((line) => !line.razorpayPaymentId)) return { kind: 'payment_missing' }

    await tx.update(orders).set({ status: 'refund_pending', refundRequested: true, updatedAt: new Date() })
      .where(groupCondition)
    return { kind: 'ready', orderIds: lines.map((line) => line.id), paymentId }
  })
}

async function updateRefundRequest(orderIds: string[], refundRequested: boolean) {
  await db.update(orders).set({ refundRequested, updatedAt: new Date() }).where(and(
    inArray(orders.id, orderIds),
    eq(orders.status, 'refund_pending'),
  ))
}

export async function rejectSellerOrder(orderId: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in as the seller for this order.' }

  const parsedId = z.string().uuid().safeParse(orderId)
  if (!parsedId.success) return { ok: false, message: 'That order could not be found.' }

  let result: GroupRefundResult
  try {
    result = await markCheckoutGroupForRefund(parsedId.data, session.user.id, 'seller')
  } catch (error) {
    console.error('[orders] Seller could not reject the order.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return { ok: false, message: 'The order could not be updated. Please try again.' }
  }

  if (result.kind === 'not_found') return { ok: false, message: 'That order could not be found.' }
  if (result.kind === 'not_cancellable') return { ok: false, message: 'This checkout can no longer be rejected.' }
  if (result.kind === 'payment_mismatch') return { ok: false, message: 'The checkout payment references do not match; contact support to complete the refund.' }
  if (result.kind === 'payment_missing') {
    revalidatePath('/my-listings')
    revalidatePath('/my-orders')
    return { ok: false, message: 'The verified payment reference is missing; contact support to complete the refund.' }
  }

  try {
    await requestRazorpayRefund(result.paymentId)
  } catch (error) {
    await updateRefundRequest(result.orderIds, false)
    console.error('[orders] Seller rejection refund request failed.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    revalidatePath('/my-listings')
    revalidatePath('/my-orders')
    return { ok: false, message: 'The order is marked for refund, but the payment provider did not accept the request. Please contact support.' }
  }

  revalidatePath('/my-listings')
  revalidatePath('/my-orders')
  return { ok: true }
}

export async function updateSellerShipment(input: unknown): Promise<{ ok: true } | { ok: false; message: string }> {
  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in as the seller for this order.' }

  const parsed = z.object({
    orderId: z.string().uuid(),
    status: z.enum(['shipped', 'out_for_delivery', 'delivered']),
    courier: z.string().trim().min(2).max(100).optional(),
    trackingNumber: z.string().trim().min(2).max(100).optional(),
    trackingUrl: z.string().url().refine((value) => new URL(value).protocol === 'https:').optional(),
  }).safeParse(input)
  if (!parsed.success) return { ok: false, message: 'Check the shipping status and tracking details.' }
  if (parsed.data.status === 'shipped' && (!parsed.data.courier || !parsed.data.trackingNumber)) {
    return { ok: false, message: 'Enter a courier name and tracking number before marking the order shipped.' }
  }

  try {
    await db.transaction(async (tx) => {
      const [order] = await tx.select().from(orders).where(and(
        eq(orders.id, parsed.data.orderId),
        eq(orders.sellerId, session.user.id),
      )).for('update')
      if (!order) throw new Error('ORDER_NOT_FOUND')

      const validTransition =
        order.status === parsed.data.status
        || (order.status === 'preparing' && parsed.data.status === 'shipped')
        || (order.status === 'shipped' && ['out_for_delivery', 'delivered'].includes(parsed.data.status))
        || (order.status === 'out_for_delivery' && parsed.data.status === 'delivered')
      if (!validTransition) throw new Error('INVALID_SHIPPING_TRANSITION')

      const courierName = parsed.data.courier ?? order.courierName
      const trackingNumber = parsed.data.trackingNumber ?? order.trackingNumber
      if (parsed.data.status === 'shipped' && (!courierName || !trackingNumber)) {
        throw new Error('TRACKING_REQUIRED')
      }

      await tx.update(orders).set({
        status: parsed.data.status,
        courierName,
        trackingNumber,
        trackingUrl: parsed.data.trackingUrl ?? order.trackingUrl,
        updatedAt: new Date(),
      }).where(eq(orders.id, order.id))

      if (order.status !== parsed.data.status) {
        const statusMessages = {
          shipped: {
            title: 'Your order has shipped',
            message: `The seller shipped your order for ${order.productTitle}.`,
          },
          out_for_delivery: {
            title: 'Your order is out for delivery',
            message: `Your order for ${order.productTitle} is out for delivery.`,
          },
          delivered: {
            title: 'Your order was delivered',
            message: `Your order for ${order.productTitle} has been marked as delivered.`,
          },
        } as const
        const update = statusMessages[parsed.data.status]
        await tx.insert(notifications).values({
          id: randomUUID(),
          userId: order.buyerId,
          listingId: order.id,
          kind: 'order_update',
          title: update.title,
          message: update.message,
        })
      }
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message === 'ORDER_NOT_FOUND') return { ok: false, message: 'This order does not belong to your seller account.' }
    if (message === 'TRACKING_REQUIRED') return { ok: false, message: 'Enter a courier name and tracking number before marking the order shipped.' }
    if (message === 'INVALID_SHIPPING_TRANSITION') return { ok: false, message: 'That shipping status change is not allowed.' }
    console.error('[orders] Seller shipping update failed.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return { ok: false, message: 'The shipping status could not be updated. Please try again.' }
  }

  revalidatePath('/my-listings')
  revalidatePath('/my-orders')
  return { ok: true }
}

export async function cancelBuyerOrder(orderId: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in to manage your orders.' }

  const parsedId = z.string().uuid().safeParse(orderId)
  if (!parsedId.success) return { ok: false, message: 'That order could not be found.' }

  let result: GroupRefundResult
  try {
    result = await markCheckoutGroupForRefund(parsedId.data, session.user.id, 'buyer')
  } catch (error) {
    console.error('[orders] Buyer cancellation could not be recorded.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return { ok: false, message: 'The order could not be cancelled. Please try again.' }
  }
  if (result.kind === 'not_found') return { ok: false, message: 'That order could not be found.' }
  if (result.kind === 'not_cancellable') return { ok: false, message: 'This checkout can no longer be cancelled online.' }
  if (result.kind === 'payment_mismatch') return { ok: false, message: 'The checkout payment references do not match; contact support to complete the refund.' }
  if (result.kind === 'payment_missing') {
    revalidatePath('/my-orders')
    revalidatePath('/my-listings')
    return { ok: false, message: 'The verified payment reference is missing; contact support to complete the refund.' }
  }

  try {
    await requestRazorpayRefund(result.paymentId)
  } catch (error) {
    await updateRefundRequest(result.orderIds, false)
    console.error('[orders] Buyer cancellation refund request failed.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    revalidatePath('/my-orders')
    revalidatePath('/my-listings')
    return { ok: false, message: 'The order is marked for refund, but the payment provider did not accept the request. Please contact support.' }
  }

  revalidatePath('/my-orders')
  revalidatePath('/my-listings')
  return { ok: true }
}

