import { z } from 'zod'
import { listingCategories } from '@/lib/categories'

const listingDetailsSchema = z.object({
  title: z.string().trim().min(3).max(100),
  brand: z.string().trim().min(1).max(60),
  category: z.enum(listingCategories),
  price: z.number().int().positive().max(100000000),
  compareAtPrice: z.number().int().positive().max(100000000).nullable(),
  condition: z.enum(['Like new', 'Very good', 'Good', 'Fair']),
  ownershipType: z.enum(['new', 'pre_owned']).default('pre_owned'),
  billAvailable: z.boolean().default(false),
  boxAvailable: z.boolean().default(false),
  description: z.string().trim().min(12).max(2000),
  images: z
    .array(
      z.string().url().refine((value) => {
        try {
          return new URL(value).protocol === 'https:' && new URL(value).hostname.endsWith('.blob.vercel-storage.com')
        } catch {
          return false
        }
      }),
    )
    .min(1)
    .max(6),
})

const validComparePrice = (data: { compareAtPrice: number | null; price: number }) =>
  data.compareAtPrice === null || data.compareAtPrice > data.price

export const listingSchema = listingDetailsSchema
  .extend({
    id: z.string().optional(),
    isFeatured: z.boolean().default(false),
    status: z.enum(['active', 'out_of_stock', 'draft', 'sold', 'pending', 'rejected']).default('active'),
    whatsappNumber: z.string().trim().max(24).default(''),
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
  })
  .refine(validComparePrice, {
    path: ['compareAtPrice'],
    message: 'Original price must be higher than the asking price.',
  })

export type ListingInput = z.infer<typeof listingSchema>
export type SellerListingInput = z.infer<typeof sellerListingSchema>
