
'use server'

import { and, desc, eq } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getCurrentSession, isAdminEmail, requireAdmin } from '@/lib/access'
import { db } from '@/lib/db'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { notifications, products, tradeInRequests, tradeInDeviceCatalogue, user } from '@/lib/db/schema'
import { MEDIA_ORIGIN } from '@/lib/media-config'
import { lookupBengaluruPincode } from '@/lib/pincode'
import { tradeInRequestSchema } from '@/lib/validation'
import { calculateTradeInEstimate } from '@/lib/trade-in-valuation'

export type TradeInActionResult =
  | { ok: true; requestId: string }
  | { ok: false; message: string }

type AdminTradeInActionResult =
  | { ok: true }
  | { ok: false; message: string }

const requestIdSchema = z.string().trim().min(1).max(100)

const reviewSchema = z.object({
  requestId: requestIdSchema,
  estimatedOffer: z.number().int().min(0).max(10000000).nullable(),
  finalOffer: z.number().int().min(0).max(10000000).nullable(),
  adminNote: z.string().trim().max(1000).default(''),
  inspectionAt: z.string().datetime().nullable(),
})

const customerResponseSchema = z.object({
  requestId: requestIdSchema,
  response: z.enum(['accept', 'decline']),
})

const progressSchema = z.object({
  requestId: requestIdSchema,
  status: z.enum(['device_received', 'verified', 'rejected']),
})

const settlementSchema = z.object({
  requestId: requestIdSchema,
  method: z.enum(['upi', 'bank_transfer', 'store_credit', 'other']),
  reference: z.string().trim().min(2).max(200),
})

async function notifyTradeInCustomer(
  userId: string,
  requestId: string,
  title: string,
  message: string,
) {
  await db.insert(notifications).values({
    id: randomUUID(),
    userId,
    listingId: requestId,
    kind: 'trade_in',
    title,
    message,
  })
}

function refreshTradeInPages() {
  revalidatePath('/admin')
  revalidatePath('/my-trade-ins')
}

/**
 * Customer submission
 */
export async function submitTradeInRequest(
  input: unknown,
): Promise<TradeInActionResult> {
  const configurationError = getDatabaseConfigurationError()

  if (configurationError) {
    return { ok: false, message: configurationError }
  }

  const session = await getCurrentSession()

  if (!session?.user) {
    return { ok: false, message: 'Sign in before submitting a trade-in request.' }
  }

  if (isAdminEmail(session.user.email)) {
    return { ok: false, message: 'Store administrators cannot submit customer trade-in requests.' }
  }

  const parsed = tradeInRequestSchema.safeParse(input)

  if (!parsed.success) {
    const invalidFields = [...new Set(
      parsed.error.issues.map(({ path }) => String(path[0] || 'details')),
    )]

    return {
      ok: false,
      message: `Please check your ${invalidFields.join(', ')} and try again.`,
    }
  }

  const request = parsed.data
  let estimatedOffer: number | null = null

  if (request.catalogueId) {
    const [device] = await db
      .select()
      .from(tradeInDeviceCatalogue)
      .where(and(
        eq(tradeInDeviceCatalogue.id, request.catalogueId),
        eq(tradeInDeviceCatalogue.isActive, true),
      ))
      .limit(1)

    if (
      !device ||
      device.category !== request.category ||
      device.brand !== request.brand ||
      device.model !== request.model
    ) {
      return {
        ok: false,
        message: 'The selected device details could not be verified. Please select the device again or enter it manually.',
      }
    }

    estimatedOffer = calculateTradeInEstimate(
      device.basePrice,
      request.deviceCondition,
    )
  }

  const pincodeLookup = await lookupBengaluruPincode(request.pincode)

  if (pincodeLookup === 'invalid') {
    return { ok: false, message: 'That PIN code could not be found. Check the six digits and try again.' }
  }

  if (pincodeLookup === 'outside') {
    return { ok: false, message: 'That PIN code is outside Bengaluru, Karnataka. Only Bengaluru trade-in requests are accepted.' }
  }

  if (pincodeLookup === 'unavailable') {
    return { ok: false, message: 'We could not verify that PIN code right now. Please try again in a moment.' }
  }

  if (request.requestType === 'exchange' && request.requestedProductId) {
    const [product] = await db
      .select({ id: products.id })
      .from(products)
      .where(and(
        eq(products.id, request.requestedProductId),
        eq(products.status, 'active'),
      ))
      .limit(1)

    if (!product) {
      return { ok: false, message: 'The selected exchange product is no longer available.' }
    }
  }

  const allowedPhotoUrls = request.photos.every((photo) => {
    try {
      const url = new URL(photo)

      return (
        url.protocol === 'https:' &&
        (url.origin === MEDIA_ORIGIN || url.hostname.endsWith('.blob.vercel-storage.com')) &&
        url.pathname.includes(`/trade-in-submissions/${session.user.id}/`)
      )
    } catch {
      return false
    }
  })

  if (!allowedPhotoUrls) {
    return { ok: false, message: 'Please upload your device photos again before submitting.' }
  }

  const requestId = randomUUID()

  try {
    await db.insert(tradeInRequests).values({
      id: requestId,
      userId: session.user.id,
      requestType: request.requestType,
      catalogueDeviceId: request.catalogueId,
      category: request.category,
      brand: request.brand,
      model: request.model,
      variant: request.variant,
      purchaseYear: request.purchaseYear,
      deviceCondition: request.deviceCondition,
      deviceIssues: request.deviceIssues,
      accessories: request.accessories,
      billAvailable: request.billAvailable,
      boxAvailable: request.boxAvailable,
      photos: request.photos,
      customerName: request.customerName,
      customerPhone: request.customerPhone.replace(/\D/g, ''),
      pincode: request.pincode,
      area: request.area,
      requestedProductId: request.requestType === 'exchange'
        ? request.requestedProductId
        : null,
      status: 'submitted',
      estimatedOffer,
      settlementStatus: 'not_required',
    })

    refreshTradeInPages()

    return { ok: true, requestId }
  } catch {
    return {
      ok: false,
      message: 'Your trade-in request could not be submitted. Please try again.',
    }
  }
}


