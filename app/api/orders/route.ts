import { and, eq, inArray, lt } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { orders, products } from '@/lib/db/schema'
import { lookupIndiaPincode } from '@/lib/pincode'
import { createRazorpayOrder, getRazorpayKeyId } from '@/lib/razorpay'
import { sendAdminPaymentWhatsAppNotification } from '@/lib/whatsapp'

const addressSchema = z.object({
  productId: z.string().uuid().optional(),
  expectedTotalAmount: z.number().int().positive().optional(),
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity: z.number().int().min(1).max(100),
    expectedTotalAmount: z.number().int().positive(),
  })).min(1).max(20).optional(),
  customerName: z.string().trim().min(2).max(100),
  customerPhone: z.string().trim().regex(/^[+0-9 ()-]{8,24}$/).refine((value) => {
    const digits = value.replace(/\D/g, '')
    return digits.length >= 8 && digits.length <= 15
  }),
  addressLine1: z.string().trim().min(5).max(200),
  addressLine2: z.string().trim().max(200).optional().default(''),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  pincode: z.string().regex(/^\d{6}$/),
}).refine((value) => {
  if (value.items) return new Set(value.items.map((item) => item.productId)).size === value.items.length
  return Boolean(value.productId && value.expectedTotalAmount)
}, { message: 'Choose valid items for checkout.' })

type CartOrderInput = z.infer<typeof addressSchema> & { items: NonNullable<z.infer<typeof addressSchema>['items']> }

const reservableStatuses = ['pending_payment'] as const

function hasValidRequestOrigin(request: NextRequest) {
  const origin = request.headers.get('origin')
  const forwardedProtocol = request.headers.get('x-forwarded-proto')?.split(',')[0].trim()
  const protocol = forwardedProtocol || request.nextUrl.protocol.slice(0, -1)
  const host = request.headers.get('x-forwarded-host')?.split(',')[0].trim()
    || request.headers.get('host')
    || request.nextUrl.host
  if (!origin || !host || (protocol !== 'http' && protocol !== 'https')) return false
  try {
    const originUrl = new URL(origin)
    return originUrl.origin === origin && originUrl.origin === new URL(`${protocol}://${host}`).origin
  } catch {
    return false
  }
}

function normalizeLocation(value: string) {
  const normalized = value.trim().toLowerCase().replace(/[^a-z]/g, '')
  const aliases: Record<string, string> = {
    nctofdelhi: 'delhi',
    nationalcapitalterritoryofdelhi: 'delhi',
    orissa: 'odisha',
    pondicherry: 'puducherry',
    uttaranchal: 'uttarakhand',
  }
  return aliases[normalized] ?? normalized
}

