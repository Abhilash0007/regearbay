'use server'

import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { db } from '@/lib/db'
import { productVideoComments, productVideoLikes, productVideos, products, user } from '@/lib/db/schema'
import { deleteMediaFiles } from '@/lib/media-storage'
import { MEDIA_ORIGIN } from '@/lib/media-config'

const videoIdSchema = z.string().uuid()
const videoCommentSchema = z.string().trim().min(2).max(500)
const createVideoSchema = z.object({
  productId: z.string().uuid(),
  videoUrl: z.string().url().refine((value) => {
    try {
      const url = new URL(value)
      const isHetznerVideo = url.origin === MEDIA_ORIGIN &&
        /^\/product-videos\/[A-Za-z0-9][A-Za-z0-9._-]{0,180}$/.test(url.pathname) &&
        !url.search &&
        !url.hash
      return url.protocol === 'https:' &&
        (isHetznerVideo || url.hostname.endsWith('.blob.vercel-storage.com'))
    } catch {
      return false
    }
  }),
  caption: z.string().trim().max(180),
})

export type VideoActionResult = { ok: true; message?: string } | { ok: false; message: string }
export type VideoCommentView = { id: string; displayName: string; body: string; createdAt: string }

function isPublicVideoStatus(status: string) {
  return ['active', 'out_of_stock'].includes(status)
}

async function findPublicVideo(videoId: string) {
  const [video] = await db.select({ id: productVideos.id }).from(productVideos)
    .innerJoin(products, eq(products.id, productVideos.productId))
    .where(and(eq(productVideos.id, videoId), inArray(products.status, ['active', 'out_of_stock'])))
    .limit(1)
  return video
}

export async function toggleProductVideoLike(input: unknown): Promise<
  | { ok: true; liked: boolean; likeCount: number }
  | { ok: false; message: string }
> {
  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in to like videos.' }
  const parsed = videoIdSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: 'That video could not be found.' }

  try {
    if (!await findPublicVideo(parsed.data)) return { ok: false, message: 'That video is no longer available.' }

    await db.transaction(async (tx) => {
      const [existing] = await tx.select({ userId: productVideoLikes.userId }).from(productVideoLikes)
        .where(and(
          eq(productVideoLikes.videoId, parsed.data),
          eq(productVideoLikes.userId, session.user.id),
        ))
        .limit(1)

      if (existing) {
        await tx.delete(productVideoLikes).where(and(
          eq(productVideoLikes.videoId, parsed.data),
          eq(productVideoLikes.userId, session.user.id),
        ))
      } else {
        await tx.insert(productVideoLikes).values({
          videoId: parsed.data,
          userId: session.user.id,
        }).onConflictDoNothing()
      }
    })

    const [like] = await db.select({ userId: productVideoLikes.userId }).from(productVideoLikes)
      .where(and(
        eq(productVideoLikes.videoId, parsed.data),
        eq(productVideoLikes.userId, session.user.id),
      ))
      .limit(1)
    const [count] = await db.select({ value: sql<number>`count(*)::int` }).from(productVideoLikes)
      .where(eq(productVideoLikes.videoId, parsed.data))
    return { ok: true, liked: Boolean(like), likeCount: count.value }
  } catch (error) {
    console.error('[videos] Like could not be updated.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return { ok: false, message: 'Your like could not be saved. Please try again.' }
  }
}

export async function getProductVideoComments(input: unknown): Promise<
  | { ok: true; comments: VideoCommentView[] }
  | { ok: false; message: string }
> {
  const parsed = videoIdSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: 'That video could not be found.' }

  try {
    if (!await findPublicVideo(parsed.data)) return { ok: false, message: 'That video is no longer available.' }
    const comments = await db.select({
      id: productVideoComments.id,
      displayName: user.name,
      body: productVideoComments.body,
      createdAt: productVideoComments.createdAt,
    }).from(productVideoComments)
      .innerJoin(user, eq(user.id, productVideoComments.userId))
      .where(eq(productVideoComments.videoId, parsed.data))
      .orderBy(desc(productVideoComments.createdAt))
      .limit(50)

    return {
      ok: true,
      comments: comments.map((comment) => ({
        ...comment,
        displayName: comment.displayName || 'Marketplace member',
        createdAt: comment.createdAt.toISOString(),
      })),
    }
  } catch (error) {
    console.error('[videos] Comments could not be loaded.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return { ok: false, message: 'Comments could not be loaded. Please try again.' }
  }
}

