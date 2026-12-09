import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, BadgeCheck, Camera, MapPin, Search, SlidersHorizontal } from 'lucide-react'
import { ProductCard } from '@/components/product-card'
import { ProductPagination } from '@/components/product-pagination'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getActiveProducts } from '@/lib/products'
import { categoryPath, getMarketplaceCategory, marketplaceCategories } from '@/lib/category-pages'
import { getCurrentSession, isAdminEmail } from '@/lib/access'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Buy Used GoPro Cameras in Bangalore',
  description:
    'Explore pre-owned GoPro cameras and action cameras in Bengaluru. Compare available listings, prices and conditions on regearbay.',
  alternates: {
    canonical: '/used-gopro-cameras-bangalore',
  },
  openGraph: {
    title: 'Used GoPro Cameras in Bangalore | regearbay',
    description:
      'Find pre-owned GoPro and action cameras in Bengaluru. Browse local listings and connect directly with sellers.',
    url: 'https://www.regearbay.com/used-gopro-cameras-bangalore',
    type: 'website',
  },
}

const cameraTerms = ['gopro', 'action camera', 'actioncam']

export default async function UsedGoProCamerasPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string; page?: string }>
}) {
  if (getDatabaseConfigurationError()) {
    return <DatabaseUnavailable />
  }

  const [allProducts, params, session] = await Promise.all([getActiveProducts(), searchParams, getCurrentSession()])
  const search = params.q?.trim().slice(0, 100) ?? ''
  const sort = ['newest', 'price-low', 'price-high'].includes(params.sort ?? '') ? params.sort : 'featured'

  const cameras = allProducts.filter((product) => {
    const searchableText =
      `${product.title} ${product.brand} ${product.category} ${product.description}`.toLowerCase()

    return cameraTerms.some((term) => searchableText.includes(term)) &&
      (!search || searchableText.includes(search.toLowerCase()))
  })
  if (sort === 'newest') cameras.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  if (sort === 'price-low') cameras.sort((a, b) => a.price - b.price)
  if (sort === 'price-high') cameras.sort((a, b) => b.price - a.price)
  const pageCount = Math.max(1, Math.ceil(cameras.length / 10))
  const currentPage = Math.min(Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1), pageCount)
  const pageCameras = cameras.slice((currentPage - 1) * 10, currentPage * 10)
  const actionCameras = getMarketplaceCategory('action-cameras')!

  return (
    <main className="gopro-page">
      <SiteHeader isAdminUser={isAdminEmail(session?.user.email)} />

      <section className="gopro-hero">
        <div className="gopro-hero-copy">
          <div className="category-breadcrumb"><Link href="/">Home</Link><span>/</span><Link href={categoryPath(actionCameras)}>Action cameras</Link><span>/</span><span>GoPro</span></div>
          <p className="section-kicker"><Camera size={15} aria-hidden="true" /> BENGALURU ACTION CAMERA MARKETPLACE</p>
          <h1>Adventure-ready.<br /><em>Better priced.</em></h1>
          <p>Find pre-owned GoPro cameras and action gear from local sellers. Compare the condition, included items and price before you reach out.</p>
          <div className="gopro-hero-points">
            <span><BadgeCheck size={16} aria-hidden="true" /> Real local listings</span>
            <span><MapPin size={16} aria-hidden="true" /> Bengaluru sellers</span>
          </div>
          <div className="gopro-hero-actions">
            <a className="button button-dark" href="#gopro-listings">Explore cameras <ArrowRight size={16} /></a>
            <Link className="button button-light" href="/rentals">Rent a GoPro <ArrowRight size={16} /></Link>
          </div>
        </div>
        <div className="gopro-hero-art">
          <img src="/categories/actioncamera.svg" alt="Action camera category illustration" />
          <span>Find your next adventure</span>
        </div>
      </section>

      <nav className="category-shortcuts gopro-shortcuts" aria-label="Browse gadget categories">
        {marketplaceCategories.map((category) => <Link key={category.slug} href={categoryPath(category)} className={category.slug === 'action-cameras' ? 'active' : ''}>{category.name}</Link>)}
      </nav>

      <section className="gopro-listings" id="gopro-listings">
        <div className="gopro-listings-heading">
          <div><p className="section-kicker">LOCAL FINDS, READY TO GO</p><h2>Used GoPro cameras <em>in Bangalore.</em></h2><p>Browse available listings and contact sellers directly for more details.</p></div>
          <span className="gopro-count"><strong>{cameras.length.toString().padStart(2, '0')}</strong> {cameras.length === 1 ? 'camera' : 'cameras'} listed</span>
        </div>

        <form className="gopro-toolbar" action="/used-gopro-cameras-bangalore" method="get" role="search">
          <label className="gopro-search"><Search size={17} aria-hidden="true" /><span className="sr-only">Search GoPro listings</span><input type="search" name="q" maxLength={100} defaultValue={search} placeholder="Search GoPro models and details" /><button type="submit">Search</button></label>
          <label className="gopro-sort"><SlidersHorizontal size={16} aria-hidden="true" /><span className="sr-only">Sort camera listings</span><select name="sort" defaultValue={sort}><option value="featured">Featured first</option><option value="newest">Recently added</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select><button type="submit">Apply</button></label>
        </form>

        {cameras.length > 0 ? (
          <div className="product-grid">
            {pageCameras.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="empty-catalog">
            <div className="empty-icon">
              <Camera size={25} aria-hidden="true" />
            </div>

            <p className="section-kicker">
              {search ? 'NO MATCHES FOUND' : 'ACTION CAMERA LISTINGS COMING SOON'}
            </p>

            <h2>{search ? 'No cameras match that search.' : 'No GoPro cameras listed just yet.'}</h2>

            <p>
              {search ? 'Try another model or clear your search to see all available action cameras.' : 'Check back soon for pre-owned GoPro and action cameras available in Bengaluru.'}
            </p>

            {search
              ? <Link href="/used-gopro-cameras-bangalore" className="button button-light">Clear search <ArrowRight size={16} /></Link>
              : <Link href="/sell" className="button button-dark">List your camera <ArrowRight size={16} /></Link>}
          </div>
        )}
        {cameras.length > 0 && <ProductPagination currentPage={currentPage} itemCount={cameras.length} basePath="/used-gopro-cameras-bangalore" query={{ ...(search ? { q: search } : {}), ...(sort !== 'featured' ? { sort } : {}) }} />}
      </section>

      <section className="value-section gopro-value-section">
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
            List your pre-owned GoPro or action camera on regearbay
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
