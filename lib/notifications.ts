import { desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { notifications } from '@/lib/db/schema'

export type NotificationView = {
  id: string
  kind: string
  title: string
  message: string
  imageUrl: string | null
  isRead: boolean
  createdAt: Date
}

export async function getNotificationsForUser(userId: string): Promise<NotificationView[]> {
  return db
    .select({
      id: notifications.id,
      kind: notifications.kind,
      title: notifications.title,
      message: notifications.message,
      imageUrl: notifications.imageUrl,
      isRead: notifications.isRead,
      createdAt: notifications.createdAt,
    })
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(12)
}
