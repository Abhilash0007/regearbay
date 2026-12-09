'use client'

import { Heart, ShoppingCart } from 'lucide-react'
import type { ShopProduct } from '@/app/actions/shopping'
import { useShop } from '@/components/shop-provider'

export function ProductActions({ product, compact = false }: { product: ShopProduct; compact?: boolean }) {
  const { addToCart, toggleWishlist, isWishlisted } = useShop()
  const saved = isWishlisted(product.id)
  const unavailable = product.status !== 'active' || product.stockCount < 1

  return (
    <div className={`product-actions${compact ? ' product-actions-compact' : ''}`}>
      <button
        className="button button-light product-add-cart"
        type="button"
        disabled={unavailable}
        onClick={() => addToCart(product)}
      >
        <ShoppingCart aria-hidden="true" size={16} />
        Add to cart
      </button>
      <button
        className={`product-wishlist-button${saved ? ' is-wishlisted' : ''}`}
        type="button"
        aria-label={saved ? `Remove ${product.title} from wishlist` : `Add ${product.title} to wishlist`}
        aria-pressed={saved}
        title={saved ? 'Remove from wishlist' : 'Add to wishlist'}
        onClick={() => toggleWishlist(product)}
      >
        <Heart aria-hidden="true" size={18} fill={saved ? 'currentColor' : 'none'} />
      </button>
    </div>
  )
}
