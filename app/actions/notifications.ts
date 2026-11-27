'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getCurrentSession } from '@/lib/access'
import { db } from '@/lib/db'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { notifications } from '@/lib/db/schema'

type NotificationActionResult = { ok: true } | { ok: false; message: string }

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
