
'use server'

import { and, eq, sql } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getCurrentSession, isAdminEmail, requireAdmin } from '@/lib/access'
import { db } from '@/lib/db'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { notifications, products, user } from '@/lib/db/schema'
import { deleteMediaFiles } from '@/lib/media-storage'
import { lookupBengaluruPincode } from '@/lib/pincode'
import { listingSchema, sellerListingSchema, sellerWhatsappSchema } from '@/lib/validation'
import { sendAdminWhatsAppNotification } from '@/lib/whatsapp'

export type ListingActionResult = { ok: true } | { ok: false; message: string }

async function notifyCustomersAboutNewListing(listingId: string, title: string, imageUrl: string | null) {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  if (!adminEmail) return

  try {
    const customers = await db
      .select({ id: user.id })
      .from(user)
      .where(sql`lower(${user.email}) <> ${adminEmail}`)
    if (!customers.length) return

    const updates = customers.map(({ id: userId }) => ({
      id: randomUUID(),
      userId,
      listingId,
      kind: 'new_listing',
      title: 'New gear is live',
      message: `“${title}” is now available in the marketplace.`,
      imageUrl,
    }))

    await db.transaction(async (tx) => {
      for (let offset = 0; offset < updates.length; offset += 500) {
        await tx.insert(notifications).values(updates.slice(offset, offset + 500))
      }
    })
  } catch (error) {
    console.error(
      '[listings] Customers could not be notified about a new listing.',
      error instanceof Error ? { message: error.message } : { type: 'unknown' },
    )
  }
}

function getDatabaseConfigurationFailure(): ListingActionResult | null {
  const message = getDatabaseConfigurationError()
  return message ? { ok: false, message } : null
}

async function getPincodeError(pincode: string): Promise<string | null> {
  const lookup = await lookupBengaluruPincode(pincode)
  if (lookup === 'valid') return null
  if (lookup === 'invalid') return 'That PIN code could not be found. Check the six digits and try again.'
  if (lookup === 'outside') return 'That PIN code is outside Bengaluru, Karnataka. Only Bengaluru listings are accepted.'
  return 'We could not verify that PIN code right now. Please try again in a moment.'
}

export async function verifyBengaluruPincode(input: unknown): Promise<ListingActionResult> {
  const configurationFailure = getDatabaseConfigurationFailure()
  if (configurationFailure) return configurationFailure

  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in before verifying your PIN code.' }
  if (isAdminEmail(session.user.email)) return { ok: false, message: 'Store administrators do not need to submit seller listings.' }

  const parsed = z.string().regex(/^\d{6}$/).safeParse(input)
  if (!parsed.success) return { ok: false, message: 'Enter a valid six-digit PIN code.' }

  const message = await getPincodeError(parsed.data)
  return message ? { ok: false, message } : { ok: true }
}

export async function submitSellerListing(input: unknown): Promise<ListingActionResult> {
  const configurationFailure = getDatabaseConfigurationFailure()
  if (configurationFailure) return configurationFailure

  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in before submitting a listing.' }
  if (isAdminEmail(session.user.email)) return { ok: false, message: 'Store administrators cannot submit seller listings.' }

  const parsed = sellerListingSchema.safeParse(input)
  if (!parsed.success) {
    const fieldLabels: Record<string, string> = {
      title: 'listing title',
      brand: 'brand',
      category: 'category',
      price: 'asking price',
      compareAtPrice: 'original price (must be higher than the asking price)',
      specifications: 'key specifications (up to 16 items)',
      deviceTestResults: 'device testing checklist',
      condition: 'condition',
      description: 'description (at least 12 characters)',
      pincode: 'Bengaluru PIN code',
      sellerWhatsappNumber: 'WhatsApp number with country code',
      sellerContactPublic: 'seller WhatsApp visibility choice',
      images: 'product photos (choose at least one, up to 6)',
      images360: '360-degree photos (up to 36 frames)',
    }
    const invalidFields = [...new Set(parsed.error.issues.map(({ path }) => fieldLabels[String(path[0])] ?? 'listing details'))]
    return { ok: false, message: `Please check your ${invalidFields.join(', ')} and try again.` }
  }

  const listing = parsed.data
  const pincodeError = await getPincodeError(listing.pincode)
  if (pincodeError) return { ok: false, message: pincodeError }

  const slugBase = listing.title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'gear'

  const listingId = randomUUID()
  const sellerWhatsappNumber = listing.sellerWhatsappNumber.replace(/\D/g, '')

  let adminUserId: string | null = null

  try {
    await db.transaction(async (tx) => {
      await tx.insert(products).values({
        id: listingId,
        slug: `${slugBase}-${randomUUID().slice(0, 6)}`,
        title: listing.title,
        brand: listing.brand,
        category: listing.category,
        price: listing.price,
        compareAtPrice: listing.compareAtPrice,
        specifications: listing.specifications,
        deviceTestResults: listing.deviceTestResults,
        condition: listing.condition,
        ownershipType: listing.ownershipType,
        billAvailable: listing.billAvailable,
        boxAvailable: listing.boxAvailable,
        description: listing.description,
        location: 'Bengaluru, Karnataka',
        sellerPincode: listing.pincode,
        whatsappNumber: listing.sellerContactPublic ? sellerWhatsappNumber : null,
        sellerWhatsappNumber,
        images: listing.images,
        images360: listing.images360,
        isFeatured: false,
        status: 'pending',
        userId: session.user.id,
      })

      const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
      if (adminEmail) {
        const [adminUser] = await tx.select({ id: user.id }).from(user).where(eq(user.email, adminEmail)).limit(1)

        if (adminUser) {
          adminUserId = adminUser.id
          await tx.insert(notifications).values({
            id: randomUUID(),
            userId: adminUser.id,
            listingId,
            kind: 'listing_submitted',
            title: 'New seller submission',
            message: `${session.user.name || 'A marketplace seller'} submitted “${listing.title}” for review.`,
          })
        }
      }
    })

    if (adminUserId) await sendAdminWhatsAppNotification(adminUserId, listing.title)

    revalidatePath('/admin')
    revalidatePath('/my-listings')
    return { ok: true }
  } catch {
    return { ok: false, message: 'Your listing could not be submitted. Please try again.' }
  }
}

