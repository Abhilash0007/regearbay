'use client'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  Camera,
  Check,
  ChevronDown,
  CircleDollarSign,
  Gamepad2,
  Headphones,
  Laptop,
  MapPin,
  MessagesSquare,
  Search,
  ShieldCheck,
  Smartphone,
  Tablet,
  Zap,
} from 'lucide-react'
import Link from 'next/link'
import { categoryPath, marketplaceCategories, matchesMarketplaceCategory } from '@/lib/category-pages'
import { ProductCard } from '@/components/product-card'
import { ProductPagination } from '@/components/product-pagination'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import type { ProductView } from '@/lib/products'

const categoryIcons = {
  Smartphones: Smartphone,
  Laptops: Laptop,
  Cameras: Camera,
  'Action cameras': Camera,
  'Gaming consoles': Gamepad2,
  Tablets: Tablet,
  Audio: Headphones,
  Drones: Camera,
  Accessories: Headphones,
  Other: Zap,
}

function ProductShelf({
  title,
  subtitle,
  products,
  compareIds,
  onCompare,
}: {
  title: string
  subtitle: string
  products: ProductView[]
  compareIds: string[]
  onCompare: (id: string) => void
}) {
  if (!products.length) return null

  return (
    <section className="product-shelf">
      <div className="product-shelf-heading">
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        <div className="product-shelf-heading-actions">
          <span>{products.length} items</span>
          <div className="product-shelf-controls">
            <button
              type="button"
              aria-label={`Previous ${title} products`}
              onClick={(event) => {
                event.currentTarget.closest('.product-shelf')
                  ?.querySelector('.product-shelf-track')
                  ?.scrollBy({ left: -500, behavior: 'smooth' })
              }}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              aria-label={`Next ${title} products`}
              onClick={(event) => {
                event.currentTarget.closest('.product-shelf')
                  ?.querySelector('.product-shelf-track')
                  ?.scrollBy({ left: 500, behavior: 'smooth' })
              }}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>

      <div className="product-shelf-track">
        {products.map((product) => (
          <div className="product-shelf-card" key={product.id}>
            <ProductCard
              product={product}
              isSelected={compareIds.includes(product.id)}
              onCompare={onCompare}
            />
          </div>
        ))}
      </div>
    </section>
  )
}

export function Storefront({ products, isAdminUser }: { products: ProductView[]; isAdminUser: boolean }) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All gadgets')
  const [sort, setSort] = useState('featured')
  const [compareIds, setCompareIds] = useState<string[]>([])
  const [currentPage, setCurrentPage] = useState(1)

  function toggleCompare(id: string) {
    setCompareIds((current) => {
      if (current.includes(id)) {
        return current.filter((item) => item !== id)
      }

      if (current.length >= 3) {
        return current
      }

      return [...current, id]
    })
  }

  useEffect(() => {
    setSearch(new URLSearchParams(window.location.search).get('q') ?? '')
  }, [])

  const visibleProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    const selectedCategory = marketplaceCategories.find((item) => item.name === category)
    const filtered = products.filter((product) => {
      const matchesSelectedCategory = !selectedCategory || matchesMarketplaceCategory(product, selectedCategory)
      const matchesSearch = !normalizedSearch || `${product.title} ${product.brand} ${product.category} ${product.description}`.toLowerCase().includes(normalizedSearch)
      return matchesSelectedCategory && matchesSearch
    })
    if (sort === 'price-low') filtered.sort((a, b) => a.price - b.price)
    if (sort === 'price-high') filtered.sort((a, b) => b.price - a.price)
    if (sort === 'newest') filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    return filtered
  }, [category, products, search, sort])
  const recentlyAdded = useMemo(
    () =>
      products
        .filter((product) => {
          const age = Date.now() - product.createdAt.getTime()
          return product.status === 'active' && product.stockCount > 0 && age >= 0 && age <= 2 * 24 * 60 * 60 * 1000
        })
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, 8),
    [products]
  )

  const bestDeals = useMemo(
    () =>
      products
        .filter((product) => product.status === 'active' && product.stockCount > 0 && product.compareAtPrice !== null && product.compareAtPrice > product.price)
        .sort((a, b) => {
          const aDiscount = (a.compareAtPrice! - a.price) / a.compareAtPrice!
          const bDiscount = (b.compareAtPrice! - b.price) / b.compareAtPrice!
          return bDiscount - aDiscount
        })
        .slice(0, 8),
    [products]
  )

  useEffect(() => {
    setCurrentPage(1)
  }, [category, search, sort])

  const pageProducts = visibleProducts.slice((currentPage - 1) * 10, currentPage * 10)
  function handleHeroSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })
  }

