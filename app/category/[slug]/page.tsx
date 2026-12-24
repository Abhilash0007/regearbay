import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, BadgeCheck, MapPin, Search } from 'lucide-react'
import { notFound } from 'next/navigation'
import { ProductCard } from '@/components/product-card'
import { ProductPagination } from '@/components/product-pagination'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { categoryPath, getMarketplaceCategory, marketplaceCategories, matchesMarketplaceCategory } from '@/lib/category-pages'
import { getActiveProducts } from '@/lib/products'
import { getCurrentSession, isAdminEmail } from '@/lib/access'

export const dynamic = 'force-dynamic'

type CategoryPageProps = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ page?: string }>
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

function getCategoryCopy(categoryName: string) {
  const name = categoryName.toLowerCase()

  if (name.includes('smartphone') || name.includes('phone')) {
    return {
      label: 'SMARTPHONE COLLECTION',
      title: 'Upgrade smarter.',
      accent: 'Stay connected.',
      description: 'Discover quality pre-owned smartphones at prices that make sense. Compare brands, conditions and features before choosing your next phone.',
      eyebrow: 'SMARTER PHONE UPGRADES START HERE',
      collection: 'Find your next',
      collectionAccent: 'smartphone.',
      trustHeading: 'A smarter way to',
      trustAccent: 'upgrade.',
      trustTitle1: 'Choose with confidence',
      trustText1: 'Compare phone condition, storage, features, bill and box availability before buying.',
      trustTitle2: 'Discover better value',
      trustText2: 'Explore pre-owned smartphones from sellers across Bengaluru.',
      trustTitle3: 'Buy your way',
      trustText3: 'Choose online checkout with shipping where available, or arrange a direct seller conversation.',
    }
  }

  if (name.includes('camera')) {
    return {
      label: 'CAMERA COLLECTION',
      title: 'Capture more.',
      accent: 'Spend smarter.',
      description: 'Explore pre-owned cameras and photography gear. Find the right equipment for your next shot without overspending.',
      eyebrow: 'FIND YOUR NEXT CREATIVE COMPANION',
      collection: 'Discover the latest',
      collectionAccent: 'camera finds.',
      trustHeading: 'Create more.',
      trustAccent: 'Spend less.',
      trustTitle1: 'Know your camera',
      trustText1: 'Review product photos, condition, included accessories, bill and box details.',
      trustTitle2: 'Shop photography gear locally',
      trustText2: 'Discover cameras from sellers around Bengaluru and connect directly when needed.',
      trustTitle3: 'Buy your way',
      trustText3: 'Choose online checkout with shipping where available, or arrange a direct seller conversation.',
    }
  }

  if (name.includes('gaming') || name.includes('console')) {
    return {
      label: 'GAMING COLLECTION',
      title: 'Play more.',
      accent: 'Pay smarter.',
      description: 'Discover pre-owned gaming consoles and gaming gear. Find your next gaming experience at a better price.',
      eyebrow: 'YOUR NEXT GAMING EXPERIENCE STARTS HERE',
      collection: 'Explore the latest',
      collectionAccent: 'gaming gear.',
      trustHeading: 'Level up.',
      trustAccent: 'Spend wisely.',
      trustTitle1: 'Check before you play',
      trustText1: 'Review console condition, photos, included accessories and seller details.',
      trustTitle2: 'Find local gaming deals',
      trustText2: 'Discover gaming consoles from sellers around Bengaluru.',
      trustTitle3: 'Choose how to buy',
      trustText3: 'Use online checkout with shipping where available, or connect directly with the seller.',
    }
  }

  if (name.includes('laptop')) {
    return {
      label: 'LAPTOP COLLECTION',
      title: 'Work smarter.',
      accent: 'Spend less.',
      description: 'Explore quality pre-owned laptops for work, study and everyday productivity. Compare your options and find better value.',
      eyebrow: 'BETTER TECH FOR YOUR EVERYDAY WORK',
      collection: 'Explore the latest',
      collectionAccent: 'laptops.',
      trustHeading: 'Get more done.',
      trustAccent: 'Spend smarter.',
      trustTitle1: 'Know what you are buying',
      trustText1: 'Review product condition, specifications, photos and available accessories.',
      trustTitle2: 'Find local value',
      trustText2: 'Discover laptops listed by sellers across Bengaluru.',
      trustTitle3: 'Flexible buying',
      trustText3: 'Choose online checkout with shipping where available, or arrange a direct seller conversation.',
    }
  }

  if (name.includes('tablet')) {
    return {
      label: 'TABLET COLLECTION',
      title: 'Create anywhere.',
      accent: 'Spend smarter.',
      description: 'Find pre-owned tablets for entertainment, learning, creativity and productivity at better prices.',
      eyebrow: 'FIND YOUR EVERYDAY DIGITAL COMPANION',
      collection: 'Discover the latest',
      collectionAccent: 'tablets.',
      trustHeading: 'More possibilities.',
      trustAccent: 'Better value.',
      trustTitle1: 'Compare your options',
      trustText1: 'Review condition, specifications, photos and included accessories.',
      trustTitle2: 'Explore local listings',
      trustText2: 'Discover tablets available from sellers around Bengaluru.',
      trustTitle3: 'Buy with flexibility',
      trustText3: 'Choose online checkout with shipping where available, or connect directly with the seller.',
    }
  }

  if (name.includes('accessor')) {
    return {
      label: 'ACCESSORIES COLLECTION',
      title: 'Complete your setup.',
      accent: 'Spend less.',
      description: 'Explore pre-owned gadget accessories and useful tech essentials at smarter prices.',
      eyebrow: 'THE LITTLE THINGS THAT MAKE TECH BETTER',
      collection: 'Find your next',
      collectionAccent: 'tech essential.',
      trustHeading: 'Better setups.',
      trustAccent: 'Better value.',
      trustTitle1: 'Check the details',
      trustText1: 'Review photos, condition and included items before making your choice.',
      trustTitle2: 'Shop locally',
      trustText2: 'Discover accessories from sellers around Bengaluru.',
      trustTitle3: 'Buy your way',
      trustText3: 'Choose online checkout with shipping where available, or arrange a direct seller conversation.',
    }
  }

  return {
    label: `${categoryName.toUpperCase()} COLLECTION`,
    title: 'Discover better tech.',
    accent: 'Spend smarter.',
    description: categoryName
      ? `Explore quality pre-owned ${categoryName.toLowerCase()} at smarter prices. Compare listings and find the right gadget for you.`
      : 'Explore quality pre-owned gadgets at smarter prices.',
    eyebrow: `EXPLORE OUR ${categoryName.toUpperCase()} COLLECTION`,
    collection: 'Discover the latest',
    collectionAccent: 'finds.',
    trustHeading: 'Better tech.',
    trustAccent: 'Better value.',
    trustTitle1: 'Know your gear',
    trustText1: 'Review product photos, condition and available details before buying.',
    trustTitle2: 'Shop locally',
    trustText2: 'Discover gadgets from sellers around Bengaluru.',
    trustTitle3: 'Buy your way',
    trustText3: 'Choose online checkout with shipping where available, or connect directly with the seller.',
  }
}

