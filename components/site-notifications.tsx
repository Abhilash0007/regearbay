'use client'

import { useState } from 'react'
import { Bell, Check } from 'lucide-react'
import { markNotificationRead } from '@/app/actions/notifications'
import type { NotificationView } from '@/lib/notifications'

const dateFormatter = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' })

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
                <div className="notification-title-row">
                  <h3>{item.title}</h3>
                  <time dateTime={new Date(item.createdAt).toISOString()}>{dateFormatter.format(new Date(item.createdAt))}</time>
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
