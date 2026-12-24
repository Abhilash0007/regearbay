import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowRight, MapPin, MessageCircle, Play, ShieldCheck } from 'lucide-react'
import { ProductGallery } from '@/components/product-gallery'
import { BuyNowCheckout } from '@/components/buy-now-checkout'
import { ProductActions } from '@/components/product-actions'
import { ShareButton } from '@/components/share-button'
import { ProductQuestions } from '@/components/product-questions'
import { DeviceTestingSummary } from '@/components/device-testing-summary'
import { RelatedProducts } from '@/components/related-products'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getActiveProductBySlug, getRelatedProducts } from '@/lib/products'
import { getProductVideoForProduct } from '@/lib/videos'
import { getProductQuestions } from '@/lib/product-questions'
import { getWhatsAppPhoneNumber } from '@/lib/phone'
import { DetailStickyActions } from '@/components/detail-sticky-actions'
import { ProductWhatsAppLink } from '@/components/product-whatsapp-link'
import { RecentlyViewedTracker } from '@/components/recently-viewed-tracker'
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const specificationLabels: Record<string, string[]> = {
  Smartphones: ['Processor', 'RAM', 'Storage', 'Display', 'Camera', 'Battery'],
  Laptops: ['Processor', 'RAM', 'Storage', 'Display', 'Graphics'],
  Cameras: ['Resolution', 'Sensor', 'Lens', 'Video', 'Shutter count'],
  'Action cameras': ['Resolution', 'Video', 'Stabilization', 'Waterproofing', 'Battery'],
  'Gaming consoles': ['Model', 'Storage', 'Resolution', 'Included controllers'],
  Tablets: ['Processor', 'RAM', 'Storage', 'Display', 'Battery'],
  Audio: ['Type', 'Connectivity', 'Battery life', 'Noise cancellation'],
  Drones: ['Camera', 'Video', 'Flight time', 'Range', 'Included accessories'],
  Accessories: ['Compatibility', 'Connectivity', 'Included items'],
  Other: ['Model', 'Compatibility', 'Included items'],
}