export async function saveListing(input: unknown): Promise<ListingActionResult> {
  const configurationFailure = getDatabaseConfigurationFailure()
  if (configurationFailure) return configurationFailure

  let session
  try {
    session = await requireAdmin()
  } catch {
    return { ok: false, message: 'Sign in with the store administrator account to manage listings.' }
  }

  const parsed = listingSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, message: 'Check the listing details, include a photo, and add a valid WhatsApp number before publishing.' }
  }

  const listing = parsed.data

  if (listing.status === 'active' && listing.stockCount === 0) {
    return { ok: false, message: 'Add at least one item to stock before publishing this listing.' }
  }

  const whatsappNumber = listing.whatsappNumber.replace(/\D/g, '') || null
  const now = new Date()
  let newlyPublishedListing: { id: string; title: string; imageUrl: string | null } | null = null

  try {
    if (listing.id) {
      const [existing] = await db
        .select({
          id: products.id,
          slug: products.slug,
          images: products.images,
          images360: products.images360,
          status: products.status,
          userId: products.userId,
        })
        .from(products)
        .where(eq(products.id, listing.id))
        .limit(1)

      if (!existing) return { ok: false, message: 'That listing could not be found.' }

      const removedImages = existing.images.filter((image) => !listing.images.includes(image))
      const removedImages360 = existing.images360.filter((image) => !listing.images360.includes(image))
      const removedBlobUrls = [...new Set([...removedImages, ...removedImages360])]

      await db.transaction(async (tx) => {
        const [updated] = await tx
          .update(products)
          .set({
            title: listing.title,
            brand: listing.brand,
            category: listing.category,
            price: listing.price,
            stockCount: listing.stockCount,
            compareAtPrice: listing.compareAtPrice,
            specifications: listing.specifications,
            deviceTestResults: listing.deviceTestResults,
            condition: listing.condition,
            ownershipType: listing.ownershipType,
            billAvailable: listing.billAvailable,
            boxAvailable: listing.boxAvailable,
            description: listing.description,
            whatsappNumber,
            images: listing.images,
            images360: listing.images360,
            isFeatured: listing.isFeatured,
            status: listing.status,
            shippingEnabled: listing.shippingEnabled,
            shippingFee: listing.shippingFee,
            handlingDays: listing.handlingDays,
            updatedAt: now,
          })
          .where(eq(products.id, listing.id!))
          .returning({ id: products.id })

        if (!updated) throw new Error('LISTING_NOT_FOUND')

        const isSellerDecision = existing.status === 'pending'
          && (listing.status === 'active' || listing.status === 'rejected')

        if (isSellerDecision && existing.userId !== session.user.id) {
          const approved = listing.status === 'active'

          await tx.insert(notifications).values({
            id: randomUUID(),
            userId: existing.userId,
            listingId: existing.id,
            kind: approved ? 'listing_approved' : 'listing_rejected',
            title: approved ? 'Your listing is live' : 'Your listing was not approved',
            message: approved
              ? `“${listing.title}” is now live in the Bengaluru marketplace.`
              : `The admin declined “${listing.title}”. You can contact the store if you need more information.`,
          })
        }
      })

      if (existing.status !== 'active' && listing.status === 'active') {
        newlyPublishedListing = {
          id: existing.id,
          title: listing.title,
          imageUrl: listing.images[0] ?? null,
        }
      }

      if (newlyPublishedListing) {
        await notifyCustomersAboutNewListing(
          newlyPublishedListing.id,
          newlyPublishedListing.title,
          newlyPublishedListing.imageUrl,
        )
      }

      if (removedBlobUrls.length) await deleteMediaFiles(removedBlobUrls)
    } else {
      const slugBase = listing.title
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')

      const newListingId = randomUUID()
      await db.insert(products).values({
        id: newListingId,
        slug: `${slugBase}-${randomUUID().slice(0, 6)}`,
        title: listing.title,
        brand: listing.brand,
        category: listing.category,
        price: listing.price,
        stockCount: listing.stockCount,
        compareAtPrice: listing.compareAtPrice,
        specifications: listing.specifications,
        deviceTestResults: listing.deviceTestResults,
        condition: listing.condition,
        ownershipType: listing.ownershipType,
        billAvailable: listing.billAvailable,
        boxAvailable: listing.boxAvailable,
        description: listing.description,
        whatsappNumber,
        images: listing.images,
        images360: listing.images360,
        isFeatured: listing.isFeatured,
        status: listing.status,
        shippingEnabled: listing.shippingEnabled,
        shippingFee: listing.shippingFee,
        handlingDays: listing.handlingDays,
        userId: session.user.id,
      })

      if (listing.status === 'active') {
        newlyPublishedListing = {
          id: newListingId,
          title: listing.title,
          imageUrl: listing.images[0] ?? null,
        }
        await notifyCustomersAboutNewListing(
          newlyPublishedListing.id,
          newlyPublishedListing.title,
          newlyPublishedListing.imageUrl,
        )
      }
    }

    revalidatePath('/')
    revalidatePath('/admin')
    revalidatePath('/my-listings')
    revalidatePath('/products/[slug]', 'page')

    return { ok: true }
  } catch {
    return { ok: false, message: 'The listing could not be saved. Please try again.' }
  }
}

