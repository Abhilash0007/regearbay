import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowRight, MapPin, MessageCircle, ShieldCheck } from 'lucide-react'
import { ProductGallery } from '@/components/product-gallery'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getActiveProductBySlug } from '@/lib/products'
import { getWhatsAppPhoneNumber } from '@/lib/phone'

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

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
      siteName: 'RE:GEAR',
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

  const phone = getWhatsAppPhoneNumber(product.whatsappNumber || process.env.NEXT_PUBLIC_WHATSAPP_NUMBER)
  const pageUrl = new URL(`/products/${product.slug}`, getPublicOrigin()).toString()
  const message = [
    `Hi! I’m interested in the ${product.title} listed on RE:GEAR.`,
    `Price: ${rupees.format(product.price)}`,
    `Condition: ${product.condition}`,
    `Details: ${product.description}`,
    `Listing: ${pageUrl}`,
  ].filter(Boolean).join('\n')
  const whatsappUrl = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : null

  return (
    <main className="detail-page">
      <SiteHeader isAdminUser={isAdminEmail(session?.user.email)} />
      <div className="detail-shell">
        <Link href="/#catalog" className="detail-back"><ArrowLeft size={16} /> Back to the gear edit</Link>
        <div className="detail-layout">
          <ProductGallery title={product.title} images={product.images} />
          <section className="detail-info" aria-labelledby="product-title">
            <p className="section-kicker">{product.brand} <span className="meta-dot" /> {product.category}</p>
            <h1 id="product-title">{product.title}</h1>
            <div className="detail-price-row"><strong>{rupees.format(product.price)}</strong>{product.compareAtPrice && <span className="compare-price">{rupees.format(product.compareAtPrice)}</span>}</div>
            <div className="detail-badges"><span className="condition-badge-static"><ShieldCheck size={14} /> {product.condition}</span><span className="detail-location"><MapPin size={15} /> {product.location || 'Bengaluru, Karnataka'}</span></div>
            {product.status === 'out_of_stock' && <p className="detail-out-of-stock" role="status">Out of stock · This gadget is currently unavailable.</p>}
            <dl className="detail-facts">
              <div><dt>Condition</dt><dd>{product.condition}</dd></div>
              <div><dt>Item type</dt><dd>{product.ownershipType === 'new' ? 'New' : 'Pre-owned'}</dd></div>
              <div><dt>Original bill</dt><dd>{product.billAvailable ? 'Available' : 'Not available'}</dd></div>
              <div><dt>Original box</dt><dd>{product.boxAvailable ? 'Available' : 'Not available'}</dd></div>
              <div><dt>Category</dt><dd>{product.category}</dd></div>
              <div><dt>Location</dt><dd>{product.location || 'Bengaluru, Karnataka'}</dd></div>
              {product.sellerName && <div><dt>Seller</dt><dd>{product.sellerName}</dd></div>}
            </dl>
            <div className="detail-rule" />
            <h2>About this find</h2><p className="detail-description">{product.description}</p>
            <div className="detail-seller-note"><span><ShieldCheck size={18} /></span><p><strong>Local, direct, uncomplicated.</strong><br />Ask questions, confirm the details and arrange a Bengaluru handover directly.</p></div>
            {product.status === 'out_of_stock' ? null : whatsappUrl ? <a className="button button-whatsapp detail-whatsapp" href={whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} /> Ask about this on WhatsApp <ArrowRight size={17} /></a> : <p className="form-error">WhatsApp contact is not configured yet.</p>}
            {product.status !== 'out_of_stock' && <p className="whatsapp-disclaimer">WhatsApp opens with the listing details and a link to the item photos.</p>}
            <Link className="detail-continue" href="/#catalog">Continue browsing <ArrowRight size={15} /></Link>
          </section>
        </div>
      </div>
      <SiteFooter />
    </main>
  )
}
