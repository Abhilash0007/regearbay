import { and, desc, eq, gt, inArray, lt } from 'drizzle-orm'
import { requireAdmin } from '@/lib/access'
import { db } from '@/lib/db'
import { cameraRentalBookings, cameraRentals, user } from '@/lib/db/schema'
import { getBengaluruDateString } from '@/lib/rental-validation'

export type CameraRental = typeof cameraRentals.$inferSelect
export type CameraRentalBooking = typeof cameraRentalBookings.$inferSelect & {
  rentalTitle: string
  rentalDailyRate: number
  accountName: string | null
  accountEmail: string | null
}

export async function getAvailableCameraRentals(pickupAt?: Date, returnAt?: Date): Promise<CameraRental[]> {
  const rentals = await db.select().from(cameraRentals).where(eq(cameraRentals.isActive, true)).orderBy(desc(cameraRentals.createdAt))
  if (!pickupAt || !returnAt) return rentals

  const pickupDate = getBengaluruDateString(pickupAt)
  const returnDate = getBengaluruDateString(returnAt)
  const inDateRange = rentals.filter((rental) =>
    rental.availabilityStart <= pickupDate &&
    (!rental.availabilityEnd || rental.availabilityEnd >= returnDate),
  )
  if (!inDateRange.length) return []

  const rentalIds = inDateRange.map(({ id }) => id)
  const overlapping = await db
    .select({ rentalId: cameraRentalBookings.rentalId })
    .from(cameraRentalBookings)
    .where(and(
      inArray(cameraRentalBookings.rentalId, rentalIds),
      inArray(cameraRentalBookings.status, ['pending', 'approved']),
      lt(cameraRentalBookings.pickupAt, returnAt),
      gt(cameraRentalBookings.returnAt, pickupAt),
    ))
  const unavailableIds = new Set(overlapping.map(({ rentalId }) => rentalId))
  return inDateRange.filter(({ id }) => !unavailableIds.has(id))
}

export async function getCameraRentalById(id: string): Promise<CameraRental | null> {
  const [rental] = await db.select().from(cameraRentals).where(and(eq(cameraRentals.id, id), eq(cameraRentals.isActive, true))).limit(1)
  return rental ?? null
}

export async function getAdminCameraRentals(): Promise<CameraRental[]> {
  await requireAdmin()
  return db.select().from(cameraRentals).orderBy(desc(cameraRentals.createdAt))
}

export async function getAdminCameraRentalBookings(): Promise<CameraRentalBooking[]> {
  await requireAdmin()
  return db
    .select({
      id: cameraRentalBookings.id,
      rentalId: cameraRentalBookings.rentalId,
      userId: cameraRentalBookings.userId,
      customerName: cameraRentalBookings.customerName,
      phone: cameraRentalBookings.phone,
      address: cameraRentalBookings.address,
      idType: cameraRentalBookings.idType,
      idWillBeShownAtPickup: cameraRentalBookings.idWillBeShownAtPickup,
      pickupAt: cameraRentalBookings.pickupAt,
      returnAt: cameraRentalBookings.returnAt,
      status: cameraRentalBookings.status,
      createdAt: cameraRentalBookings.createdAt,
      updatedAt: cameraRentalBookings.updatedAt,
      rentalTitle: cameraRentals.title,
      rentalDailyRate: cameraRentals.dailyRate,
      accountName: user.name,
      accountEmail: user.email,
    })
    .from(cameraRentalBookings)
    .innerJoin(cameraRentals, eq(cameraRentalBookings.rentalId, cameraRentals.id))
    .innerJoin(user, eq(cameraRentalBookings.userId, user.id))
    .orderBy(desc(cameraRentalBookings.createdAt))
}

export async function getMyCameraRentalBookings(userId: string): Promise<CameraRentalBooking[]> {
  return db
    .select({
      id: cameraRentalBookings.id,
      rentalId: cameraRentalBookings.rentalId,
      userId: cameraRentalBookings.userId,
      customerName: cameraRentalBookings.customerName,
      phone: cameraRentalBookings.phone,
      address: cameraRentalBookings.address,
      idType: cameraRentalBookings.idType,
      idWillBeShownAtPickup: cameraRentalBookings.idWillBeShownAtPickup,
      pickupAt: cameraRentalBookings.pickupAt,
      returnAt: cameraRentalBookings.returnAt,
      status: cameraRentalBookings.status,
      createdAt: cameraRentalBookings.createdAt,
      updatedAt: cameraRentalBookings.updatedAt,
      rentalTitle: cameraRentals.title,
      rentalDailyRate: cameraRentals.dailyRate,
      accountName: user.name,
      accountEmail: user.email,
    })
    .from(cameraRentalBookings)
    .innerJoin(cameraRentals, eq(cameraRentalBookings.rentalId, cameraRentals.id))
    .innerJoin(user, eq(cameraRentalBookings.userId, user.id))
    .where(eq(cameraRentalBookings.userId, userId))
    .orderBy(desc(cameraRentalBookings.createdAt))
}
