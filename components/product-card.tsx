
import Link from 'next/link'
import { BadgeCheck, MapPin, ArrowUpRight } from 'lucide-react'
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
  const ageSinceListed =
    Date.now() - new Date(product.createdAt).getTime()

  const recentlyAdded =
    ageSinceListed >= 0 &&
    ageSinceListed < 2 * 24 * 60 * 60 * 1000

  const discount =
    product.compareAtPrice !== null &&
    product.compareAtPrice > product.price
      ? Math.round(
          (1 - product.price / product.compareAtPrice) * 100,
        )
      : 0

  return (
    <article className="product-card rg-product-card">
      <div className="rgpc-media">
        <Link
          className="rgpc-image-link"
          href={`/products/${product.slug}`}
          aria-label={`View ${product.title}`}
        >
          <div className="rgpc-image-wrap">
            <img
              className="rgpc-image"
              src={product.images[0] || '/camera-hero.png'}
              alt={product.title}
              loading="lazy"
            />
          </div>
        </Link>

        <div className="rgpc-top-badges">
          {product.isFeatured && (
            <span className="rgpc-featured">
              FEATURED
            </span>
          )}

          {product.status === 'out_of_stock' && (
            <span className="rgpc-stock">
              SOLD OUT
            </span>
          )}

          {!product.isFeatured && recentlyAdded && (
            <span className="rgpc-new">
              JUST LISTED
            </span>
          )}
        </div>

        <div className="rgpc-condition">
          <BadgeCheck size={13} aria-hidden="true" />
          <span>{product.condition}</span>
        </div>

        {/* <div className="rgpc-info">
          <ProductConditionInfo
            ownershipType={product.ownershipType}
            condition={product.condition}
            billAvailable={product.billAvailable}
            boxAvailable={product.boxAvailable}
          />
        </div> */}
      </div>

      <div className="rgpc-content">
        <div className="rgpc-meta">
          <span>{product.brand}</span>
          <span className="rgpc-meta-dot" />
          <span>{product.category}</span>
        </div>

        <Link
          className="rgpc-title"
          href={`/products/${product.slug}`}
        >
          {product.title}
        </Link>

        <div className="rgpc-price-area">
          <div className="rgpc-price-line">
            <span className="rgpc-price">
              {rupees.format(product.price)}
            </span>

            {product.compareAtPrice !== null &&
              product.compareAtPrice > product.price && (
                <span className="rgpc-old-price">
                  {rupees.format(product.compareAtPrice)}
                </span>
              )}
          </div>

          {discount > 0 && (
            <span className="rgpc-discount">
              {discount}% OFF
            </span>
          )}
        </div>

        <ProductActions product={product} compact />

        {product.status === 'out_of_stock' && (
          <p className="product-unavailable-note">
            Currently unavailable
          </p>
        )}

        {product.sellerName && (
          <p className="rgpc-seller">
            Seller: {product.sellerName}
          </p>
        )}

        <div className="rgpc-footer">
          <span className="rgpc-location">
            <MapPin size={13} aria-hidden="true" />
            <span>{product.location || 'Bengaluru'}</span>
          </span>

          <Link
            href={`/products/${product.slug}`}
            className="rgpc-details"
            aria-label={`See details for ${product.title}`}
          >
            Details
            <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
    </article>
  )
}
