'use client'

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Bell, ImagePlus, LoaderCircle, Send, X } from 'lucide-react'
import { sendCustomerBroadcast } from '@/app/actions/notifications'
import { uploadNotificationImage } from '@/lib/upload-notification-image'

export function AdminNotificationComposer() {
  const imageInput = useRef<HTMLInputElement>(null)
  const [image, setImage] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [isSending, setIsSending] = useState(false)

  useEffect(() => {
    if (!image) {
      setPreview('')
      return
    }

    const url = URL.createObjectURL(image)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [image])

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.currentTarget.files?.[0] ?? null
    setError('')
    setNotice('')
    setImage(selected)
    event.currentTarget.value = ''
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setError('')
    setNotice('')
    setIsSending(true)

    try {
      const formData = new FormData(form)
      const imageUrl = image ? await uploadNotificationImage(image) : null
      const result = await sendCustomerBroadcast({
        title: String(formData.get('title') || ''),
        message: String(formData.get('message') || ''),
        imageUrl,
      })

      if (!result.ok) {
        setError(result.message)
        return
      }

      form.reset()
      setImage(null)
      setNotice(`Notification sent to ${result.recipientCount} customer${result.recipientCount === 1 ? '' : 's'}.`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The notification could not be sent. Please try again.')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <section className="admin-notification-composer" aria-labelledby="admin-notification-title">
      <div className="admin-notification-intro">
        <span className="admin-notification-icon"><Bell size={20} aria-hidden="true" /></span>
        <div>
          <p className="section-kicker">CUSTOMER COMMUNICATION</p>
          <h2 id="admin-notification-title">Send a notification</h2>
          <p>This in-app message will appear in the notification bell for every customer account.</p>
        </div>
      </div>

      <form className="admin-notification-form" onSubmit={handleSubmit}>
        <label className="form-label">
          Notification title
          <input name="title" required minLength={2} maxLength={100} placeholder="e.g. New gear has arrived" />
        </label>
        <label className="form-label">
          Message
          <textarea name="message" required minLength={2} maxLength={1200} rows={5} placeholder="Write the update customers should see." />
        </label>
        <div className="admin-notification-image">
          <input ref={imageInput} type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={handleImageChange} hidden />
          <button className="button button-light" type="button" onClick={() => imageInput.current?.click()} disabled={isSending}>
            <ImagePlus size={16} aria-hidden="true" /> {image ? 'Change image' : 'Add image (optional)'}
          </button>
          <span>JPG, PNG, WebP or AVIF · max 8 MB</span>
        </div>
        {preview && (
          <div className="admin-notification-preview">
            <img src={preview} alt="Notification image preview" />
            <button type="button" onClick={() => setImage(null)} aria-label="Remove notification image" disabled={isSending}>
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="form-success" role="status">{notice}</p>}
        <button className="button button-dark" type="submit" disabled={isSending}>
          {isSending ? <LoaderCircle className="spinner" size={16} aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
          Send to all customers
        </button>
      </form>
    </section>
  )
}