const heroSlides = [
  {
    tag: "BENGALURU'S TECH MARKETPLACE",
    title: 'Find your next favourite gadget.',
    description:
      'Shop pre-owned smartphones, laptops, cameras and more. Better tech at better value on regearbay.',
    image: 'https://t4.ftcdn.net/jpg/04/14/22/55/360_F_414225555_k4FE9n2fjaBen0QlOW1kSjaQBWfjfCjF.jpg',
    imageAlt: 'Smartphones, laptops and pre-owned gadgets',
    // button: 'Explore gadgets',
    href: '#catalog',
    type: 'marketplace',
  },
  {
    tag: 'READY FOR YOUR NEXT ADVENTURE?',
    title: 'GoPro adventures. Without buying one.',
    description:
      'Rent a GoPro camera for your next trip, weekend getaway or creative project.',
image: 'https://static.gopro.com/assets/blta2b8522e5372af40/blt4ade773b5e566703/650aeba68a15ce7322d992d1/04_CAMERAS-BACKGROUND-DESKTOP-v2.png',
    imageAlt: 'GoPro action camera ready for an adventure',
    button: 'Explore GoPro rentals',
    href: '/rentals',
    type: 'gopro',
  },
  {
    tag: 'UPGRADE YOUR TECH SETUP',
    title: 'More gaming. Smarter spending.',
    description:
      'Discover pre-owned gaming consoles, laptops and accessories from Bengaluru sellers.',
image: 'https://www.rockstargames.com/VI/_next/static/media/Jason_and_Lucia_Robbery_ultrawide.0myxdwh7wkbwy.jpg',    imageAlt: 'Gaming console and gaming accessories',
    button: 'Explore gaming gadgets',
    href: '#catalog',
    type: 'gaming',
  },
]

const [activeHero, setActiveHero] = useState(0)

useEffect(() => {
  const timer = window.setInterval(() => {
    setActiveHero((current) => (current + 1) % heroSlides.length)
  }, 5000)

  return () => window.clearInterval(timer)
}, [])

