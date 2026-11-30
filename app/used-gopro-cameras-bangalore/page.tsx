import type { Metadata } from 'next'
import Link from 'next/link'
import { Camera, ArrowRight, MapPin } from 'lucide-react'
import { ProductCard } from '@/components/product-card'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getActiveProducts } from '@/lib/products'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Buy Used GoPro Cameras in Bangalore | RE:GEAR',
  description:
    'Explore pre-owned GoPro cameras and action cameras in Bengaluru. Compare available listings, prices and conditions on RE:GEAR.',
  alternates: {
    canonical: '/used-gopro-cameras-bangalore',
  },
  openGraph: {
    title: 'Used GoPro Cameras in Bangalore | RE:GEAR',
    description:
      'Find pre-owned GoPro and action cameras in Bengaluru. Browse local listings and connect directly with sellers.',
    url: 'https://www.regearbay.com/used-gopro-cameras-bangalore',
    type: 'website',
  },
}

const cameraTerms = ['gopro', 'action camera', 'actioncam']

export default async function UsedGoProCamerasPage() {
  if (getDatabaseConfigurationError()) {
    return <DatabaseUnavailable />
  }

  const allProducts = await getActiveProducts()

  const cameras = allProducts.filter((product) => {
    const searchableText =
      `${product.title} ${product.brand} ${product.category}`.toLowerCase()

    return cameraTerms.some((term) => searchableText.includes(term))
  })

  return (
    <main>
      <SiteHeader />

      <section className="catalog-section">
        <div className="section-heading">
          <div>
            <p className="section-kicker">
              <Camera size={15} aria-hidden="true" />
              BENGALURU ACTION CAMERA MARKETPLACE
            </p>

            <h1>
              Buy Used GoPro Cameras in <em>Bangalore.</em>
            </h1>

            <p className="section-description">
              Looking for a GoPro or an action camera in Bengaluru?
              Explore pre-owned GoPro cameras, compare available listings
              and connect directly with local sellers on RE:GEAR.
            </p>
          </div>

          <span className="item-count">
            {cameras.length.toString().padStart(2, '0')}{' '}
            {cameras.length === 1 ? 'camera' : 'cameras'}
          </span>
        </div>

        {cameras.length > 0 ? (
          <div className="product-grid">
            {cameras.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="empty-catalog">
            <div className="empty-icon">
              <Camera size={25} aria-hidden="true" />
            </div>

            <p className="section-kicker">
              ACTION CAMERA LISTINGS COMING SOON
            </p>

            <h2>No GoPro cameras listed just yet.</h2>

            <p>
              Check back soon for pre-owned GoPro and action cameras
              available in Bengaluru.
            </p>

            <Link href="/sell" className="button button-dark">
              List your camera <ArrowRight size={16} />
            </Link>
          </div>
        )}
      </section>

      <section className="value-section">
        <div className="value-heading">
          <p className="section-kicker">CAPTURE MORE. SPEND SMARTER.</p>
          <h2>
            Your next adventure.
            <br />
            <em>Better value.</em>
          </h2>
          <p>
            Explore pre-owned action cameras and find gear that fits
            your next adventure.
          </p>
        </div>

        <div className="value-grid">
          <article>
            <span><Camera aria-hidden="true" /></span>
            <h3>Explore GoPro cameras</h3>
            <p>Browse available GoPro and action camera listings.</p>
          </article>

          <article>
            <span><MapPin aria-hidden="true" /></span>
            <h3>Shop locally</h3>
            <p>Discover camera listings from sellers in Bengaluru.</p>
          </article>

          <article>
            <span><ArrowRight aria-hidden="true" /></span>
            <h3>Connect directly</h3>
            <p>Contact sellers to ask questions and discuss a deal.</p>
          </article>
        </div>
      </section>

      <section className="sell-banner">
        <div>
          <p className="section-kicker">HAVE AN ACTION CAMERA TO SELL?</p>
          <h2>
            Give your camera
            <br />
            <em>a new adventure.</em>
          </h2>
          <p>
            List your pre-owned GoPro or action camera on RE:GEAR
            and connect with interested buyers in Bengaluru.
          </p>
        </div>

        <Link className="button button-dark" href="/sell">
          Sell your camera <ArrowRight size={17} />
        </Link>
      </section>

      <SiteFooter />
    </main>
  )
}