async function createCartOrder(input: CartOrderInput, buyer: { id: string; email: string }, deliveryState: string) {
  const checkoutGroupId = randomUUID()
  const now = new Date()
  const reservedUntil = new Date(now.getTime() + 15 * 60 * 1000)

  let lines: Array<{ id: string; productTitle: string; totalAmount: number }>
  try {
    lines = await db.transaction(async (tx) => {
      const productIds = input.items.map((item) => item.productId)
      const inventory = await tx.select({
        id: products.id,
        title: products.title,
        price: products.price,
        stockCount: products.stockCount,
        status: products.status,
        userId: products.userId,
        shippingEnabled: products.shippingEnabled,
        shippingFee: products.shippingFee,
        handlingDays: products.handlingDays,
      }).from(products).where(inArray(products.id, productIds)).orderBy(products.id).for('update')
      if (inventory.length !== productIds.length) throw new Error('PRODUCT_UNAVAILABLE')
      const byId = new Map(inventory.map((product) => [product.id, product]))

      await tx.update(orders).set({ status: 'cancelled', paymentStatus: 'expired', updatedAt: now }).where(and(
        inArray(orders.productId, productIds),
        eq(orders.status, 'pending_payment'),
        lt(orders.reservedUntil, now),
      ))
      const [reservation] = await tx.select({ id: orders.id }).from(orders).where(and(
        inArray(orders.productId, productIds),
        eq(orders.status, 'pending_payment'),
      )).limit(1)
      if (reservation) throw new Error('PRODUCT_RESERVED')

      const createdLines = []
      for (const item of input.items) {
        const product = byId.get(item.productId)
        if (!product || product.status !== 'active' || product.stockCount < item.quantity) throw new Error('PRODUCT_UNAVAILABLE')
        if (product.userId === buyer.id) throw new Error('CANNOT_BUY_OWN_LISTING')
        if (!product.shippingEnabled) throw new Error('SHIPPING_DISABLED')

        const productPrice = product.price * 100
        const shippingFee = product.shippingFee * 100
        const lineAmount = productPrice * item.quantity + shippingFee
        if (!Number.isSafeInteger(lineAmount) || lineAmount <= 0) throw new Error('INVALID_TOTAL')
        if (product.price * item.quantity + product.shippingFee !== item.expectedTotalAmount) throw new Error('QUOTE_CHANGED')

        const id = randomUUID()
        await tx.insert(orders).values({
          id,
          checkoutGroupId,
          productId: product.id,
          buyerId: buyer.id,
          sellerId: product.userId,
          productTitle: product.title,
          productPrice,
          quantity: item.quantity,
          shippingFee,
          totalAmount: lineAmount,
          status: 'pending_payment',
          paymentStatus: 'pending',
          customerName: input.customerName,
          customerEmail: buyer.email,
          customerPhone: input.customerPhone,
          addressLine1: input.addressLine1,
          addressLine2: input.addressLine2 || null,
          city: input.city,
          state: deliveryState,
          pincode: input.pincode,
          handlingDays: product.handlingDays,
          reservedUntil,
        })
        createdLines.push({ id, productTitle: product.title, totalAmount: lineAmount })
      }
      return createdLines
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message === 'PRODUCT_UNAVAILABLE') return NextResponse.json({ message: 'One or more items are no longer available in the requested quantities.' }, { status: 409 })
    if (message === 'CANNOT_BUY_OWN_LISTING') return NextResponse.json({ message: 'You cannot buy your own listing.' }, { status: 403 })
    if (message === 'SHIPPING_DISABLED') return NextResponse.json({ message: 'Online shipping must be enabled by the store for every cart item.' }, { status: 400 })
    if (message === 'PRODUCT_RESERVED') return NextResponse.json({ message: 'Another buyer is checking out one of these items. Please try again later.' }, { status: 409 })
    if (message === 'INVALID_TOTAL') return NextResponse.json({ message: 'The cart total is invalid.' }, { status: 400 })
    if (message === 'QUOTE_CHANGED') return NextResponse.json({ message: 'A seller updated an item price or shipping fee. Review your cart and try again.' }, { status: 409 })
    if (message.includes('orders_active_product_idx')) return NextResponse.json({ message: 'Another buyer is checking out one of these items. Please try again later.' }, { status: 409 })
    console.error('[orders] Cart reservation failed.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return NextResponse.json({ message: 'The cart could not be reserved. Please try again.' }, { status: 500 })
  }

  const amount = lines.reduce((total, line) => total + line.totalAmount, 0)
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    await db.update(orders).set({ status: 'cancelled', paymentStatus: 'failed', updatedAt: new Date() })
      .where(eq(orders.checkoutGroupId, checkoutGroupId))
    return NextResponse.json({ message: 'The cart total is invalid.' }, { status: 400 })
  }

  try {
    const razorpayOrder = await createRazorpayOrder(amount, checkoutGroupId)
    await db.update(orders).set({ razorpayOrderId: razorpayOrder.id, updatedAt: new Date() })
      .where(and(eq(orders.checkoutGroupId, checkoutGroupId), eq(orders.status, 'pending_payment')))
    return NextResponse.json({
      keyId: getRazorpayKeyId(),
      orderId: razorpayOrder.id,
      amount,
      currency: 'INR',
      localOrderId: checkoutGroupId,
      customerName: input.customerName,
      customerEmail: buyer.email,
      customerPhone: input.customerPhone,
    })
  } catch (error) {
    await db.update(orders).set({ status: 'cancelled', paymentStatus: 'failed', updatedAt: new Date() })
      .where(and(eq(orders.checkoutGroupId, checkoutGroupId), eq(orders.status, 'pending_payment')))
    console.error('[orders] Cart Razorpay order creation failed.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    await sendAdminPaymentWhatsAppNotification('checkout_failure', {
      id: checkoutGroupId,
      productTitle: lines.map((line) => line.productTitle).join(', '),
      totalAmount: amount,
    })
    const message = error instanceof Error && error.message.includes('not configured')
      ? 'Online payment is not set up for this store yet. Please contact the store administrator.'
      : 'Secure payment could not be started. Please try again.'
    return NextResponse.json({ message }, { status: 503 })
  }
}