/**
 * Customer: edit a request only while it is awaiting the first seller review.
 */
export async function updateMyTradeInRequest(
  input: unknown,
): Promise<AdminTradeInActionResult> {
  try {
    const configurationError = getDatabaseConfigurationError()
    if (configurationError) {
      return { ok: false, message: configurationError }
    }

    const session = await getCurrentSession()
    if (!session?.user || isAdminEmail(session.user.email)) {
      return { ok: false, message: 'Sign in with your customer account to edit this request.' }
    }

    const envelope = z.object({
      requestId: requestIdSchema,
    }).passthrough().safeParse(input)

    if (!envelope.success) {
      return { ok: false, message: 'Invalid trade-in request details.' }
    }

    const [existing] = await db
      .select()
      .from(tradeInRequests)
      .where(and(
        eq(tradeInRequests.id, envelope.data.requestId),
        eq(tradeInRequests.userId, session.user.id),
        eq(tradeInRequests.status, 'submitted'),
      ))
      .limit(1)

    if (!existing) {
      return {
        ok: false,
        message: 'This request can no longer be edited. It may already be under review.',
      }
    }

    const parsed = tradeInRequestSchema.safeParse({
      ...envelope.data,
      photos: existing.photos,
    })

    if (!parsed.success) {
      const fields = [...new Set(
        parsed.error.issues.map(({ path }) => String(path[0] || 'details')),
      )]
      return {
        ok: false,
        message: `Please check your ${fields.join(', ')} and try again.`,
      }
    }

    const request = parsed.data

    let retainedCatalogueDeviceId: string | null = null
    let estimatedOffer: number | null = null

    if (existing.catalogueDeviceId) {
      const [device] = await db
        .select()
        .from(tradeInDeviceCatalogue)
        .where(eq(tradeInDeviceCatalogue.id, existing.catalogueDeviceId))
        .limit(1)

      if (
        device &&
        device.category === request.category &&
        device.brand === request.brand &&
        device.model === request.model
      ) {
        retainedCatalogueDeviceId = device.id
        estimatedOffer = calculateTradeInEstimate(
          device.basePrice,
          request.deviceCondition,
        )
      }
    }

    const pincodeLookup = await lookupBengaluruPincode(request.pincode)

    if (pincodeLookup === 'invalid') {
      return { ok: false, message: 'That PIN code could not be found. Check the six digits and try again.' }
    }
    if (pincodeLookup === 'outside') {
      return { ok: false, message: 'Only Bengaluru, Karnataka PIN codes are accepted.' }
    }
    if (pincodeLookup === 'unavailable') {
      return { ok: false, message: 'We could not verify that PIN code right now. Please try again.' }
    }

    if (request.requestType === 'exchange' && request.requestedProductId) {
      const [product] = await db
        .select({ id: products.id })
        .from(products)
        .where(and(
          eq(products.id, request.requestedProductId),
          eq(products.status, 'active'),
        ))
        .limit(1)

      if (!product) {
        return { ok: false, message: 'The selected exchange product is no longer available.' }
      }
    }

    const allowedPhotoUrls = request.photos.every((photo) => {
      try {
        const url = new URL(photo)
        return (
          url.protocol === 'https:' &&
          (url.origin === MEDIA_ORIGIN || url.hostname.endsWith('.blob.vercel-storage.com')) &&
          url.pathname.includes(`/trade-in-submissions/${session.user.id}/`)
        )
      } catch {
        return false
      }
    })

    if (!allowedPhotoUrls) {
      return { ok: false, message: 'The existing device photos could not be verified. Please contact REGEARBAY.' }
    }

    const [updated] = await db
      .update(tradeInRequests)
      .set({
        requestType: request.requestType,
        catalogueDeviceId: retainedCatalogueDeviceId,
        category: request.category,
        brand: request.brand,
        model: request.model,
        variant: request.variant,
        purchaseYear: request.purchaseYear,
        deviceCondition: request.deviceCondition,
        estimatedOffer,
        deviceIssues: request.deviceIssues,
        accessories: request.accessories,
        billAvailable: request.billAvailable,
        boxAvailable: request.boxAvailable,
        customerName: request.customerName,
        customerPhone: request.customerPhone.replace(/\D/g, ''),
        pincode: request.pincode,
        area: request.area,
        requestedProductId: request.requestType === 'exchange'
          ? request.requestedProductId
          : null,
        updatedAt: new Date(),
      })
      .where(and(
        eq(tradeInRequests.id, envelope.data.requestId),
        eq(tradeInRequests.userId, session.user.id),
        eq(tradeInRequests.status, 'submitted'),
      ))
      .returning({ id: tradeInRequests.id })

    if (!updated) {
      return {
        ok: false,
        message: 'This request has entered seller review and can no longer be edited.',
      }
    }

    refreshTradeInPages()
    return { ok: true }
  } catch (error) {
    console.error('[trade-in] Customer edit failed.', error)
    return { ok: false, message: 'Could not update this trade-in request. Please try again.' }
  }
}

