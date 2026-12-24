'use client'

import { useState } from 'react'
import { Bell, Check } from 'lucide-react'
import { markNotificationRead } from '@/app/actions/notifications'
import type { NotificationView } from '@/lib/notifications'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function formatNotificationDate(value: string | Date) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  // Always format in IST, independently of the server/browser timezone.
  const indiaDate = new Date(date.getTime() + 330 * 60 * 1000)
  const day = indiaDate.getUTCDate()
  const month = MONTHS[indiaDate.getUTCMonth()]
  const year = indiaDate.getUTCFullYear()
  const hour24 = indiaDate.getUTCHours()
  const hour = hour24 % 12 || 12
  const minute = String(indiaDate.getUTCMinutes()).padStart(2, '0')
  const period = hour24 >= 12 ? 'pm' : 'am'

  return `${day} ${month} ${year}, ${hour}:${minute} ${period}`
}

export function SiteNotifications({
  notifications,
  title = 'Notifications',
  emptyText = 'Updates about your listings will appear here.',
}: {
  notifications: NotificationView[]
  title?: string
  emptyText?: string
}) {
  const [items, setItems] = useState(notifications)
  const [workingId, setWorkingId] = useState('')
  const [error, setError] = useState('')
  const unreadCount = items.filter((item) => !item.isRead).length

  async function markRead(id: string) {
    setWorkingId(id)
    setError('')
    const result = await markNotificationRead(id)
    setWorkingId('')
    if (!result.ok) {
      setError(result.message)
      return
    }
    setItems((current) => current.map((item) => item.id === id ? { ...item, isRead: true } : item))
  }

  return (
    <section className="site-notifications" aria-labelledby="site-notifications-title">
      <div className="site-notifications-heading">
        <div>
          <p className="section-kicker">UPDATES</p>
          <h2 id="site-notifications-title">{title}</h2>
        </div>
        <span className="notification-count">{unreadCount ? `${unreadCount} new` : 'Up to date'}</span>
      </div>
      {items.length ? (
        <div className="notification-list">
          {items.map((item) => (
            <article className={`notification-item${item.isRead ? '' : ' notification-unread'}`} key={item.id}>
              <span className="notification-icon"><Bell aria-hidden="true" /></span>
              <div className="notification-copy">
                {item.imageUrl && <img className="notification-image" src={item.imageUrl} alt="" />}
                <div className="notification-title-row">
                  <h3>{item.title}</h3>
                  <time dateTime={new Date(item.createdAt).toISOString()}>{formatNotificationDate(item.createdAt)}</time>
                </div>
                <p>{item.message}</p>
                {!item.isRead && (
                  <button className="notification-read-button" type="button" disabled={workingId === item.id} onClick={() => void markRead(item.id)}>
                    <Check aria-hidden="true" /> {workingId === item.id ? 'Saving…' : 'Mark as read'}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="notification-empty">{emptyText}</p>
      )}
      {error && <p className="notification-error" role="alert">{error}</p>}
    </section>
  )
}