// function getPublicOrigin() {
//   return process.env.VERCEL_PROJECT_PRODUCTION_URL
//     ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
//     : process.env.V0_RUNTIME_URL ?? 'http://localhost:3000'
// }
function getPublicOrigin() {
  return 'https://www.regearbay.com'
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  if (getDatabaseConfigurationError()) return { title: 'Marketplace unavailable' }

  const { slug } = await params
  const product = await getActiveProductBySlug(slug)
  if (!product) return { title: 'Listing not found' }

  const pageUrl = new URL(`/products/${product.slug}`, getPublicOrigin()).toString()
  const description = `${rupees.format(product.price)} · ${product.condition}. ${product.description}`
  const image = product.images[0]

  return {
    title: product.title,
    description,
    alternates: { canonical: pageUrl },
    openGraph: {
      type: 'website',
      url: pageUrl,
      siteName: 'regearbay',
      title: product.title,
      description,
      ...(image ? { images: [{ url: image, alt: product.title }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: product.title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  }
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  if (getDatabaseConfigurationError()) return <DatabaseUnavailable />

  const { slug } = await params
  const [product, session] = await Promise.all([getActiveProductBySlug(slug), getCurrentSession()])
  if (!product) notFound()
  const [productVideo, questionData, relatedProducts] = await Promise.all([
    getProductVideoForProduct(product.id),
    getProductQuestions(product.id, session?.user.id ?? null, isAdminEmail(session?.user.email)),
    getRelatedProducts(product.id, product.category),
  ])

  const phone = getWhatsAppPhoneNumber(product.whatsappNumber || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER)
  const pageUrl = new URL(`/products/${product.slug}`, getPublicOrigin()).toString()
  const message = [
    `Hi! I’m interested in the ${product.title} listed on regearbay.`,
    `Price: ${rupees.format(product.price)}`,
    `Condition: ${product.condition}`,
    `Details: ${product.description}`,
    `Listing: ${pageUrl}`,
  ].filter(Boolean).join('\n')
  const whatsappUrl = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : null
  const suppliedSpecifications = product.specifications.map((specification, index) => {
    const separator = specification.indexOf(':')
    return {
      label: separator > 0 ? specification.slice(0, separator).trim() : '',
      value: separator > 0 ? specification.slice(separator + 1).trim() : specification,
    }
  })
  const knownLabels = specificationLabels[product.category] ?? specificationLabels.Other
  const specifications = [
    ...knownLabels.flatMap((label) => {
      const value = suppliedSpecifications.find((item) => item.label.toLowerCase() === label.toLowerCase())?.value
      return value ? [{ label, value }] : []
    }),
    ...suppliedSpecifications.filter((item) =>
      item.value && !knownLabels.some((label) => label.toLowerCase() === item.label.toLowerCase()),
    ),
  ]

  return (
<main className="detail-page">
      <RecentlyViewedTracker productId={product.id} />      <SiteHeader isAdminUser={isAdminEmail(session?.user.email)} />
      <div className="detail-shell">
        <Link href="/#catalog" className="detail-back"><ArrowLeft size={16} /> Back to the gear edit</Link>
        <div className="detail-layout">
          <aside className="detail-gallery-column" aria-label="Product photos">
<ProductGallery
  title={product.title}
  images={product.images}
  images360={product.images360}
/>          </aside>
          <section className="detail-info" aria-labelledby="product-title">
            <p className="section-kicker">{product.brand} <span className="meta-dot" /> {product.category}</p>
            <h1 id="product-title">{product.title}</h1>
            <div className="detail-utility-actions">
              {productVideo && (
                <Link className="detail-video-link" href={`/videos/${productVideo.id}`}>
                  <Play size={14} fill="currentColor" aria-hidden="true" /> Watch product video
                </Link>
              )}
              {product.sellerVerified && (
                <span className="seller-verified-badge">
                  <ShieldCheck size={14} aria-hidden="true" /> Verified seller
                </span>
              )}
              <ShareButton
                className="detail-share-button"
                title={product.title}
                text={`Check out ${product.title} on regearbay`}
                path={`/products/${product.slug}`}
              />
            </div>
            <div className="detail-price-row"><strong>{rupees.format(product.price)}</strong>{product.compareAtPrice && <span className="compare-price">{rupees.format(product.compareAtPrice)}</span>}{product.compareAtPrice !== null && product.compareAtPrice > product.price && <span className="discount-badge">Save {Math.round((1 - product.price / product.compareAtPrice) * 100)}%</span>}</div>
            <div className="detail-badges"><span className="condition-badge-static"><ShieldCheck size={14} /> {product.condition}</span><span className="detail-location"><MapPin size={15} /> {product.location || 'Bengaluru, Karnataka'}</span></div>
            {product.status === 'out_of_stock' && <p className="detail-out-of-stock" role="status">Out of stock · This gadget is currently unavailable.</p>}
            <dl className="detail-facts">
              <div><dt>Item type</dt><dd>{product.ownershipType === 'new' ? 'New' : 'Pre-owned'}</dd></div>
              <div><dt>Original bill</dt><dd>{product.billAvailable ? 'Available' : 'Not available'}</dd></div>
              <div><dt>Original box</dt><dd>{product.boxAvailable ? 'Available' : 'Not available'}</dd></div>
              {product.status === 'active' && <div><dt>In stock</dt><dd>{product.stockCount}</dd></div>}
              {product.sellerName && <div><dt>Seller</dt><dd>{product.sellerName}</dd></div>}
            </dl>
            {specifications.length > 0 && (
              <section className="detail-specifications" aria-labelledby="specifications-title">
                <h2 id="specifications-title">Key specifications</h2>
                <dl>
                  {specifications.map(({ label, value }, index) => (
                    <div key={`${label || 'specification'}-${index}`}>
                      {label && <dt>{label}</dt>}
                      <dd className={label ? undefined : 'specification-unlabeled'}>{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
            <details className="detail-description-disclosure">
              <summary>About this find</summary>
              <p className="detail-description">{product.description}</p>
            </details>
            <ProductActions product={product} />
<div className="detail-seller-note">
  <span><ShieldCheck size={18} /></span>
  <p>
    <strong>Shop online or buy directly from the seller.</strong>
    <br />
    Choose secure online checkout with nationwide shipping, or connect with the seller on WhatsApp to discuss the gadget and arrange an in-person inspection or Bengaluru handover.
  </p>
</div>           {product.status !== 'out_of_stock' && (
  <>
    {product.shippingEnabled ? (
      <div className="detail-purchase-actions">
        <div className="detail-buy-action">
        <BuyNowCheckout
  productId={product.id}
  productTitle={product.title}
  productSlug={product.slug}
  isSignedIn={Boolean(session?.user)}
  email={session?.user.email ?? ''}
  handlingDays={product.handlingDays}
  modal
/>
        </div>

        {whatsappUrl ? (
          <ProductWhatsAppLink
            className="button button-whatsapp detail-whatsapp"
            href={whatsappUrl}
            productId={product.id}
          >
            <MessageCircle size={17} />
            <span>WhatsApp Seller</span>
          </ProductWhatsAppLink>
        ) : (
          <p className="form-error">WhatsApp contact is not configured yet.</p>
        )}
      </div>
    ) : (
      <>
        <p className="shipping-unavailable-note">
          Nationwide shipping is not enabled for this listing. For Bengaluru
          inspection or local collection, contact the seller on WhatsApp.
        </p>
        {whatsappUrl && (
          <div className="detail-purchase-actions detail-whatsapp-only">
            <ProductWhatsAppLink
              className="button button-whatsapp detail-whatsapp"
              href={whatsappUrl}
              productId={product.id}
            >
              <MessageCircle size={17} />
              WhatsApp Seller
              <ArrowRight size={16} />
            </ProductWhatsAppLink>
          </div>
        )}
      </>
    )}

    <p className="whatsapp-disclaimer">
      WhatsApp opens with the listing details and a link to the item photos.
    </p>
  </>
)}
            {product.status !== 'out_of_stock' && !product.shippingEnabled && <p className="shipping-unavailable-note">Nationwide shipping is not enabled for this listing. For Bengaluru inspection or local collection, contact the seller on WhatsApp.</p>}
            {/* {product.status === 'out_of_stock' ? null : whatsappUrl ? <a className="button button-whatsapp detail-whatsapp" href={whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} /> Ask about this on WhatsApp <ArrowRight size={17} /></a> : <p className="form-error">WhatsApp contact is not configured yet.</p>} */}
            {/* {product.status !== 'out_of_stock' && <p className="whatsapp-disclaimer">WhatsApp opens with the listing details and a link to the item photos.</p>} */}
            <Link className="detail-continue" href="/#catalog">Continue browsing <ArrowRight size={15} /></Link>
          </section>
        </div>
        <DeviceTestingSummary results={product.deviceTestResults} />
        <ProductQuestions
          productId={product.id}
          productPath={`/products/${product.slug}`}
          initialQuestions={questionData.questions}
          isSignedIn={Boolean(session?.user)}
          canAnswer={questionData.canAnswer}
        />
        <RelatedProducts products={relatedProducts} />
      </div>
          <DetailStickyActions />

      <SiteFooter />
    </main>
  )
}