export async function POST(request: NextRequest) {
  if (!hasValidRequestOrigin(request)) return NextResponse.json({ message: 'Invalid request origin.' }, { status: 403 })

  const configurationError = getDatabaseConfigurationError()
  if (configurationError) return NextResponse.json({ message: configurationError }, { status: 503 })

  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return NextResponse.json({ message: 'Sign in to place an order.' }, { status: 401 })

  let input: unknown
  try {
    input = await request.json()
  } catch {
    return NextResponse.json({ message: 'Enter valid delivery details.' }, { status: 400 })
  }
  const parsed = addressSchema.safeParse(input)
  if (!parsed.success) return NextResponse.json({ message: 'Check the delivery name, phone, address, city, state and PIN code.' }, { status: 400 })

  const postalLookup = await lookupIndiaPincode(parsed.data.pincode)
  if (postalLookup.status === 'invalid') return NextResponse.json({ message: 'That delivery PIN code was not found.' }, { status: 400 })
  if (postalLookup.status === 'unavailable') return NextResponse.json({ message: 'PIN code validation is temporarily unavailable. Please try again.' }, { status: 503 })
  if (!postalLookup.states.some((state) => normalizeLocation(state) === normalizeLocation(parsed.data.state))) {
    return NextResponse.json({ message: 'The delivery state does not match the entered PIN code.' }, { status: 400 })
  }

  if (parsed.data.items) {
    return createCartOrder(parsed.data as CartOrderInput, { id: session.user.id, email: session.user.email }, postalLookup.states[0])
  }
  if (!parsed.data.productId || !parsed.data.expectedTotalAmount) {
    return NextResponse.json({ message: 'Choose an item to buy.' }, { status: 400 })
  }

  const singleProductId = parsed.data.productId
  const singleExpectedTotalAmount = parsed.data.expectedTotalAmount
  const orderId = randomUUID()
  const now = new Date()
  const reservedUntil = new Date(now.getTime() + 15 * 60 * 1000)
  let amount = 0
  let reusableRazorpayOrderId: string | null = null
  const orderAlert: { current: { id: string; productTitle: string; totalAmount: number } | null } = { current: null }

  try {
    await db.transaction(async (tx) => {
      const [product] = await tx.select({
        id: products.id,
        title: products.title,
        price: products.price,
        stockCount: products.stockCount,
        status: products.status,
        userId: products.userId,
        shippingEnabled: products.shippingEnabled,
        shippingFee: products.shippingFee,
        handlingDays: products.handlingDays,
      }).from(products).where(eq(products.id, singleProductId)).for('update')

      if (!product || product.status !== 'active') throw new Error('PRODUCT_UNAVAILABLE')
      if (product.stockCount < 1) throw new Error('PRODUCT_UNAVAILABLE')
      if (product.userId === session.user.id) throw new Error('CANNOT_BUY_OWN_LISTING')
      if (!product.shippingEnabled) throw new Error('SHIPPING_DISABLED')

      await tx.update(orders).set({ status: 'cancelled', paymentStatus: 'expired', updatedAt: now }).where(and(
        eq(orders.productId, product.id),
        eq(orders.status, 'pending_payment'),
        lt(orders.reservedUntil, now),
      ))

      const [existingOrder] = await tx.select({
        id: orders.id,
        buyerId: orders.buyerId,
        status: orders.status,
        razorpayOrderId: orders.razorpayOrderId,
        totalAmount: orders.totalAmount,
        customerName: orders.customerName,
        customerPhone: orders.customerPhone,
        addressLine1: orders.addressLine1,
        addressLine2: orders.addressLine2,
        city: orders.city,
        pincode: orders.pincode,
        state: orders.state,
        reservedUntil: orders.reservedUntil,
      }).from(orders).where(and(
        eq(orders.productId, product.id),
        inArray(orders.status, [...reservableStatuses]),
      )).limit(1)
      if (existingOrder) {
        const sameBuyerAndAddress =
          existingOrder.buyerId === session.user.id
          && existingOrder.status === 'pending_payment'
          && existingOrder.reservedUntil > now
          && existingOrder.customerName === parsed.data.customerName
          && existingOrder.customerPhone === parsed.data.customerPhone
          && existingOrder.addressLine1 === parsed.data.addressLine1
          && (existingOrder.addressLine2 ?? '') === parsed.data.addressLine2
          && existingOrder.city === parsed.data.city
          && normalizeLocation(existingOrder.state) === normalizeLocation(parsed.data.state)
          && existingOrder.pincode === parsed.data.pincode
        if (
          !sameBuyerAndAddress
          || !existingOrder.razorpayOrderId
          ||           existingOrder.totalAmount !== singleExpectedTotalAmount * 100
        ) {
          throw new Error(existingOrder.buyerId === session.user.id
            ? 'EXISTING_CHECKOUT_PENDING'
            : 'PRODUCT_RESERVED')
        }
        reusableRazorpayOrderId = existingOrder.razorpayOrderId
        amount = existingOrder.totalAmount
        return
      }

      const productPrice = product.price * 100
      const shippingFee = product.shippingFee * 100
      amount = productPrice + shippingFee
      if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('INVALID_TOTAL')
      if (product.price + product.shippingFee !== singleExpectedTotalAmount) throw new Error('QUOTE_CHANGED')
      orderAlert.current = { id: orderId, productTitle: product.title, totalAmount: amount }

      await tx.insert(orders).values({
        id: orderId,
        productId: product.id,
        buyerId: session.user.id,
        sellerId: product.userId,
        productTitle: product.title,
        productPrice,
        shippingFee,
        totalAmount: amount,
        status: 'pending_payment',
        paymentStatus: 'pending',
        customerName: parsed.data.customerName,
        customerEmail: session.user.email,
        customerPhone: parsed.data.customerPhone,
        addressLine1: parsed.data.addressLine1,
        addressLine2: parsed.data.addressLine2 || null,
        city: parsed.data.city,
        state: postalLookup.states[0],
        pincode: parsed.data.pincode,
        handlingDays: product.handlingDays,
        reservedUntil,
      })
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message === 'PRODUCT_UNAVAILABLE') return NextResponse.json({ message: 'This item is no longer available.' }, { status: 409 })
    if (message === 'CANNOT_BUY_OWN_LISTING') return NextResponse.json({ message: 'You cannot buy your own listing.' }, { status: 403 })
    if (message === 'SHIPPING_DISABLED') return NextResponse.json({ message: 'Online shipping is not enabled for this listing.' }, { status: 400 })
    if (message === 'PRODUCT_RESERVED') return NextResponse.json({ message: 'Another buyer is checking out this item. Please try again later.' }, { status: 409 })
    if (message === 'EXISTING_CHECKOUT_PENDING') return NextResponse.json({ message: 'Your earlier checkout is still reserved. Continue with the same delivery details or try again after 15 minutes.' }, { status: 409 })
    if (message === 'INVALID_TOTAL') return NextResponse.json({ message: 'The order amount is invalid.' }, { status: 400 })
    if (message === 'QUOTE_CHANGED') return NextResponse.json({ message: 'The seller updated the price or shipping fee. Check the latest total and try again.' }, { status: 409 })
    if (message.includes('orders_active_product_idx')) return NextResponse.json({ message: 'Another buyer is checking out this item. Please try again later.' }, { status: 409 })
    console.error('[orders] Reservation failed.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return NextResponse.json({ message: 'The order could not be reserved. Please try again.' }, { status: 500 })
  }

  if (reusableRazorpayOrderId) {
    return NextResponse.json({
      keyId: getRazorpayKeyId(),
      orderId: reusableRazorpayOrderId,
      amount,
      currency: 'INR',
      customerName: parsed.data.customerName,
      customerEmail: session.user.email,
      customerPhone: parsed.data.customerPhone,
    })
  }

  try {
    const razorpayOrder = await createRazorpayOrder(amount, orderId)
    await db.update(orders).set({ razorpayOrderId: razorpayOrder.id, updatedAt: new Date() }).where(eq(orders.id, orderId))
    return NextResponse.json({
      keyId: getRazorpayKeyId(),
      orderId: razorpayOrder.id,
      amount,
      currency: 'INR',
      localOrderId: orderId,
      customerName: parsed.data.customerName,
      customerEmail: session.user.email,
      customerPhone: parsed.data.customerPhone,
    })
  } catch (error) {
    await db.update(orders).set({ status: 'cancelled', paymentStatus: 'failed', updatedAt: new Date() }).where(and(
      eq(orders.id, orderId),
      eq(orders.status, 'pending_payment'),
    ))
    console.error('[orders] Razorpay order creation failed.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    if (orderAlert.current) {
      await sendAdminPaymentWhatsAppNotification('checkout_failure', orderAlert.current)
    }
    const message = error instanceof Error && error.message.includes('not configured')
      ? 'Online payment is not set up for this store yet. Please contact the store administrator.'
      : 'Secure payment could not be started. Please try again.'
    return NextResponse.json({ message }, { status: 503 })
  }
}