export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams])
  const category = getMarketplaceCategory(slug)
  if (!category) notFound()
    const copy = getCategoryCopy(category.name)
  if (getDatabaseConfigurationError()) return <DatabaseUnavailable />

  const [allProducts, session] = await Promise.all([getActiveProducts(), getCurrentSession()])
  const products = allProducts.filter((product) => matchesMarketplaceCategory(product, category))
  const pageCount = Math.max(1, Math.ceil(products.length / 10))
  const currentPage = Math.min(Math.max(1, Number.parseInt(query.page ?? '1', 10) || 1), pageCount)
  const pageProducts = products.slice((currentPage - 1) * 10, currentPage * 10)


return (
  <main className="acx-page">
    <SiteHeader isAdminUser={isAdminEmail(session?.user.email)} />

    {/* Premium cinematic hero */}
    <section className="acx-hero">
      <div className="acx-hero-background">
        <img
          src={category.image}
          alt={`${category.name} collection`}
        />
      </div>

      <div className="acx-hero-overlay" />

      <div className="acx-hero-content">
        <div className="acx-breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <span>{category.name}</span>
        </div>

      <div className="acx-hero-label">
  <span className="acx-live-dot" />
  {copy.label}
</div>

<h1>
  {copy.title}
  <br />
  <em>{copy.accent}</em>
</h1>

<p className="acx-hero-description">
  {copy.description}
</p>

        <div className="acx-hero-buttons">
          <a href="#category-listings" className="acx-primary-button">
            Explore the collection
            <ArrowRight size={17} />
          </a>
          <span className="acx-location">
            <MapPin size={15} />
            Bengaluru, India
          </span>
        </div>

        <div className="acx-hero-bottom">
          <span>BETTER TECH.</span>
          <span className="acx-hero-bottom-line" />
          <span>BETTER VALUE.</span>
        </div>
      </div>

      <div className="acx-hero-index">
        <span>01</span>
        <span />
        <span>REGEARBAY COLLECTION</span>
      </div>
    </section>

    {/* Category navigation */}
    <nav className="acx-category-nav" aria-label="Browse categories">
      <div className="acx-category-nav-inner">
        <span className="acx-nav-label">EXPLORE</span>

        <div className="acx-category-links">
          {marketplaceCategories.map((item) => (
            <Link
              key={item.slug}
              href={categoryPath(item)}
              className={item.slug === category.slug ? 'active' : ''}
              aria-current={item.slug === category.slug ? 'page' : undefined}
            >
              {item.name}
              {item.slug === category.slug && (
                <span className="acx-nav-active-dot" />
              )}
            </Link>
          ))}
        </div>
      </div>
    </nav>

 

    {/* Product collection */}
    <section className="acx-collection" id="category-listings">
      <div className="acx-collection-heading">
        <div>
          <p className="acx-eyebrow">CURATED FOR YOUR NEXT ADVENTURE</p>
          <h2>
            The latest <em>finds.</em>
          </h2>
        </div>

        <div className="acx-collection-meta">
          <span className="acx-collection-count">
            {products.length.toString().padStart(2, '0')}
          </span>
          <span>
            {products.length === 1 ? 'PRODUCT' : 'PRODUCTS'}
            <br />
            AVAILABLE NOW
          </span>
        </div>
      </div>

      {products.length ? (
        <>
          <div className="acx-product-grid">
            {pageProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          <div className="acx-pagination">
            <ProductPagination
              currentPage={currentPage}
              itemCount={products.length}
              basePath={categoryPath(category)}
            />
          </div>
        </>
      ) : (
        <div className="acx-empty">
          <div className="acx-empty-icon">
            <Search size={25} />
          </div>
          <p className="acx-eyebrow">THE NEXT FIND IS COMING</p>
          <h3>Nothing here. For now.</h3>
          <p>
            Local sellers are getting ready to add new gear.
            Check back soon or explore another collection.
          </p>
          <Link href="/#categories" className="acx-primary-button">
            Explore all categories
            <ArrowRight size={17} />
          </Link>
        </div>
      )}
    </section>

    {/* Premium trust section */}
    <section className="acx-trust">
      <div className="acx-trust-heading">
        <p className="acx-eyebrow">THE REGEARBAY DIFFERENCE</p>
        <h2>
          More adventure.
          <br />
          <em>Less compromise.</em>
        </h2>
      </div>

      <div className="acx-trust-grid">
        <article>
          <span className="acx-trust-number">01</span>
          <BadgeCheck size={23} />
          <h3>Know your gear</h3>
          <p>
            Review product photos, condition, bill and box
            details before making your choice.
          </p>
        </article>

        <article>
          <span className="acx-trust-number">02</span>
          <MapPin size={23} />
          <h3>Shop locally</h3>
          <p>
            Discover gadgets from sellers around Bengaluru
            and connect directly when you need to.
          </p>
        </article>

        <article>
          <span className="acx-trust-number">03</span>
          <ArrowRight size={23} />
          <h3>Buy your way</h3>
          <p>
            Choose online checkout with shipping where available,
            or arrange a direct seller conversation.
          </p>
        </article>
      </div>
    </section>

    <SiteFooter />
  </main>
)

}