/**
 * Customer: delete a request only before seller review begins.
 */
export async function deleteMyTradeInRequest(
  input: unknown,
): Promise<AdminTradeInActionResult> {
  try {
    const configurationError = getDatabaseConfigurationError()
    if (configurationError) {
      return { ok: false, message: configurationError }
    }

    const session = await getCurrentSession()
    if (!session?.user || isAdminEmail(session.user.email)) {
      return { ok: false, message: 'Sign in with your customer account to delete this request.' }
    }

    const parsed = z.object({ requestId: requestIdSchema }).safeParse(input)
    if (!parsed.success) {
      return { ok: false, message: 'Invalid trade-in request.' }
    }

    const [deleted] = await db
      .delete(tradeInRequests)
      .where(and(
        eq(tradeInRequests.id, parsed.data.requestId),
        eq(tradeInRequests.userId, session.user.id),
        eq(tradeInRequests.status, 'submitted'),
      ))
      .returning({ id: tradeInRequests.id })

    if (!deleted) {
      return {
        ok: false,
        message: 'This request can no longer be deleted. It may already be under review.',
      }
    }

    refreshTradeInPages()
    return { ok: true }
  } catch (error) {
    console.error('[trade-in] Customer delete failed.', error)
    return { ok: false, message: 'Could not delete this trade-in request. Please try again.' }
  }
}

/**
 * Customer: fetch only the signed-in customer's trade-in requests.
 */
export async function getMyTradeInRequests() {
  const configurationError = getDatabaseConfigurationError()

  if (configurationError) {
    throw new Error(configurationError)
  }

  const session = await getCurrentSession()

  if (!session?.user) {
    throw new Error('Please sign in to view your trade-in requests.')
  }

  if (isAdminEmail(session.user.email)) {
    throw new Error('Administrators cannot access customer trade-in history.')
  }

  return db
    .select({
      request: tradeInRequests,
      requestedProductTitle: products.title,
    })
    .from(tradeInRequests)
    .leftJoin(
      products,
      eq(tradeInRequests.requestedProductId, products.id),
    )
    .where(eq(tradeInRequests.userId, session.user.id))
    .orderBy(desc(tradeInRequests.createdAt))
}

/**
 * Admin: fetch all trade-in requests.
 */
