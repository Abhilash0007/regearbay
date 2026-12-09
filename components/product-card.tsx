
import Link from 'next/link'
import { ArrowUpRight, BadgeCheck, MapPin } from 'lucide-react'
import type { ProductView } from '@/lib/products'
import { ProductConditionInfo } from '@/components/product-condition-info'
import { ProductActions } from '@/components/product-actions'

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export function ProductCard({
  product,
  isSelected = false,
  onCompare,
}: {
  product: ProductView
  isSelected?: boolean
  onCompare?: (id: string) => void
}) {
  const ageSinceListed = Date.now() - new Date(product.createdAt).getTime()
  const recentlyAdded = ageSinceListed >= 0 && ageSinceListed < 2 * 24 * 60 * 60 * 1000

  return (
    <article className="product-card">
      <Link
        className="product-image-link"
        href={`/products/${product.slug}`}
        aria-label={`View ${product.title}`}
      >
        <div className="product-image-wrap">
          <img
            className="product-image"
            src={product.images[0] || '/camera-hero.png'}
            alt={product.title}
            loading="lazy"
          />
          <span className="condition-badge">
            <BadgeCheck aria-hidden="true" size={12} />
            {product.condition}
          </span>
          {product.status === 'out_of_stock' && <span className="availability-badge">Out of stock</span>}
          {(product.isFeatured || recentlyAdded) && (
            <span className="featured-badge">
              {product.isFeatured ? 'Featured' : 'Just listed'}
            </span>
          )}
        </div>
      </Link>

      <div className="product-card-body">
        <div className="product-card-topline">
          <div className="product-meta">
            <span>{product.brand}</span>
            <span className="meta-dot" />
            <span>{product.category}</span>
          </div>
          <ProductConditionInfo
            ownershipType={product.ownershipType}
            condition={product.condition}
            billAvailable={product.billAvailable}
            boxAvailable={product.boxAvailable}
          />
        </div>

        <Link className="product-title" href={`/products/${product.slug}`}>
          {product.title}
        </Link>

        <div className="price-row">
          <span className="product-price">
            {rupees.format(product.price)}
          </span>
          {product.compareAtPrice && (
            <span className="compare-price">
              {rupees.format(product.compareAtPrice)}
            </span>
          )}
          {product.compareAtPrice !== null && product.compareAtPrice > product.price && (
            <span className="discount-badge">Save {Math.round((1 - product.price / product.compareAtPrice) * 100)}%</span>
          )}
        </div>
        <ProductActions product={product} compact />
        {product.status === 'out_of_stock' && <p className="product-unavailable-note">Currently unavailable</p>}

        {product.sellerName && (
          <p className="product-seller">
            Listed by {product.sellerName}
          </p>
        )}

        <div className="product-card-bottom">
          <span className="product-location">
            <MapPin aria-hidden="true" size={13} />
            {product.location || 'Bengaluru'}
          </span>
          <Link
            href={`/products/${product.slug}`}
            className="card-arrow"
            aria-label={`See details for ${product.title}`}
          >
            <ArrowUpRight aria-hidden="true" size={17} />
          </Link>
        </div>

        {/* {onCompare && (
          <button
            type="button"
            className="button button-light"
            onClick={() => onCompare(product.id)}
            aria-pressed={isSelected}
          >
            {isSelected ? '✓ Added to compare' : '+ Compare'}
          </button>
        )} */}
      </div>
    </article>
  )
}
