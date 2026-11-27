'use client'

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
import { ProductCard } from '@/components/product-card'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import type { ProductView } from '@/lib/products'

const categories = [
  { name: 'Smartphones', Icon: Smartphone, image: '/categories/smartphones.svg', terms: ['phone', 'smartphone', 'mobile', 'iphone', 'pixel', 'samsung'] },
  { name: 'Laptops', Icon: Laptop, image: '/categories/laptops.svg', terms: ['laptop', 'macbook', 'notebook'] },
  { name: 'Cameras', Icon: Camera, image: '/categories/cameras.svg', terms: ['camera', 'gopro', 'action camera'] },
  { name: 'Gaming', Icon: Gamepad2, image: '/categories/gaming.svg', terms: ['console', 'gaming', 'playstation', 'xbox', 'nintendo'] },
  { name: 'Tablets', Icon: Tablet, image: '/categories/tablets.svg', terms: ['tablet', 'ipad'] },
  { name: 'Accessories', Icon: Headphones, image: '/categories/accessories.svg', terms: ['accessor', 'audio', 'headphone', 'drone', 'watch', 'gear'] },
]

function matchesCategory(product: ProductView, terms: string[]) {
  const productText = `${product.title} ${product.brand} ${product.category}`.toLowerCase()
  return terms.some((term) => productText.includes(term))
}

export function Storefront({ products, isAdminUser }: { products: ProductView[]; isAdminUser: boolean }) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All gadgets')
  const [sort, setSort] = useState('featured')
  const [compareIds, setCompareIds] = useState<string[]>([])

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
    const selectedCategory = categories.find((item) => item.name === category)
    const filtered = products.filter((product) => {
      const matchesSelectedCategory = !selectedCategory || matchesCategory(product, selectedCategory.terms)
      const matchesSearch = !normalizedSearch || `${product.title} ${product.brand} ${product.category} ${product.description}`.toLowerCase().includes(normalizedSearch)
      return matchesSelectedCategory && matchesSearch
    })
    if (sort === 'price-low') filtered.sort((a, b) => a.price - b.price)
    if (sort === 'price-high') filtered.sort((a, b) => b.price - a.price)
    if (sort === 'newest') filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    return filtered
  }, [category, products, search, sort])

  function handleHeroSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <main>
      <SiteHeader isAdminUser={isAdminUser} />

      <section className="hero-section">
        <div className="hero-content">
          <div className="eyebrow"><span className="eyebrow-dot" /> BENGALURU&apos;S TECH MARKETPLACE</div>
          <h1>Your Next Gadget.<br /><span>A Smarter Price.</span></h1>
          <p className="hero-copy">Discover quality-tested pre-owned gadgets from trusted sellers. Better tech, better value — and a little better for the planet.</p>
          <form className="hero-search" role="search" onSubmit={handleHeroSearch}>
            <Search aria-hidden="true" size={19} />
            <label className="sr-only" htmlFor="hero-search-input">Search gadgets</label>
            <input id="hero-search-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search iPhones, MacBooks, GoPros..." />
            <button type="submit" className="button button-dark">Search <ArrowRight aria-hidden="true" size={16} /></button>
          </form>
          <div className="hero-actions">
            <a className="button button-dark" href="#catalog">Explore gadgets <ArrowDown aria-hidden="true" size={16} /></a>
            <Link className="button button-light" href="/sell">Sell your gadget <ArrowRight aria-hidden="true" size={16} /></Link>
          </div>
          <div className="hero-trust-row">
            <div className="trust-item"><span className="trust-icon"><BadgeCheck size={16} /></span><span>Real listings<br /><small>photos & details</small></span></div>
            <div className="trust-divider" />
            <div className="trust-item"><span className="trust-icon"><MapPin size={15} /></span><span>Made for<br /><small>Bengaluru</small></span></div>
            <div className="trust-divider" />
            <div className="trust-item"><span className="trust-icon"><MessagesSquare size={15} /></span><span>Deal direct<br /><small>with the seller</small></span></div>
          </div>
        </div>

        <div className="hero-visual">
          <img src="/categories/Sustainable Bengaluru Gadget Marketplace.png" alt="Illustration of a smartphone, laptop, camera, headphones and game controller" />
          <p>GOOD TECH, READY FOR ITS NEXT CHAPTER.</p>
        </div>
      </section>

      <section className="category-section" id="categories" aria-labelledby="category-title">
        <div className="section-heading">
          <div><p className="section-kicker">FIND YOUR NEXT FAVOURITE</p><h2 id="category-title">Shop by <em>category.</em></h2></div>
          <a className="text-link" href="#catalog">Explore all gadgets <ArrowRight size={15} /></a>
        </div>
        <div className="category-grid">
          {categories.map(({ name, image, Icon }) => {
            const active = category === name
            return (
              <button className={`category-tile${active ? ' category-tile-active' : ''}`} key={name} type="button" aria-pressed={active} onClick={() => { setCategory(active ? 'All gadgets' : name); document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' }) }}>
                <img src={image} alt="" loading="lazy" />
                <span className="category-tile-shade" />
                <span className="category-tile-label"><Icon aria-hidden="true" size={16} />{name}<ArrowRight aria-hidden="true" size={15} /></span>
              </button>
            )
          })}
        </div>
      </section>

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
          {categories.map(({ name, Icon }) => (
            <button key={name} type="button" className={`category-chip${category === name ? ' active' : ''}`} aria-pressed={category === name} onClick={() => setCategory(name)}><Icon aria-hidden="true" size={15} />{name}</button>
          ))}
        </div>


{visibleProducts.length ? (
  <>
    <div className="product-grid">
      {visibleProducts.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          isSelected={compareIds.includes(product.id)}
          onCompare={toggleCompare}
        />
      ))}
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
          <button
            type="button"
            className="button button-dark"
            disabled
          >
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