export async function getAdminTradeInRequests() {
  await requireAdmin()

  return db
    .select({
      request: tradeInRequests,
      customerEmail: user.email,
      accountName: user.name,
      requestedProductTitle: products.title,
    })
    .from(tradeInRequests)
    .innerJoin(user, eq(tradeInRequests.userId, user.id))
    .leftJoin(products, eq(tradeInRequests.requestedProductId, products.id))
    .orderBy(desc(tradeInRequests.createdAt))
}

/**
 * Admin: review a request, set valuation and optionally schedule inspection.
 */
export async function reviewTradeInRequest(
  input: unknown,
): Promise<AdminTradeInActionResult> {
  try {
    const admin = await requireAdmin()
    const parsed = reviewSchema.safeParse(input)

    if (!parsed.success) {
      return { ok: false, message: 'Please check the valuation and review details.' }
    }

    const data = parsed.data

    const [request] = await db
      .select()
      .from(tradeInRequests)
      .where(eq(tradeInRequests.id, data.requestId))
      .limit(1)

    if (!request) {
      return { ok: false, message: 'Trade-in request not found.' }
    }

    const editableStatuses = [
      'submitted',
      'reviewing',
      'inspection_scheduled',
      'offer_made',
    ]

    if (!editableStatuses.includes(request.status)) {
      return { ok: false, message: 'This request can no longer be edited at this stage.' }
    }

    if (data.finalOffer !== null && data.finalOffer <= 0) {
      return { ok: false, message: 'The final offer must be greater than zero.' }
    }

    const nextStatus = data.finalOffer !== null
      ? 'offer_made'
      : data.inspectionAt
        ? 'inspection_scheduled'
        : 'reviewing'

    await db
      .update(tradeInRequests)
      .set({
        estimatedOffer: data.estimatedOffer,
        finalOffer: data.finalOffer,
        adminNote: data.adminNote,
        inspectionAt: data.inspectionAt ? new Date(data.inspectionAt) : null,
        reviewedById: admin.user.id,
        status: nextStatus,
        updatedAt: new Date(),
      })
      .where(eq(tradeInRequests.id, data.requestId))

    await notifyTradeInCustomer(
      request.userId,
      request.id,
      data.finalOffer !== null ? 'Trade-in offer ready' : 'Trade-in request updated',
      data.finalOffer !== null
        ? `Your ${request.brand} ${request.model} has a final offer of ₹${data.finalOffer.toLocaleString('en-IN')}. Please review and respond.`
        : data.inspectionAt
          ? 'Your trade-in inspection has been scheduled. Please check your request for details.'
          : 'Your trade-in request is being reviewed by our team.',
    )

    refreshTradeInPages()

    return { ok: true }
  } catch (error) {
    console.error('[trade-in] Admin review failed.', error)
    return { ok: false, message: 'Could not update this trade-in request.' }
  }
}

/**
 * Customer: accept or decline the final offer.
 */
