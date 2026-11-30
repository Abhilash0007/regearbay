'use client'

import { useId, useState } from 'react'
import type { ProductView } from '@/lib/products'

export function ProductConditionInfo({
  ownershipType,
  condition,
  billAvailable,
  boxAvailable,
}: Pick<ProductView, 'ownershipType' | 'condition' | 'billAvailable' | 'boxAvailable'>) {
  const [isOpen, setIsOpen] = useState(false)
  const tooltipId = useId()

  return (
    <div
      className="product-condition-info"
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
    >
      <button
        className="product-info-trigger"
        type="button"
        aria-label="Show item details"
        aria-expanded={isOpen}
        aria-describedby={isOpen ? tooltipId : undefined}
        onClick={() => setIsOpen(true)}
        onBlur={() => setIsOpen(false)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setIsOpen(false)
        }}
      >
        i
      </button>
      {isOpen && (
        <div className="product-info-popover" id={tooltipId} role="tooltip">
          <strong>Item details</strong>
          <span>{ownershipType === 'new' ? 'New' : 'Pre-owned'}</span>
          <span>Condition: {condition}</span>
          <span>Bill: {billAvailable ? 'Available' : 'Not available'}</span>
          <span>Box: {boxAvailable ? 'Available' : 'Not available'}</span>
        </div>
      )}
    </div>
  )
}
