import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, BadgeCheck, MapPin, Search } from 'lucide-react'
import { notFound } from 'next/navigation'
import { ProductCard } from '@/components/product-card'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { categoryPath, getMarketplaceCategory, marketplaceCategories, matchesMarketplaceCategory } from '@/lib/category-pages'
import { getActiveProducts } from '@/lib/products'

export const dynamic = 'force-dynamic'

type CategoryPageProps = {
  params: Promise<{ slug: string }>
}

export function generateStaticParams() {
  return marketplaceCategories.map(({ slug }) => ({ slug }))
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params
  const category = getMarketplaceCategory(slug)
  if (!category) return { title: 'Category not found' }

  return {
    title: `Buy Used ${category.name} in Bangalore`,
    description: category.description,
    alternates: { canonical: categoryPath(category) },
  }
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params
  const category = getMarketplaceCategory(slug)
  if (!category) notFound()
  if (getDatabaseConfigurationError()) return <DatabaseUnavailable />

  const allProducts = await getActiveProducts()
  const products = allProducts.filter((product) => matchesMarketplaceCategory(product, category))

  return (
    <main className="category-page">
      <SiteHeader />

      <section className="category-hero">
        <div className="category-hero-copy">
          <div className="category-breadcrumb">
            <Link href="/">Home</Link><span>/</span><span>{category.name}</span>
          </div>
          <p className="section-kicker"><BadgeCheck size={15} aria-hidden="true" /> THE RE:GEAR EDIT · BENGALURU</p>
          <h1>Shop {category.name.toLowerCase()} in <em>Bangalore.</em></h1>
          <p>{category.description} Every listing includes clear photos and practical condition details, so you can shop with more confidence.</p>
          <div className="category-hero-actions">
            <a className="button button-dark" href="#category-listings">Explore {category.name} <ArrowRight size={16} /></a>
            <span><MapPin size={15} aria-hidden="true" /> Local finds across Bengaluru</span>
          </div>
        </div>
        <div className="category-hero-image">
          <img src={category.image} alt={`${category.name} available on RE:GEAR`} />
          <span>Better tech. Better value.</span>
        </div>
      </section>

      <nav className="category-shortcuts" aria-label="Browse other categories">
        {marketplaceCategories.map((item) => (
          <Link
            key={item.slug}
            href={categoryPath(item)}
            className={item.slug === category.slug ? 'active' : ''}
            aria-current={item.slug === category.slug ? 'page' : undefined}
          >
            {item.name}
          </Link>
        ))}
      </nav>

      <section className="category-results" id="category-listings">
        <div className="category-results-heading">
          <div>
            <p className="section-kicker">LOCAL LISTINGS, CLEAR DETAILS</p>
            <h2>{category.name} <em>for you.</em></h2>
            <p>Compare real listings from local sellers and find the right fit.</p>
          </div>
          <span className="category-results-count">{products.length} {products.length === 1 ? 'listing' : 'listings'}</span>
        </div>

        {products.length ? (
          <div className="product-grid">
            {products.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        ) : (
          <div className="category-empty">
            <div className="empty-icon"><Search size={23} aria-hidden="true" /></div>
            <p className="section-kicker">NEW FINDS ARE ON THE WAY</p>
            <h3>No {category.name.toLowerCase()} listed just yet.</h3>
            <p>Check back soon, or explore another category while local sellers add new finds.</p>
            <Link className="button button-dark" href="/#categories">Browse all categories <ArrowRight size={16} /></Link>
          </div>
        )}
      </section>

      <section className="category-trust">
        <div><BadgeCheck aria-hidden="true" /><strong>Know what you’re buying</strong><span>Review condition, bill and box details on each listing.</span></div>
        <div><MapPin aria-hidden="true" /><strong>Shop around Bengaluru</strong><span>Find local gadgets and connect directly with sellers.</span></div>
        <div><ArrowRight aria-hidden="true" /><strong>Find a smarter value</strong><span>Compare available listings and choose what works for you.</span></div>
      </section>

      <SiteFooter />
    </main>
  )
}
