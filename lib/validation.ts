
import { z } from 'zod'
import { listingCategories } from '@/lib/categories'
import { deviceTestingGroups } from '@/lib/device-testing'
import { MEDIA_ORIGIN } from '@/lib/media-config'

const deviceTestIds = new Set<string>(deviceTestingGroups.flatMap((group) => group.items.map((item) => item.id)))

const deviceTestResultsSchema = z.record(
  z.string(),
  z.enum(['passed', 'needs_attention', 'not_tested', 'not_applicable']),
).superRefine((results, context) => {
  for (const group of deviceTestingGroups) {
    for (const item of group.items) {
      if (!results[item.id]) {
        context.addIssue({ code: 'custom', path: [item.id], message: 'Choose a result for every device test.' })
      }
    }
  }
  for (const id of Object.keys(results)) {
    if (!deviceTestIds.has(id)) {
      context.addIssue({ code: 'custom', path: [id], message: 'Unknown device test.' })
    }
  }
})

const blobImageUrlSchema = z.string().url().refine((value) => {
  try {
    const url = new URL(value)
    const isLegacyBlob = url.hostname.endsWith('.blob.vercel-storage.com')
    const isHetznerImage = url.origin === MEDIA_ORIGIN &&
      /^(?:\/listings\/[A-Za-z0-9][A-Za-z0-9._-]{0,180}|\/(?:seller-submissions|trade-in-submissions)\/[A-Za-z0-9_-]+\/[A-Za-z0-9][A-Za-z0-9._-]{0,180})$/.test(url.pathname) &&
      !url.search &&
      !url.hash
    return url.protocol === 'https:' && (isLegacyBlob || isHetznerImage)
  } catch {
    return false
  }
}, {
  message: 'Image must be a valid marketplace media URL.',
})

const listingDetailsSchema = z.object({
  title: z.string().trim().min(3).max(100),
  brand: z.string().trim().min(1).max(60),
  category: z.enum(listingCategories),
  price: z.number().int().positive().max(100000000),
  stockCount: z.number().int().min(0).max(1000000).default(1),
  compareAtPrice: z.number().int().positive().max(100000000).nullable(),
  condition: z.enum(['Like new', 'Very good', 'Good', 'Fair']),
  ownershipType: z.enum(['new', 'pre_owned']).default('pre_owned'),
  billAvailable: z.boolean().default(false),
  boxAvailable: z.boolean().default(false),
  description: z.string().trim().min(12).max(2000),
  specifications: z.array(z.string().trim().min(1).max(160)).max(16).default([]),
  deviceTestResults: deviceTestResultsSchema,
  images: z
    .array(blobImageUrlSchema)
    .min(1)
    .max(6),
  images360: z
    .array(blobImageUrlSchema)
    .max(36)
    .default([]),
})

const validComparePrice = (data: { compareAtPrice: number | null; price: number }) =>
  data.compareAtPrice === null || data.compareAtPrice > data.price

export const listingSchema = listingDetailsSchema
  .extend({
    id: z.string().optional(),
    isFeatured: z.boolean().default(false),
    status: z.enum(['active', 'out_of_stock', 'draft', 'sold', 'pending', 'rejected']).default('active'),
    whatsappNumber: z.string().trim().max(24).default(''),
    shippingEnabled: z.boolean().default(false),
    shippingFee: z.number().int().min(0).max(1_000_000).default(0),
    handlingDays: z.number().int().min(1).max(30).default(2),
  })
  .refine(validComparePrice, {
    path: ['compareAtPrice'],
    message: 'Original price must be higher than the asking price.',
  })
  .refine(({ whatsappNumber }) => {
    if (!whatsappNumber) return true
    const digits = whatsappNumber.replace(/\D/g, '')
    return /^[+\d\s()-]+$/.test(whatsappNumber) && digits.length >= 8 && digits.length <= 15
  }, {
    path: ['whatsappNumber'],
    message: 'Enter a valid WhatsApp number with its country code.',
  })
  .refine(({ status, whatsappNumber }) => status !== 'active' || whatsappNumber.replace(/\D/g, '').length >= 8, {
    path: ['whatsappNumber'],
    message: 'Add a WhatsApp number before publishing this listing.',
  })

export const sellerWhatsappSchema = z.string().trim().min(8).max(24).regex(/^[+0-9\s()-]+$/).refine((value) => {
  const digits = value.replace(/\D/g, '')
  return digits.length >= 8 && digits.length <= 15
}, {
  message: 'Enter a valid WhatsApp number with its country code.',
})

export const sellerListingSchema = listingDetailsSchema
  .extend({
    pincode: z.string().regex(/^\d{6}$/),
    sellerWhatsappNumber: sellerWhatsappSchema,
    sellerContactPublic: z.boolean().default(false),
  })
  .refine(validComparePrice, {
    path: ['compareAtPrice'],
    message: 'Original price must be higher than the asking price.',
  })

export type ListingInput = z.infer<typeof listingSchema>
export type SellerListingInput = z.infer<typeof sellerListingSchema>

export const tradeInRequestSchema = z.object({
  catalogueId: z.string().trim().min(1).max(100).nullable().default(null),
  requestType: z.enum(['sell', 'exchange']),
  category: z.enum(listingCategories),
  brand: z.string().trim().min(1).max(60),
  model: z.string().trim().min(1).max(100),
  variant: z.string().trim().max(100).nullable().default(null),
  purchaseYear: z.number().int().min(1990).max(new Date().getFullYear()).nullable().default(null),

  deviceCondition: z.enum(['Like new', 'Very good', 'Good', 'Fair', 'Not working']),
  deviceIssues: z.string().trim().max(1000).default(''),

  accessories: z.array(z.string().trim().min(1).max(50)).max(20).default([]),
  billAvailable: z.boolean().default(false),
  boxAvailable: z.boolean().default(false),

  photos: z.array(blobImageUrlSchema).min(1).max(6),

  customerName: z.string().trim().min(2).max(100),
  customerPhone: sellerWhatsappSchema,
  pincode: z.string().regex(/^\d{6}$/),
  area: z.string().trim().min(2).max(120),

  requestedProductId: z.string().trim().min(1).nullable().default(null),
}).refine(
  (data) => data.requestType !== 'exchange' || Boolean(data.requestedProductId),
  {
    path: ['requestedProductId'],
    message: 'Select the product you want to exchange for.',
  },
)

export type TradeInRequestInput = z.infer<typeof tradeInRequestSchema>
