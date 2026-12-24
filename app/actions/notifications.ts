'use server'

import { randomUUID } from 'node:crypto'
import { and, eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getCurrentSession, requireAdmin } from '@/lib/access'
import { db } from '@/lib/db'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { notifications, user } from '@/lib/db/schema'
import { MEDIA_ORIGIN } from '@/lib/media-config'
import { getNotificationsForUser, type NotificationView } from '@/lib/notifications'

type NotificationActionResult = { ok: true } | { ok: false; message: string }

const customerBroadcastSchema = z.object({
  title: z.string().trim().min(2).max(100),
  message: z.string().trim().min(2).max(1200),
  imageUrl: z.string().url().nullable(),
}).superRefine(({ imageUrl }, context) => {
  if (!imageUrl) return

  try {
    const url = new URL(imageUrl)
    if (
      url.protocol !== 'https:' ||
      url.origin !== MEDIA_ORIGIN ||
      !/^\/notifications\/[A-Za-z0-9][A-Za-z0-9._-]{0,180}$/.test(url.pathname) ||
      url.search ||
      url.hash
    ) {
      context.addIssue({ code: 'custom', path: ['imageUrl'], message: 'Choose a valid notification image.' })
    }
  } catch {
    context.addIssue({ code: 'custom', path: ['imageUrl'], message: 'Choose a valid notification image.' })
  }
})

export async function getHeaderNotifications(): Promise<
  { ok: true; notifications: NotificationView[] } | { ok: false; message: string }
> {
  const configurationError = getDatabaseConfigurationError()
  if (configurationError) return { ok: false, message: configurationError }

  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in to view notifications.' }

  try {
    return { ok: true, notifications: await getNotificationsForUser(session.user.id) }
  } catch {
    return { ok: false, message: 'Notifications could not be loaded. Please try again.' }
  }
}

export async function markNotificationRead(id: string): Promise<NotificationActionResult> {
  const configurationError = getDatabaseConfigurationError()
  if (configurationError) return { ok: false, message: configurationError }

  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in to update notifications.' }

  const parsedId = z.string().uuid().safeParse(id)
  if (!parsedId.success) return { ok: false, message: 'That notification could not be updated.' }

  try {
    const [updated] = await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, parsedId.data), eq(notifications.userId, session.user.id)))
      .returning({ id: notifications.id })

    if (!updated) return { ok: false, message: 'That notification could not be found.' }

    revalidatePath('/admin')
    revalidatePath('/my-listings')
    return { ok: true }
  } catch {
    return { ok: false, message: 'The notification could not be updated. Please try again.' }
  }
}

export async function sendCustomerBroadcast(input: unknown): Promise<
  { ok: true; recipientCount: number } | { ok: false; message: string }
> {
  const configurationError = getDatabaseConfigurationError()
  if (configurationError) return { ok: false, message: configurationError }

  try {
    await requireAdmin()
  } catch {
    return { ok: false, message: 'Administrator access is required to send customer notifications.' }
  }

  const parsed = customerBroadcastSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, message: 'Enter a title and message, and choose a supported notification image.' }
  }

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  if (!adminEmail) {
    return { ok: false, message: 'Administrator access is not configured.' }
  }

  try {
    const customers = await db
      .select({ id: user.id })
      .from(user)
      .where(sql`lower(${user.email}) <> ${adminEmail}`)

    if (!customers.length) {
      return { ok: false, message: 'There are no customer accounts to notify yet.' }
    }

    const newNotifications = customers.map(({ id: userId }) => ({
      id: randomUUID(),
      userId,
      listingId: null,
      kind: 'admin_broadcast',
      title: parsed.data.title,
      message: parsed.data.message,
      imageUrl: parsed.data.imageUrl,
    }))

    await db.transaction(async (tx) => {
      for (let offset = 0; offset < newNotifications.length; offset += 500) {
        await tx.insert(notifications).values(newNotifications.slice(offset, offset + 500))
      }
    })

    revalidatePath('/admin')
    revalidatePath('/my-account')
    revalidatePath('/my-listings')
    revalidatePath('/my-orders')
    revalidatePath('/my-trade-ins')
    revalidatePath('/my-rentals')

    return { ok: true, recipientCount: customers.length }
  } catch (error) {
    console.error(
      '[notifications] Customer broadcast failed.',
      error instanceof Error ? { message: error.message } : { type: 'unknown' },
    )
    return { ok: false, message: 'Customer notifications could not be sent. Please try again.' }
  }
}
