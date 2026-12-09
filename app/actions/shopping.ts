'use server'

import { and, eq, inArray, sql } from 'drizzle-orm'
import { z } from 'zod'
import { getCurrentSession } from '@/lib/access'
import { db } from '@/lib/db'
import { cartItems, products, wishlistItems } from '@/lib/db/schema'

const productIdsSchema = z.array(z.string().uuid()).max(100)
const cartInputSchema = z.array(z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1).max(100),
})).max(100)

export type ShopProduct = {
  id: string
  slug: string
  title: string
  price: number
  images: string[]
  stockCount: number
  status: string
  shippingEnabled: boolean
  shippingFee: number
  handlingDays: number
}

export type SavedShopLists = { cart: Array<ShopProduct & { quantity: number }>; wishlist: ShopProduct[] }
export type ShoppingActionResult = { ok: true; lists: SavedShopLists } | { ok: false; message: string }

async function getLists(userId: string): Promise<SavedShopLists> {
  const [cart, wishlist] = await Promise.all([
    db.select({
      id: products.id,
      slug: products.slug,
      title: products.title,
      price: products.price,
      images: products.images,
      stockCount: products.stockCount,
      status: products.status,
      shippingEnabled: products.shippingEnabled,
      shippingFee: products.shippingFee,
      handlingDays: products.handlingDays,
      quantity: cartItems.quantity,
    }).from(cartItems)
      .innerJoin(products, eq(products.id, cartItems.productId))
      .where(eq(cartItems.userId, userId)),
    db.select({
      id: products.id,
      slug: products.slug,
      title: products.title,
      price: products.price,
      images: products.images,
      stockCount: products.stockCount,
      status: products.status,
      shippingEnabled: products.shippingEnabled,
      shippingFee: products.shippingFee,
      handlingDays: products.handlingDays,
    }).from(wishlistItems)
      .innerJoin(products, eq(products.id, wishlistItems.productId))
      .where(eq(wishlistItems.userId, userId)),
  ])
  return { cart, wishlist }
}

