'use client'

import { useEffect } from 'react'

const STORAGE_KEY = 'regear_recently_viewed'
const MAX_RECENT_PRODUCTS = 12

export function RecentlyViewedTracker({
  productId,
}: {
  productId: string
}) {
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      const parsed: unknown = saved ? JSON.parse(saved) : []

      const previousIds = Array.isArray(parsed)
        ? parsed.filter(
            (id): id is string =>
              typeof id === 'string' && id !== productId,
          )
        : []

      const updatedIds = [
        productId,
        ...previousIds,
      ].slice(0, MAX_RECENT_PRODUCTS)

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(updatedIds),
      )
    } catch {
      // Continue normally if browser storage is unavailable.
    }
  }, [productId])

  return null
}
