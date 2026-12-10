import { and, desc, eq, inArray, ne } from 'drizzle-orm'
import { requireAdmin } from '@/lib/access'
import { db } from '@/lib/db'
import { products, user } from '@/lib/db/schema'
import type { DeviceTestResults } from '@/lib/device-testing'

const productFields = {
  images360: products.images360,
  id: products.id,
  slug: products.slug,
  title: products.title,
  brand: products.brand,
  category: products.category,
  price: products.price,
  stockCount: products.stockCount,
  compareAtPrice: products.compareAtPrice,
  condition: products.condition,
  ownershipType: products.ownershipType,
  billAvailable: products.billAvailable,
  boxAvailable: products.boxAvailable,
  description: products.description,
  specifications: products.specifications,
  deviceTestResults: products.deviceTestResults,
  location: products.location,
  images: products.images,
  isFeatured: products.isFeatured,
  status: products.status,
  whatsappNumber: products.whatsappNumber,
  shippingEnabled: products.shippingEnabled,
  shippingFee: products.shippingFee,
  handlingDays: products.handlingDays,
  createdAt: products.createdAt,
}

export type ProductView = {
  images360: string[]
  id: string
  slug: string
  title: string
  brand: string
  category: string
  price: number
  stockCount: number
  compareAtPrice: number | null
  condition: string
  ownershipType: string
  billAvailable: boolean
  boxAvailable: boolean
  description: string
  specifications: string[]
  deviceTestResults: DeviceTestResults
  location: string
  images: string[]
  isFeatured: boolean
  status: string
  shippingEnabled: boolean
  shippingFee: number
  handlingDays: number
  createdAt: Date
  sellerName?: string | null
  sellerId?: string
  sellerVerified?: boolean | null
  sellerEmail?: string | null
  sellerPincode?: string | null
  sellerWhatsappNumber?: string | null
  whatsappNumber: string | null
}

export async function getActiveProducts(): Promise<ProductView[]> {
  return db
    .select(productFields)
    .from(products)
    .where(inArray(products.status, ['active', 'out_of_stock']))
    .orderBy(desc(products.isFeatured), desc(products.createdAt))
}

export async function getActiveProductBySlug(slug: string): Promise<ProductView | null> {
  const [product] = await db
    .select({ ...productFields, sellerVerified: user.isSellerVerified })
    .from(products)
    .leftJoin(user, eq(user.id, products.userId))
    .where(and(inArray(products.status, ['active', 'out_of_stock']), eq(products.slug, slug)))
    .limit(1)

  return product ?? null
}

export async function getRelatedProducts(productId: string, category: string): Promise<ProductView[]> {
  return db.select(productFields)
    .from(products)
    .where(and(
      eq(products.category, category),
      ne(products.id, productId),
      eq(products.status, 'active'),
    ))
    .orderBy(desc(products.isFeatured), desc(products.createdAt))
    .limit(2)
}

export async function getAdminProducts(): Promise<ProductView[]> {
  await requireAdmin()

  return db
    .select({
      ...productFields,
      sellerId: products.userId,
      sellerVerified: user.isSellerVerified,
      sellerName: user.name,
      sellerEmail: user.email,
      sellerPincode: products.sellerPincode,
      sellerWhatsappNumber: products.sellerWhatsappNumber,
    })
    .from(products)
    .leftJoin(user, eq(products.userId, user.id))
    .orderBy(desc(products.createdAt))
}

export async function getMySellerProducts(userId: string): Promise<ProductView[]> {
  return db
    .select({
      ...productFields,
      sellerPincode: products.sellerPincode,
      sellerWhatsappNumber: products.sellerWhatsappNumber,
    })
    .from(products)
    .where(eq(products.userId, userId))
    .orderBy(desc(products.createdAt))
}
