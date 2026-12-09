
'use client'

import { useEffect } from 'react'

export function DetailStickyActions() {
  useEffect(() => {
    const actions = document.querySelector<HTMLElement>(
      '.detail-purchase-actions'
    )
    const footer = document.querySelector<HTMLElement>(
      '.detail-page footer'
    )

    if (!actions || !footer) return

    const mobile = window.matchMedia('(max-width: 760px)')

    if (!mobile.matches) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        actions.classList.toggle(
          'detail-actions-footer-visible',
          entry.isIntersecting
        )
      },
      {
        root: null,
        threshold: 0,
        rootMargin: '0px 0px -100px 0px',
      }
    )

    observer.observe(footer)

    return () => {
      observer.disconnect()
      actions.classList.remove('detail-actions-footer-visible')
    }
  }, [])

  return null
}
