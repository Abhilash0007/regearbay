'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'

export function RouteProgress() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const search = searchParams.toString()
  const [isNavigating, setIsNavigating] = useState(false)

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | undefined

    function handleDocumentClick(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const target = event.target
      if (!(target instanceof Element)) return

      const link = target.closest('a')
      if (!link || link.target || link.hasAttribute('download')) return

      const destination = new URL(link.href, window.location.href)
      if (destination.origin !== window.location.origin) return
      if (destination.pathname === window.location.pathname && destination.search === window.location.search) return

      if (timeout) clearTimeout(timeout)
      setIsNavigating(true)
      timeout = setTimeout(() => setIsNavigating(false), 12000)
    }

    document.addEventListener('click', handleDocumentClick)
    return () => {
      document.removeEventListener('click', handleDocumentClick)
      if (timeout) clearTimeout(timeout)
    }
  }, [])

  useEffect(() => {
    setIsNavigating(false)
  }, [pathname, search])

  if (!isNavigating) return null

  return (
    <div className="route-progress" role="progressbar" aria-label="Loading page" aria-valuetext="Loading">
      <span />
    </div>
  )
}
