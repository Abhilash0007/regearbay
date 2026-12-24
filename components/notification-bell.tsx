'use client'

import { useEffect, useState } from 'react'
import { Bell, Check, LoaderCircle } from 'lucide-react'
import { getHeaderNotifications, markNotificationRead } from '@/app/actions/notifications'
import type { NotificationView } from '@/lib/notifications'

function formatNotificationTime(value: Date) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value))
}

export function NotificationBell() {
  const [items, setItems] = useState<NotificationView[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [workingId, setWorkingId] = useState('')
  const [error, setError] = useState('')
  const unreadCount = items.filter((item) => !item.isRead).length

  useEffect(() => {
    let active = true

    async function refresh() {
      try {
        const result = await getHeaderNotifications()
        if (!active) return
        if (!result.ok) {
          setError(result.message)
          return
        }
        setItems(result.notifications)
        setError('')
      } catch {
        if (active) setError('Notifications could not be loaded.')
      }
    }

    void refresh()
    const intervalId = window.setInterval(() => void refresh(), 45_000)
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.clearInterval(intervalId)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  async function markRead(id: string) {
    setWorkingId(id)
    setError('')
    try {
      const result = await markNotificationRead(id)
      if (!result.ok) {
        setError(result.message)
        return
      }
      setItems((current) => current.map((item) => item.id === id ? { ...item, isRead: true } : item))
    } catch {
      setError('This notification could not be updated. Please try again.')
    } finally {
      setWorkingId('')
    }
  }

  return (
    <div className="notification-bell">
      <button
        className="notification-bell-button"
        type="button"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-expanded={isOpen}
        aria-controls="header-notification-panel"
        onClick={() => setIsOpen((open) => !open)}
      >
        <Bell size={18} aria-hidden="true" />
        {unreadCount > 0 && <span className="notification-bell-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>

      {isOpen && (
        <section className="notification-bell-panel" id="header-notification-panel" aria-label="Recent notifications">
          <div className="notification-bell-heading">
            <strong>Notifications</strong>
            <span>{unreadCount ? `${unreadCount} new` : 'Up to date'}</span>
          </div>
          {items.length ? (
            <div className="notification-bell-list">
              {items.map((item) => (
                <article className={`notification-bell-item${item.isRead ? '' : ' is-unread'}`} key={item.id}>
                  {item.imageUrl && <img src={item.imageUrl} alt="" />}
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.message}</p>
                    <time dateTime={new Date(item.createdAt).toISOString()}>{formatNotificationTime(item.createdAt)}</time>
                    {!item.isRead && (
                      <button type="button" className="notification-read-button" onClick={() => void markRead(item.id)} disabled={workingId === item.id}>
                        {workingId === item.id
                          ? <LoaderCircle className="spinner" size={13} aria-hidden="true" />
                          : <Check size={13} aria-hidden="true" />}
                        Mark as read
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="notification-bell-empty">You’re all caught up.</p>
          )}
          {error && <p className="notification-error" role="alert">{error}</p>}
        </section>
      )}
    </div>
  )
}
