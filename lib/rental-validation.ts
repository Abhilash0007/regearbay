import { z } from 'zod'
import { MEDIA_ORIGIN } from '@/lib/media-config'

const imageSchema = z.string().url().refine((value) => {
  try {
    const url = new URL(value)
    const isHetznerImage = url.origin === MEDIA_ORIGIN &&
      /^(?:\/listings\/[A-Za-z0-9][A-Za-z0-9._-]{0,180}|\/(?:seller-submissions|trade-in-submissions)\/[A-Za-z0-9_-]+\/[A-Za-z0-9][A-Za-z0-9._-]{0,180})$/.test(url.pathname) &&
      !url.search &&
      !url.hash
    return url.protocol === 'https:' &&
      (isHetznerImage || url.hostname.endsWith('.blob.vercel-storage.com'))
  } catch {
    return false
  }
})
const dateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
})

export const cameraRentalSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().min(12).max(2000),
  specifications: z.array(z.string().trim().min(1).max(100)).min(1).max(20),
  dailyRate: z.number().int().positive().max(10000000),
  images: z.array(imageSchema).min(1).max(6),
  pickupLocation: z.string().trim().min(10).max(500),
  availabilityStart: dateOnlySchema,
  availabilityEnd: dateOnlySchema.nullable(),
  isActive: z.boolean(),
}).refine(({ availabilityStart, availabilityEnd }) => !availabilityEnd || availabilityEnd >= availabilityStart, {
  path: ['availabilityEnd'],
  message: 'Availability end date must be on or after the start date.',
})

export const bookingSchema = z.object({
  rentalId: z.string().uuid(),
  customerName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(8).max(24).regex(/^[+0-9\s()-]+$/).refine((value) => {
    const digits = value.replace(/\D/g, '')
    return digits.length >= 8 && digits.length <= 15
  }, 'Enter a valid phone number.'),
  address: z.string().trim().min(10).max(500),
  idType: z.enum(['aadhaar', 'driving_license', 'voter_id', 'passport']),
  idWillBeShownAtPickup: z.literal(true),
  pickupAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
  returnAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
})

export function parseBengaluruDateTime(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null
  const parsed = new Date(`${value}:00+05:30`)
  if (Number.isNaN(parsed.getTime())) return null
  const bengaluruValue = parsed.toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }).replace(' ', 'T').slice(0, 16)
  return bengaluruValue === value ? parsed : null
}

export function getBengaluruDateString(value: Date): string {
  return value.toLocaleString('sv-SE', { timeZone: 'Asia/Kolkata' }).slice(0, 10)
}
