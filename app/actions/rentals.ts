'use server'

import { and, eq, gt, inArray, lt, sql } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getCurrentSession, isAdminEmail, requireAdmin } from '@/lib/access'
import { db } from '@/lib/db'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { cameraRentalBookings, cameraRentals, notifications, user } from '@/lib/db/schema'
import { bookingSchema, cameraRentalSchema, parseBengaluruDateTime } from '@/lib/rental-validation'

export type RentalActionResult = { ok: true; bookingId?: string } | { ok: false; message: string }

function getConfigurationFailure(): RentalActionResult | null {
  const message = getDatabaseConfigurationError()
  return message ? { ok: false, message } : null
}

export async function saveCameraRental(input: unknown): Promise<RentalActionResult> {
  const configurationFailure = getConfigurationFailure()
  if (configurationFailure) return configurationFailure

  try {
    await requireAdmin()
  } catch {
    return { ok: false, message: 'Sign in with the store administrator account to manage camera rentals.' }
  }

  const parsed = cameraRentalSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: 'Check the camera details, photos, daily price, pickup location and availability dates.' }
  const rental = parsed.data
  const now = new Date()
  const rentalId = rental.id || randomUUID()

  try {
    const saved = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(0, hashtext(${rentalId}))`)
      const fields = {
        title: rental.title,
        description: rental.description,
        specifications: rental.specifications,
        dailyRate: rental.dailyRate,
        images: rental.images,
        pickupLocation: rental.pickupLocation,
        availabilityStart: rental.availabilityStart,
        availabilityEnd: rental.availabilityEnd,
        isActive: rental.isActive,
        updatedAt: now,
      }
      if (rental.id) {
        const [updated] = await tx.update(cameraRentals).set(fields)
          .where(eq(cameraRentals.id, rental.id)).returning({ id: cameraRentals.id })
        return Boolean(updated)
      }
      await tx.insert(cameraRentals).values({ ...fields, id: rentalId, createdAt: now })
      return true
    })
    if (!saved) {
      return { ok: false, message: 'That camera rental could not be found.' }
    }

    revalidatePath('/rentals')
    revalidatePath('/admin/rentals')
    return { ok: true }
  } catch {
    return { ok: false, message: 'The camera rental could not be saved. Please try again.' }
  }
}

export async function updateCameraRentalBookingStatus(input: unknown): Promise<RentalActionResult> {
  const configurationFailure = getConfigurationFailure()
  if (configurationFailure) return configurationFailure

  try {
    await requireAdmin()
  } catch {
    return { ok: false, message: 'Sign in with the store administrator account to manage bookings.' }
  }

  const parsed = z.object({
    id: z.string().uuid(),
    status: z.enum(['approved', 'declined', 'completed']),
  }).safeParse(input)
  if (!parsed.success) {
    return { ok: false, message: 'Choose a valid booking status.' }
  }

  try {
    const currentStatuses = parsed.data.status === 'completed' ? ['approved'] : ['pending']
    const updated = await db.transaction(async (tx) => {
      const [booking] = await tx.update(cameraRentalBookings)
        .set({ status: parsed.data.status, updatedAt: new Date() })
        .where(and(eq(cameraRentalBookings.id, parsed.data.id), inArray(cameraRentalBookings.status, currentStatuses)))
        .returning({
          id: cameraRentalBookings.id,
          userId: cameraRentalBookings.userId,
          rentalId: cameraRentalBookings.rentalId,
        })
      if (!booking) return null

      const [rental] = await tx.select({ title: cameraRentals.title })
        .from(cameraRentals)
        .where(eq(cameraRentals.id, booking.rentalId))
        .limit(1)
      const statusCopy = {
        approved: {
          title: 'Camera rental approved',
          message: `Your booking for ${rental?.title ?? 'the camera rental'} has been approved.`,
        },
        declined: {
          title: 'Camera rental request declined',
          message: `Your booking for ${rental?.title ?? 'the camera rental'} could not be approved. Please contact the store if you need help.`,
        },
        completed: {
          title: 'Camera rental completed',
          message: `Your booking for ${rental?.title ?? 'the camera rental'} has been marked complete.`,
        },
      }[parsed.data.status]
      await tx.insert(notifications).values({
        id: randomUUID(),
        userId: booking.userId,
        listingId: booking.id,
        kind: 'camera_rental_update',
        title: statusCopy.title,
        message: statusCopy.message,
      })
      return booking
    })
    if (!updated) return { ok: false, message: 'This booking has already been resolved or could not be found.' }
    revalidatePath('/admin/rentals')
    revalidatePath('/my-rentals')
    return { ok: true }
  } catch {
    return { ok: false, message: 'The booking status could not be updated. Please try again.' }
  }
}

export async function requestCameraRentalBooking(input: unknown): Promise<RentalActionResult> {
  const configurationFailure = getConfigurationFailure()
  if (configurationFailure) return configurationFailure

  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in before requesting a camera rental.' }
  if (isAdminEmail(session.user.email)) return { ok: false, message: 'Store administrators cannot book their own camera rentals.' }

  const parsed = bookingSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: 'Check your contact details, pickup and return times, and ID confirmation.' }
  const booking = parsed.data
  const pickupAt = parseBengaluruDateTime(booking.pickupAt)
  const returnAt = parseBengaluruDateTime(booking.returnAt)
  if (!pickupAt || !returnAt || pickupAt <= new Date() || returnAt <= pickupAt) {
    return { ok: false, message: 'Choose a future pickup time and a return time after pickup.' }
  }

  try {
    const bookingId = randomUUID()
    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(0, hashtext(${booking.rentalId}))`)
      const [rental] = await tx.select({
        id: cameraRentals.id,
        availabilityStart: cameraRentals.availabilityStart,
        availabilityEnd: cameraRentals.availabilityEnd,
        isActive: cameraRentals.isActive,
      }).from(cameraRentals).where(eq(cameraRentals.id, booking.rentalId)).limit(1)

      if (!rental || !rental.isActive) return 'unavailable' as const
      const pickupDate = pickupAt.toISOString().slice(0, 10)
      const returnDate = returnAt.toISOString().slice(0, 10)
      if (pickupDate < rental.availabilityStart || (rental.availabilityEnd && returnDate > rental.availabilityEnd)) {
        return 'outside_availability' as const
      }

      const [conflict] = await tx.select({ id: cameraRentalBookings.id })
        .from(cameraRentalBookings)
        .where(and(
          eq(cameraRentalBookings.rentalId, booking.rentalId),
          inArray(cameraRentalBookings.status, ['pending', 'approved']),
          lt(cameraRentalBookings.pickupAt, returnAt),
          gt(cameraRentalBookings.returnAt, pickupAt),
        ))
        .limit(1)
      if (conflict) return 'conflict' as const

      await tx.insert(cameraRentalBookings).values({
        id: bookingId,
        rentalId: booking.rentalId,
        userId: session.user.id,
        customerName: booking.customerName,
        phone: booking.phone,
        address: booking.address,
        idType: booking.idType,
        idWillBeShownAtPickup: booking.idWillBeShownAtPickup,
        pickupAt,
        returnAt,
        status: 'pending',
      })
      const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
      if (adminEmail) {
        const [adminUser] = await tx.select({ id: user.id }).from(user).where(eq(user.email, adminEmail)).limit(1)
        if (adminUser) {
          await tx.insert(notifications).values({
            id: randomUUID(),
            userId: adminUser.id,
            listingId: bookingId,
            kind: 'camera_rental_booking',
            title: 'New camera rental request',
            message: `${booking.customerName} requested ${booking.pickupAt.replace('T', ' ')} pickup for a camera rental.`,
          })
        }
      }
      return 'created' as const
    })

    if (result === 'unavailable') return { ok: false, message: 'This camera is no longer available for booking.' }
    if (result === 'outside_availability') return { ok: false, message: 'Choose pickup and return dates within the camera’s availability period.' }
    if (result === 'conflict') return { ok: false, message: 'Those times were just requested by another customer. Please choose another schedule.' }

    revalidatePath('/rentals')
    revalidatePath(`/rentals/${booking.rentalId}`)
    revalidatePath('/admin/rentals')
    revalidatePath('/my-rentals')
    return { ok: true, bookingId }
  } catch {
    return { ok: false, message: 'Your booking request could not be sent. Please try again.' }
  }
}