export async function setSellerVerification(sellerId: string, verified: boolean): Promise<ListingActionResult> {
  const configurationFailure = getDatabaseConfigurationFailure()
  if (configurationFailure) return configurationFailure

  try {
    await requireAdmin()
  } catch {
    return { ok: false, message: 'Administrator access is required to verify sellers.' }
  }

  const parsed = z.object({
    sellerId: z.string().trim().min(1).max(200),
    verified: z.boolean(),
  }).safeParse({ sellerId, verified })

  if (!parsed.success) return { ok: false, message: 'That seller verification update is invalid.' }

  try {
    const [updatedSeller] = await db.update(user)
      .set({ isSellerVerified: parsed.data.verified })
      .where(eq(user.id, parsed.data.sellerId))
      .returning({ id: user.id })

    if (!updatedSeller) return { ok: false, message: 'That seller could not be found.' }

    revalidatePath('/admin')
    revalidatePath('/products/[slug]', 'page')
    return { ok: true }
  } catch (error) {
    console.error(
      '[listings] Seller verification could not be updated.',
      error instanceof Error ? { message: error.message } : { type: 'unknown' },
    )
    return { ok: false, message: 'Seller verification could not be updated. Please try again.' }
  }
}

export async function updateSellerContact(id: string, input: unknown): Promise<ListingActionResult> {
  const configurationFailure = getDatabaseConfigurationFailure()
  if (configurationFailure) return configurationFailure

  const session = await getCurrentSession()
  if (!session?.user || isAdminEmail(session.user.email)) {
    return { ok: false, message: 'Sign in as the seller who submitted this listing.' }
  }

  const parsedId = z.string().uuid().safeParse(id)
  const parsedNumber = sellerWhatsappSchema.safeParse(input)

  if (!parsedId.success || !parsedNumber.success) {
    return { ok: false, message: 'Enter a valid WhatsApp number with its country code.' }
  }

  const sellerWhatsappNumber = parsedNumber.data.replace(/\D/g, '')

  try {
    let addedForFirstTime = false

    await db.transaction(async (tx) => {
      const [listing] = await tx
        .select({
          id: products.id,
          title: products.title,
          sellerWhatsappNumber: products.sellerWhatsappNumber,
          whatsappNumber: products.whatsappNumber,
        })
        .from(products)
        .where(and(eq(products.id, parsedId.data), eq(products.userId, session.user.id)))
        .limit(1)

      if (!listing) throw new Error('LISTING_NOT_FOUND')

      addedForFirstTime = !listing.sellerWhatsappNumber

      const publicContactFollowsSeller = Boolean(listing.sellerWhatsappNumber)
        && listing.whatsappNumber === listing.sellerWhatsappNumber

      await tx
        .update(products)
        .set({
          sellerWhatsappNumber,
          ...(publicContactFollowsSeller ? { whatsappNumber: sellerWhatsappNumber } : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(products.id, parsedId.data), eq(products.userId, session.user.id)))

      const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()

      if (addedForFirstTime && adminEmail) {
        const [adminUser] = await tx.select({ id: user.id }).from(user).where(eq(user.email, adminEmail)).limit(1)

        if (adminUser) {
          await tx.insert(notifications).values({
            id: randomUUID(),
            userId: adminUser.id,
            listingId: listing.id,
            kind: 'seller_contact_added',
            title: 'Seller added their WhatsApp number',
            message: `The seller for “${listing.title}” added a WhatsApp contact number.`,
          })
        }
      }
    })

    revalidatePath('/my-listings')
    revalidatePath('/admin')
    revalidatePath('/products/[slug]', 'page')

    return { ok: true }
  } catch {
    return { ok: false, message: 'Your contact number could not be saved. Please try again.' }
  }
}

export async function deleteListing(id: string): Promise<ListingActionResult> {
  const configurationFailure = getDatabaseConfigurationFailure()
  if (configurationFailure) return configurationFailure

  try {
    await requireAdmin()
  } catch {
    return { ok: false, message: 'Sign in with the store administrator account to manage listings.' }
  }

  try {
    const [listing] = await db
      .select({
        id: products.id,
        images: products.images,
        images360: products.images360,
      })
      .from(products)
      .where(eq(products.id, id))
      .limit(1)

    if (!listing) return { ok: false, message: 'That listing could not be found.' }

    await db.delete(products).where(eq(products.id, id))

    const mediaUrls = [...new Set([...listing.images, ...listing.images360])]
    if (mediaUrls.length) await deleteMediaFiles(mediaUrls)

    revalidatePath('/')
    revalidatePath('/admin')
    revalidatePath('/my-listings')

    return { ok: true }
  } catch {
    return { ok: false, message: 'The listing could not be deleted. Please try again.' }
  }
}

export async function reviewSellerListing(id: string, decision: 'approve' | 'reject'): Promise<ListingActionResult> {
  const configurationFailure = getDatabaseConfigurationFailure()
  if (configurationFailure) return configurationFailure

  try {
    await requireAdmin()
  } catch {
    return { ok: false, message: 'Administrator access is required to review listings.' }
  }

  const parsedId = z.string().uuid().safeParse(id)

  if (!parsedId.success || (decision !== 'approve' && decision !== 'reject')) {
    return { ok: false, message: 'That listing could not be reviewed.' }
  }

  try {
    const [listing] = await db
      .select({
        id: products.id,
        slug: products.slug,
        whatsappNumber: products.whatsappNumber,
        userId: products.userId,
      })
      .from(products)
      .where(and(eq(products.id, parsedId.data), eq(products.status, 'pending')))
      .limit(1)

    if (!listing) return { ok: false, message: 'That submission is no longer waiting for review.' }

    if (decision === 'approve' && !listing.whatsappNumber) {
      return { ok: false, message: 'Add a listing WhatsApp number before publishing.' }
    }

    let didUpdate = false

    await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(products)
        .set({
          status: decision === 'approve' ? 'active' : 'rejected',
          updatedAt: new Date(),
        })
        .where(and(eq(products.id, parsedId.data), eq(products.status, 'pending')))
        .returning({
          id: products.id,
          userId: products.userId,
          title: products.title,
        })

      if (!updated) return

      didUpdate = true

      await tx.insert(notifications).values({
        id: randomUUID(),
        userId: updated.userId,
        listingId: updated.id,
        kind: decision === 'approve' ? 'listing_approved' : 'listing_rejected',
        title: decision === 'approve' ? 'Your listing is live' : 'Your listing was not approved',
        message: decision === 'approve'
          ? `“${updated.title}” is now live in the Bengaluru marketplace.`
          : `The admin declined “${updated.title}”. You can contact the store if you need more information.`,
      })
    })

    if (!didUpdate) {
      return { ok: false, message: 'That submission is no longer waiting for review.' }
    }

    revalidatePath('/')
    revalidatePath('/admin')
    revalidatePath('/my-listings')
    revalidatePath('/products/[slug]', 'page')

    return { ok: true }
  } catch {
    return { ok: false, message: 'The listing could not be updated. Please try again.' }
  }
}