export async function addProductVideoComment(input: unknown): Promise<
  | { ok: true; comment: VideoCommentView }
  | { ok: false; message: string }
> {
  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in to comment on videos.' }
  const parsed = z.object({
    videoId: videoIdSchema,
    body: videoCommentSchema,
  }).safeParse(input)
  if (!parsed.success) return { ok: false, message: 'Comments must be between 2 and 500 characters.' }

  try {
    if (!await findPublicVideo(parsed.data.videoId)) return { ok: false, message: 'That video is no longer available.' }
    const id = randomUUID()
    const [comment] = await db.insert(productVideoComments).values({
      id,
      videoId: parsed.data.videoId,
      userId: session.user.id,
      body: parsed.data.body,
    }).returning({
      id: productVideoComments.id,
      body: productVideoComments.body,
      createdAt: productVideoComments.createdAt,
    })
    const displayName = session.user.name?.trim() || 'Marketplace member'
    revalidatePath('/videos')
    return {
      ok: true,
      comment: { ...comment, displayName, createdAt: comment.createdAt.toISOString() },
    }
  } catch (error) {
    console.error('[videos] Comment could not be added.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return { ok: false, message: 'Your comment could not be posted. Please try again.' }
  }
}

export async function createProductVideo(input: unknown): Promise<VideoActionResult> {
  const session = await getCurrentSession()
  if (!session?.user || !isAdminEmail(session.user.email)) {
    return { ok: false, message: 'Admin access is required to publish videos.' }
  }

  const parsed = createVideoSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: 'Choose a valid product and video, then try again.' }

  try {
    const [product] = await db.select({ id: products.id }).from(products)
      .where(and(
        eq(products.id, parsed.data.productId),
        inArray(products.status, ['active', 'out_of_stock']),
      ))
      .limit(1)
    if (!product) return { ok: false, message: 'Select a currently published listing for this video.' }

    await db.insert(productVideos).values({
      id: randomUUID(),
      productId: parsed.data.productId,
      videoUrl: parsed.data.videoUrl,
      caption: parsed.data.caption,
    })
    revalidatePath('/videos')
    revalidatePath('/admin')
    return { ok: true }
  } catch (error) {
    console.error('[videos] Video listing could not be saved.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    try {
      await deleteMediaFiles([parsed.data.videoUrl], 'videos')
    } catch (cleanupError) {
      console.error('[videos] Failed video upload could not be cleaned up.', cleanupError instanceof Error ? { message: cleanupError.message } : { type: 'unknown' })
    }
    return { ok: false, message: 'The video uploaded but could not be published. Please try again.' }
  }
}

export async function deleteProductVideo(input: unknown): Promise<VideoActionResult> {
  const session = await getCurrentSession()
  if (!session?.user || !isAdminEmail(session.user.email)) {
    return { ok: false, message: 'Admin access is required to remove videos.' }
  }
  const parsed = videoIdSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: 'That video could not be found.' }

  try {
    const [video] = await db.select({ videoUrl: productVideos.videoUrl }).from(productVideos)
      .where(eq(productVideos.id, parsed.data))
      .limit(1)
    if (!video) return { ok: false, message: 'That video has already been removed.' }

    await db.delete(productVideos).where(eq(productVideos.id, parsed.data))
    revalidatePath('/videos')
    revalidatePath('/admin')

    try {
      await deleteMediaFiles([video.videoUrl], 'videos')
    } catch (error) {
      console.error('[videos] Removed video file could not be deleted.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
      return { ok: true, message: 'Video removed from the feed; its stored file could not be deleted.' }
    }
    return { ok: true }
  } catch (error) {
    console.error('[videos] Video could not be removed.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return { ok: false, message: 'The video could not be removed. Please try again.' }
  }
}