const slide = heroSlides[activeHero]
  return (
    
    <main>
      <SiteHeader isAdminUser={isAdminUser} />

    
<section className="rg-home-carousel">
  <div className="rg-home-carousel-image" key={`image-${activeHero}`}>
    <img src={slide.image} alt={slide.imageAlt} />
  </div>

  <div className="rg-home-carousel-shade" />

  <div className="rg-home-carousel-content" key={`content-${activeHero}`}>
    <div className="rg-home-carousel-kicker">
      <span className="rg-home-carousel-dot" />
      {slide.tag}
    </div>

    <h1>{slide.title}</h1>

    <p className="rg-home-carousel-description">
      {slide.description}
    </p>

    {/* {slide.type === 'marketplace' && (
      <form
        className="rg-home-carousel-search"
        role="search"
        onSubmit={handleHeroSearch}
      > */}
        {/* <Search aria-hidden="true" size={18} /> */}

        {/* <label className="sr-only" htmlFor="hero-search-input">
          Search gadgets
        </label> */}

        {/* <input
          id="hero-search-input"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search iPhones, MacBooks, GoPros..."
        /> */}

        {/* <button type="submit">
          Search <ArrowRight size={16} />
        </button> */}
      {/* </form>
    )} */}

    <div className="rg-home-carousel-actions">
      <Link className="rg-home-carousel-primary" href={slide.href}>
        {slide.button}
        <ArrowRight size={16} />
      </Link>

      {slide.type === 'marketplace' && (
        <Link className="rg-home-carousel-secondary" href="/sell">
          Sell your gadget
        </Link>
      )}

      {slide.type === 'gopro' && (
        <Link className="rg-home-carousel-secondary" href="/#catalog">
          Shop gadgets
        </Link>
      )}

      {slide.type === 'gaming' && (
        <Link className="rg-home-carousel-secondary" href="/sell">
          Sell your gadget
        </Link>
      )}
    </div>
  </div>

  <div className="rg-home-carousel-footer">
    <div className="rg-home-carousel-trust">
      <span><BadgeCheck size={14} /> Real listings</span>
      <span><MapPin size={14} /> Bengaluru</span>
      <span><MessagesSquare size={14} /> Direct seller deals</span>
    </div>

    <div className="rg-home-carousel-controls">
      <span className="rg-home-carousel-count">
        0{activeHero + 1} <span>/ 03</span>
      </span>

      <div className="rg-home-carousel-dots">
        {heroSlides.map((item, index) => (
          <button
            key={item.type}
            type="button"
            aria-label={`Show banner ${index + 1}`}
            aria-current={activeHero === index ? 'true' : undefined}
            className={activeHero === index ? 'active' : ''}
            onClick={() => setActiveHero(index)}
          />
        ))}
      </div>

      <button
        type="button"
        className="rg-home-carousel-arrow"
        aria-label="Previous banner"
        onClick={() =>
          setActiveHero((current) =>
            (current - 1 + heroSlides.length) % heroSlides.length
          )
        }
      >
        <ChevronLeft size={17} />
      </button>

      <button
        type="button"
        className="rg-home-carousel-arrow"
        aria-label="Next banner"
        onClick={() => setActiveHero((current) => (current + 1) % heroSlides.length)}
      >
        <ChevronRight size={17} />
      </button>
    </div>
  </div>
</section>

{/* <section className="hero-section rg-banner">
  <div className="rg-banner-image" key={`image-${activeHero}`}>
    <img src={slide.image} alt={slide.imageAlt} />
  </div>

  <div className="rg-banner-overlay" />

  <div className="rg-banner-content" key={`content-${activeHero}`}>
    <div className="rg-banner-kicker">
      <span className="eyebrow-dot" />
      {slide.tag}
    </div>

    <h1>{slide.title}</h1>

    <p className="rg-banner-description">
      {slide.description}
    </p>

    {slide.type === 'marketplace' && (
      <form className="hero-search" role="search" onSubmit={handleHeroSearch}>
        <Search aria-hidden="true" size={18} />

        <label className="sr-only" htmlFor="hero-search-input">
          Search gadgets
        </label>

        <input
          id="hero-search-input"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search iPhones, MacBooks, GoPros..."
        />

        <button type="submit" className="button button-dark">
          Search <ArrowRight aria-hidden="true" size={16} />
        </button>
      </form>
    )}

    <div className="rg-banner-actions">
      <Link className="rg-banner-primary" href={slide.href}>
        {slide.button}
        <ArrowRight size={16} />
      </Link>

      {slide.type === 'marketplace' && (
        <Link className="rg-banner-secondary" href="/sell">
          Sell your gadget
        </Link>
      )}

      {slide.type === 'gopro' && (
        <Link className="rg-banner-secondary" href="/#catalog">
          Shop gadgets
        </Link>
      )}

      {slide.type === 'gaming' && (
        <Link className="rg-banner-secondary" href="/sell">
          Sell your gadget
        </Link>
      )}
    </div>
  </div>

  <div className="rg-banner-bottom">
    <div className="rg-banner-trust">
      <span><BadgeCheck size={14} /> Real listings</span>
      <span><MapPin size={14} /> Bengaluru</span>
      <span><MessagesSquare size={14} /> Direct seller deals</span>
    </div>

    <div className="rg-banner-controls">
      <span className="rg-banner-count">
        0{activeHero + 1} <span>/ 03</span>
      </span>

      <div className="rg-banner-dots">
        {heroSlides.map((item, index) => (
          <button
            key={item.type}
            type="button"
            aria-label={`Show banner ${index + 1}`}
            aria-current={activeHero === index ? 'true' : undefined}
            className={activeHero === index ? 'active' : ''}
            onClick={() => setActiveHero(index)}
          />
        ))}
      </div>

      <button
        type="button"
        className="rg-banner-arrow"
        aria-label="Previous banner"
        onClick={() =>
          setActiveHero((current) =>
            (current - 1 + heroSlides.length) % heroSlides.length
          )
        }
      >
        <ChevronLeft size={17} />
      </button>

      <button
        type="button"
        className="rg-banner-arrow"
        aria-label="Next banner"
        onClick={() =>
          setActiveHero((current) => (current + 1) % heroSlides.length)
        }
      >
        <ChevronRight size={17} />
      </button>
    </div>
  </div>
</section> */}


      {/* <section className="category-section" id="categories" aria-labelledby="category-title">
        <div className="section-heading">
          <div><p className="section-kicker">FIND YOUR NEXT FAVOURITE</p><h2 id="category-title">Shop by <em>category.</em></h2></div>
          <a className="text-link" href="#catalog">Explore all gadgets <ArrowRight size={15} /></a>
        </div>
        <div className="category-grid">
          {marketplaceCategories.map((item) => {
            const { name, image } = item
            const Icon = categoryIcons[name]
            const active = category === name
            return (
              <Link className={`category-tile${active ? ' category-tile-active' : ''}`} key={name} href={categoryPath(item)}>
                <img src={image} alt="" loading="lazy" />
                <span className="category-tile-shade" />
                <span className="category-tile-label"><Icon aria-hidden="true" size={16} />{name}<ArrowRight aria-hidden="true" size={15} /></span>
              </Link>
            )
          })}
        </div>
      </section> */}

      <div className="product-shelves">
        <ProductShelf
          title="Recently added"
          subtitle="Fresh listings added in the last two days."
          products={recentlyAdded}
          compareIds={compareIds}
          onCompare={toggleCompare}
        />
        <ProductShelf
          title="Best deals"
          subtitle="Discounts shown against the seller's listed original price."
          products={bestDeals}
          compareIds={compareIds}
          onCompare={toggleCompare}
        />
      </div>

      <section className="catalog-section" id="catalog">
        <div className="section-heading">
          <div><p className="section-kicker">GOOD TECH, SECOND LIFE</p><h2>Featured <em>gadgets.</em></h2><p className="section-description">Thoughtful finds from people in your neighbourhood.</p></div>
          <span className="item-count">{visibleProducts.length.toString().padStart(2, '0')} {visibleProducts.length === 1 ? 'gadget' : 'gadgets'}</span>
        </div>

        <div className="catalog-toolbar">
          <label className="search-field"><Search aria-hidden="true" size={18} /><span className="sr-only">Search gear</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search iPhones, cameras, audio..." /></label>
          <label className="sort-field"><span className="sr-only">Sort products</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Featured first</option><option value="newest">Recently added</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select><ChevronDown size={15} aria-hidden="true" /></label>
        </div>

        <div className="category-rail" role="group" aria-label="Filter by category">
          <button type="button" className={`category-chip${category === 'All gadgets' ? ' active' : ''}`} aria-pressed={category === 'All gadgets'} onClick={() => setCategory('All gadgets')}>All gadgets</button>
          {marketplaceCategories.map((item) => {
            const Icon = categoryIcons[item.name]
            return <Link key={item.name} href={categoryPath(item)} className="category-chip"><Icon aria-hidden="true" size={15} />{item.name}</Link>
          })}
        </div>



{visibleProducts.length ? (
  <>
    <div className="home-featured-slider-heading">
      <div>
        <h3>Explore our latest finds</h3>
        <p>Quality gadgets, better prices.</p>
      </div>

    </div>

    <div className="home-featured-grid">
      {visibleProducts.map((product) => (
        <div className="home-featured-grid-item" key={product.id}>
          <ProductCard
            product={product}
            isSelected={compareIds.includes(product.id)}
            onCompare={toggleCompare}
          />
        </div>
      ))}
    </div>

    <div className="home-featured-view-all">
      <Link href="/shop" className="button button-dark">
        View all gadgets <ArrowRight size={17} />
      </Link>
    </div>

    {compareIds.length > 0 && (
      <div className="compare-bar">
        <span>{compareIds.length} of 3 gadgets selected</span>

        <button
          type="button"
          onClick={() => setCompareIds([])}
          className="button button-light"
        >
          Clear
        </button>

        {compareIds.length >= 2 ? (
          <Link
            href={`/compare?ids=${compareIds.join(',')}`}
            className="button button-dark"
          >
            Compare gadgets →
          </Link>
        ) : (
          <button type="button" className="button button-dark" disabled>
            Select one more
          </button>
        )}
      </div>
    )}
  </>
) : (
  <div className="empty-catalog">
    <div className="empty-icon">
      <Camera aria-hidden="true" size={25} />
    </div>

    <p className="section-kicker">
      {products.length ? 'TRY ANOTHER SEARCH' : 'A LITTLE SPACE FOR SOMETHING GOOD'}
    </p>

    <h3>
      {products.length
        ? 'No gadgets match just yet.'
        : 'The first good find is on its way.'}
    </h3>

    <p>
      {products.length
        ? 'Try another search or category to see what turns up.'
        : 'We’re getting the Bengaluru edit ready. Check back soon for quality pre-owned tech.'}
    </p>

    {products.length > 0 && (
      <button
        className="button button-light"
        type="button"
        onClick={() => {
          setSearch('')
          setCategory('All gadgets')
        }}
      >
        Clear filters <ArrowRight size={16} />
      </button>
    )}
  </div>
)}


      </section>

      <section className="value-section" id="about">
        <div className="value-heading"><p className="section-kicker">A SMARTER WAY TO UPGRADE</p><h2>More tech.<br /><em>Less compromise.</em></h2><p>Good devices still have plenty to give. Find your next one from a local seller, at a price that makes sense.</p></div>
        <div className="value-grid">
          <article><span><CircleDollarSign aria-hidden="true" /></span><h3>Better value</h3><p>Spend less than buying new and put your budget toward the tech you actually want.</p></article>
          <article><span><Zap aria-hidden="true" /></span><h3>More life in tech</h3><p>Give pre-owned devices a second life and make a more thoughtful upgrade.</p></article>
          <article><span><MessagesSquare aria-hidden="true" /></span><h3>Talk directly</h3><p>Ask questions, get the details and arrange a deal directly with the seller.</p></article>
          <article><span><ShieldCheck aria-hidden="true" /></span><h3>Know what you buy</h3><p>Clear photos, honest condition details and a local Bengaluru handover.</p></article>
        </div>
      </section>

      <section className="sell-banner">
        <div><p className="section-kicker">CLEAR SOME SPACE. MAKE SOMEONE&apos;S DAY.</p><h2>Your old tech<br /><em>deserves a new home.</em></h2><p>Turn unused gadgets into money. List your device and connect with interested buyers in Bengaluru.</p></div>
        <Link className="button button-dark" href="/sell">Start selling <ArrowRight aria-hidden="true" size={17} /></Link>
      </section>

      <section className="how-section" id="how-it-works">
        <div className="section-heading">
          <div><p className="section-kicker">SIMPLE FROM START TO FINISH</p><h2>Good deals, <em>made easy.</em></h2></div>
          <span className="how-location"><MapPin size={15} /> Bengaluru, Karnataka</span>
        </div>
        <div className="how-steps">
          <article><span className="how-step-number">01</span><span className="how-step-icon"><Search aria-hidden="true" /></span><h3>Discover your gadget</h3><p>Browse real listings from people in your city and find the one that fits.</p></article>
          <article><span className="how-step-number">02</span><span className="how-step-icon"><Check aria-hidden="true" /></span><h3>Check the details</h3><p>Look through the photos, condition and listing details before you decide.</p></article>
          <article><span className="how-step-number">03</span><span className="how-step-icon"><MessagesSquare aria-hidden="true" /></span><h3>Make your deal</h3><p>Message the seller directly on WhatsApp and arrange a local handover.</p></article>
        </div>
      </section>

      <SiteFooter />
    </main>
  )
}
