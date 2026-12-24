import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { requireAdmin } from '@/lib/access'
import { db } from '@/lib/db'
import { productVideoComments, productVideoLikes, productVideos, products } from '@/lib/db/schema'

export type ProductVideoView = {
  id: string
  videoUrl: string
  caption: string
  createdAt: Date
  productId: string
  productSlug: string
  productTitle: string
  productPrice: number
  productImage: string | null
  whatsappNumber: string | null
  likeCount: number
  commentCount: number
  likedByViewer: boolean
}

export type AdminProductVideoView = {
  id: string
  videoUrl: string
  caption: string
  createdAt: Date
  productTitle: string
  productSlug: string
}

export async function getProductVideoForProduct(productId: string): Promise<{ id: string } | null> {
  const [video] = await db.select({ id: productVideos.id }).from(productVideos)
    .innerJoin(products, eq(products.id, productVideos.productId))
    .where(and(
      eq(productVideos.productId, productId),
      inArray(products.status, ['active', 'out_of_stock']),
    ))
    .orderBy(desc(productVideos.createdAt))
    .limit(1)

  return video ?? null
}

export async function getPublishedProductVideoMetadata(
  videoId: string,
): Promise<{ caption: string; productTitle: string } | null> {
  const [video] = await db.select({
    caption: productVideos.caption,
    productTitle: products.title,
  }).from(productVideos)
    .innerJoin(products, eq(products.id, productVideos.productId))
    .where(and(
      eq(productVideos.id, videoId),
      inArray(products.status, ['active', 'out_of_stock']),
    ))
    .limit(1)

  return video ?? null
}

export async function getPublishedProductVideos(viewerId: string | null): Promise<ProductVideoView[]> {
  const rows = await db.select({
    id: productVideos.id,
    videoUrl: productVideos.videoUrl,
    caption: productVideos.caption,
    createdAt: productVideos.createdAt,
    productId: products.id,
    productSlug: products.slug,
    productTitle: products.title,
    productPrice: products.price,
    productImages: products.images,
    whatsappNumber: products.whatsappNumber,
  }).from(productVideos)
    .innerJoin(products, eq(products.id, productVideos.productId))
    .where(inArray(products.status, ['active', 'out_of_stock']))
    .orderBy(desc(productVideos.createdAt))
    .limit(100)

  if (!rows.length) return []

  const videoIds = rows.map((video) => video.id)
  const [likes, comments, viewerLikes] = await Promise.all([
    db.select({
      videoId: productVideoLikes.videoId,
      count: sql<number>`count(*)::int`,
    }).from(productVideoLikes)
      .where(inArray(productVideoLikes.videoId, videoIds))
      .groupBy(productVideoLikes.videoId),
    db.select({
      videoId: productVideoComments.videoId,
      count: sql<number>`count(*)::int`,
    }).from(productVideoComments)
      .where(inArray(productVideoComments.videoId, videoIds))
      .groupBy(productVideoComments.videoId),
    viewerId
      ? db.select({ videoId: productVideoLikes.videoId }).from(productVideoLikes)
        .where(and(inArray(productVideoLikes.videoId, videoIds), eq(productVideoLikes.userId, viewerId)))
      : Promise.resolve([] as Array<{ videoId: string }>),
  ])
  const likeCounts = new Map(likes.map((row) => [row.videoId, row.count]))
  const commentCounts = new Map(comments.map((row) => [row.videoId, row.count]))
  const likedIds = new Set(viewerLikes.map((row) => row.videoId))

  return rows.map((video) => ({
    id: video.id,
    videoUrl: video.videoUrl,
    caption: video.caption,
    createdAt: video.createdAt,
    productId: video.productId,
    productSlug: video.productSlug,
    productTitle: video.productTitle,
    productPrice: video.productPrice,
    productImage: video.productImages[0] ?? null,
    whatsappNumber: video.whatsappNumber,
    likeCount: likeCounts.get(video.id) ?? 0,
    commentCount: commentCounts.get(video.id) ?? 0,
    likedByViewer: likedIds.has(video.id),
  }))
}

export async function getAdminProductVideos(): Promise<AdminProductVideoView[]> {
  await requireAdmin()
  return db.select({
    id: productVideos.id,
    videoUrl: productVideos.videoUrl,
    caption: productVideos.caption,
    createdAt: productVideos.createdAt,
    productTitle: products.title,
    productSlug: products.slug,
  }).from(productVideos)
    .innerJoin(products, eq(products.id, productVideos.productId))
    .orderBy(desc(productVideos.createdAt))
}
