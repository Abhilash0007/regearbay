'use client'

import type { ReactNode } from 'react'

type ProductWhatsAppLinkProps = {
  href: string
  productId: string
  className: string
  children: ReactNode
}

export function ProductWhatsAppLink({
  href,
  productId,
  className,
  children,
}: ProductWhatsAppLinkProps) {
  function trackClick() {
    void fetch('/api/analytics/whatsapp-click', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId }),
      keepalive: true,
    }).catch(() => {
      // Tracking must never prevent the WhatsApp link from opening.
    })
  }

  return (
    <a
      className={className}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={trackClick}
    >
      {children}
    </a>
  )
}