export async function getSavedShopLists(): Promise<ShoppingActionResult> {
  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in to sync your cart and wishlist.' }
  try {
    return { ok: true, lists: await getLists(session.user.id) }
  } catch (error) {
    console.error('[shopping] Saved lists could not be loaded.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return { ok: false, message: 'Your saved items could not be loaded. Please try again.' }
  }
}

export async function mergeSavedShopLists(input: unknown): Promise<ShoppingActionResult> {
  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in to sync your cart and wishlist.' }
  const parsed = z.object({ cart: cartInputSchema, wishlist: productIdsSchema }).safeParse(input)
  if (!parsed.success) return { ok: false, message: 'Some saved items could not be synced.' }

  try {
    await db.transaction(async (tx) => {
      const cartProductIds = parsed.data.cart.map((item) => item.productId)
      const wishlistProductIds = parsed.data.wishlist
      const ids = [...new Set([...cartProductIds, ...wishlistProductIds])]
      if (!ids.length) return

      const availableProducts = await tx.select({
        id: products.id,
        stockCount: products.stockCount,
        status: products.status,
      }).from(products).where(inArray(products.id, ids))
      const productsById = new Map(availableProducts.map((product) => [product.id, product]))

      for (const item of parsed.data.cart) {
        const product = productsById.get(item.productId)
        if (!product || product.status !== 'active' || product.stockCount < 1) continue
        await tx.insert(cartItems).values({
          userId: session.user.id,
          productId: item.productId,
          quantity: Math.min(item.quantity, product.stockCount),
        }).onConflictDoUpdate({
          target: [cartItems.userId, cartItems.productId],
          set: {
            quantity: sql`LEAST(GREATEST(${cartItems.quantity}, ${Math.min(item.quantity, product.stockCount)}), ${product.stockCount})`,
            updatedAt: new Date(),
          },
        })
      }

      for (const productId of wishlistProductIds) {
        const product = productsById.get(productId)
        if (!product || !['active', 'out_of_stock'].includes(product.status)) continue
        await tx.insert(wishlistItems).values({ userId: session.user.id, productId }).onConflictDoNothing()
      }
    })
    return { ok: true, lists: await getLists(session.user.id) }
  } catch (error) {
    console.error('[shopping] Saved lists could not be synced.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return { ok: false, message: 'Your saved items could not be synced. Please try again.' }
  }
}

export async function updateSavedCartItem(productId: string, quantity: number): Promise<{ ok: true } | { ok: false; message: string }> {
  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in to sync cart changes.' }
  const parsed = z.object({ productId: z.string().uuid(), quantity: z.number().int().min(0).max(100) }).safeParse({ productId, quantity })
  if (!parsed.success) return { ok: false, message: 'That cart update is invalid.' }

  try {
    if (parsed.data.quantity === 0) {
      await db.delete(cartItems).where(and(eq(cartItems.userId, session.user.id), eq(cartItems.productId, parsed.data.productId)))
      return { ok: true }
    }

    const [product] = await db.select({ stockCount: products.stockCount, status: products.status }).from(products)
      .where(eq(products.id, parsed.data.productId)).limit(1)
    if (!product || product.status !== 'active' || product.stockCount < 1) {
      return { ok: false, message: 'This item is no longer in stock.' }
    }
    if (parsed.data.quantity > product.stockCount) {
      return { ok: false, message: `Only ${product.stockCount} ${product.stockCount === 1 ? 'item is' : 'items are'} in stock.` }
    }
    await db.insert(cartItems).values({
      userId: session.user.id,
      productId: parsed.data.productId,
      quantity: parsed.data.quantity,
    }).onConflictDoUpdate({
      target: [cartItems.userId, cartItems.productId],
      set: { quantity: parsed.data.quantity, updatedAt: new Date() },
    })
    return { ok: true }
  } catch (error) {
    console.error('[shopping] Cart item could not be updated.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return { ok: false, message: 'Your cart could not be updated. Please try again.' }
  }
}

export async function removeSavedCartItems(productIds: unknown): Promise<{ ok: true } | { ok: false; message: string }> {
  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in to sync cart changes.' }
  const parsed = productIdsSchema.safeParse(productIds)
  if (!parsed.success) return { ok: false, message: 'Those cart items could not be removed.' }
  try {
    if (parsed.data.length) {
      await db.delete(cartItems).where(and(eq(cartItems.userId, session.user.id), inArray(cartItems.productId, parsed.data)))
    }
    return { ok: true }
  } catch (error) {
    console.error('[shopping] Cart items could not be removed.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return { ok: false, message: 'Your cart could not be updated. Please try again.' }
  }
}

export async function updateSavedWishlistItem(productId: string, saved: boolean): Promise<{ ok: true } | { ok: false; message: string }> {
  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in to sync wishlist changes.' }
  const parsed = z.object({ productId: z.string().uuid(), saved: z.boolean() }).safeParse({ productId, saved })
  if (!parsed.success) return { ok: false, message: 'That wishlist update is invalid.' }

  try {
    if (!parsed.data.saved) {
      await db.delete(wishlistItems).where(and(eq(wishlistItems.userId, session.user.id), eq(wishlistItems.productId, parsed.data.productId)))
      return { ok: true }
    }
    const [product] = await db.select({ status: products.status }).from(products).where(eq(products.id, parsed.data.productId)).limit(1)
    if (!product || !['active', 'out_of_stock'].includes(product.status)) {
      return { ok: false, message: 'This item is no longer available to save.' }
    }
    await db.insert(wishlistItems).values({
      userId: session.user.id,
      productId: parsed.data.productId,
    }).onConflictDoNothing()
    return { ok: true }
  } catch (error) {
    console.error('[shopping] Wishlist item could not be updated.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return { ok: false, message: 'Your wishlist could not be updated. Please try again.' }
  }
}