export async function respondToTradeInOffer(
  input: unknown,
): Promise<AdminTradeInActionResult> {
  try {
    const session = await getCurrentSession()

    if (!session?.user) {
      return { ok: false, message: 'Sign in to respond to your trade-in offer.' }
    }

    if (isAdminEmail(session.user.email)) {
      return { ok: false, message: 'Administrators cannot respond as customers.' }
    }

    const parsed = customerResponseSchema.safeParse(input)

    if (!parsed.success) {
      return { ok: false, message: 'Invalid offer response.' }
    }

    const { requestId, response } = parsed.data

    const [request] = await db
      .select()
      .from(tradeInRequests)
      .where(and(
        eq(tradeInRequests.id, requestId),
        eq(tradeInRequests.userId, session.user.id),
      ))
      .limit(1)

    if (!request) {
      return { ok: false, message: 'Trade-in request not found.' }
    }

    if (request.status !== 'offer_made' || request.finalOffer === null) {
      return { ok: false, message: 'There is no pending offer to respond to.' }
    }

    const accepted = response === 'accept'

    await db
      .update(tradeInRequests)
      .set({
        status: accepted ? 'offer_accepted' : 'offer_declined',
        offerAcceptedAt: accepted ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(tradeInRequests.id, requestId))

    refreshTradeInPages()

    return { ok: true }
  } catch (error) {
    console.error('[trade-in] Customer offer response failed.', error)
    return { ok: false, message: 'Could not save your offer response.' }
  }
}

/**
 * Admin: record physical receipt, verification or rejection.
 */
export async function updateTradeInProgress(
  input: unknown,
): Promise<AdminTradeInActionResult> {
  try {
    await requireAdmin()

    const parsed = progressSchema.safeParse(input)

    if (!parsed.success) {
      return { ok: false, message: 'Invalid trade-in status update.' }
    }

    const { requestId, status } = parsed.data

    const [request] = await db
      .select()
      .from(tradeInRequests)
      .where(eq(tradeInRequests.id, requestId))
      .limit(1)

    if (!request) {
      return { ok: false, message: 'Trade-in request not found.' }
    }

    if (status === 'device_received' && request.status !== 'offer_accepted') {
      return { ok: false, message: 'The customer must accept the offer before device receipt can be recorded.' }
    }

    if (status === 'verified' && request.status !== 'device_received') {
      return { ok: false, message: 'Record device receipt before verification.' }
    }

    if (
      status === 'rejected' &&
      !['submitted', 'reviewing', 'inspection_scheduled', 'offer_made', 'offer_declined'].includes(request.status)
    ) {
      return { ok: false, message: 'This request cannot be rejected at its current stage.' }
    }

    await db
      .update(tradeInRequests)
      .set({
        status,
        deviceReceivedAt: status === 'device_received' ? new Date() : request.deviceReceivedAt,
        verifiedAt: status === 'verified' ? new Date() : request.verifiedAt,
        updatedAt: new Date(),
      })
      .where(eq(tradeInRequests.id, requestId))

    const messages = {
      device_received: {
        title: 'Device received',
        message: 'We have received your device. Our team will now verify its condition.',
      },
      verified: {
        title: 'Device verification complete',
        message: 'Your device has been verified. The settlement process can now proceed.',
      },
      rejected: {
        title: 'Trade-in request closed',
        message: 'Your trade-in request could not be accepted. Please contact our team if you need more information.',
      },
    }

    await notifyTradeInCustomer(
      request.userId,
      request.id,
      messages[status].title,
      messages[status].message,
    )

    refreshTradeInPages()

    return { ok: true }
  } catch (error) {
    console.error('[trade-in] Progress update failed.', error)
    return { ok: false, message: 'Could not update the trade-in status.' }
  }
}

/**
 * Admin: record payout or exchange settlement after device verification.
 * This records a settlement; it does not transfer money or modify an order.
 */
export async function recordTradeInSettlement(
  input: unknown,
): Promise<AdminTradeInActionResult> {
  try {
    await requireAdmin()

    const parsed = settlementSchema.safeParse(input)

    if (!parsed.success) {
      return { ok: false, message: 'Enter a valid settlement method and reference.' }
    }

    const { requestId, method, reference } = parsed.data

    const [request] = await db
      .select()
      .from(tradeInRequests)
      .where(eq(tradeInRequests.id, requestId))
      .limit(1)

    if (!request) {
      return { ok: false, message: 'Trade-in request not found.' }
    }

    if (request.status !== 'verified' || !request.verifiedAt) {
      return { ok: false, message: 'The device must be received and verified before settlement.' }
    }

    if (!request.finalOffer || request.finalOffer <= 0) {
      return { ok: false, message: 'A valid final offer is required before settlement.' }
    }

    if (request.settlementStatus === 'paid' || request.settlementStatus === 'applied') {
      return { ok: false, message: 'Settlement has already been recorded.' }
    }

    if (request.requestType === 'sell' && method === 'store_credit') {
      return { ok: false, message: 'A sell request must use a payout method, not store credit.' }
    }

    if (request.requestType === 'exchange' && method !== 'store_credit') {
      return { ok: false, message: 'An exchange request must use the approved store-credit settlement method.' }
    }

    const settlementStatus = request.requestType === 'sell' ? 'paid' : 'applied'

    await db
      .update(tradeInRequests)
      .set({
        settlementStatus,
        settlementMethod: method,
        settlementReference: reference,
        status: 'completed',
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(tradeInRequests.id, requestId))

    await notifyTradeInCustomer(
      request.userId,
      request.id,
      request.requestType === 'sell' ? 'Trade-in payout recorded' : 'Exchange value applied',
      request.requestType === 'sell'
        ? `Your trade-in payout of ₹${request.finalOffer.toLocaleString('en-IN')} has been recorded. Reference: ${reference}.`
        : `Your exchange value of ₹${request.finalOffer.toLocaleString('en-IN')} has been recorded. Reference: ${reference}.`,
    )

    refreshTradeInPages()

    return { ok: true }
  } catch (error) {
    console.error('[trade-in] Settlement recording failed.', error)
    return { ok: false, message: 'Could not record the trade-in settlement.' }
  }
}
