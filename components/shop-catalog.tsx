
'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Search,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  PackageSearch,
  X,
} from 'lucide-react'

import type { ProductView } from '@/lib/products'
import { ProductCard } from '@/components/product-card'

const ITEMS_PER_PAGE = 12

export function ShopCatalog({ products }: { products: ProductView[] }) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All gadgets')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(1)

  const categories = useMemo(
    () => [
      'All gadgets',
      ...Array.from(
        new Set(products.map((product) => product.category).filter(Boolean)),
      ).sort(),
    ],
    [products],
  )

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase()

    const filtered = products.filter((product) => {
      const matchesCategory =
        category === 'All gadgets' || product.category === category

      const matchesSearch =
        !query ||
        [
          product.title,
          product.brand,
          product.category,
          product.location,
          product.condition,
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query))

      return matchesCategory && matchesSearch
    })

    return [...filtered].sort((a, b) => {
      switch (sort) {
        case 'price-low':
          return a.price - b.price

        case 'price-high':
          return b.price - a.price

        case 'oldest':
          return (
            new Date(a.createdAt).getTime() -
            new Date(b.createdAt).getTime()
          )

        case 'newest':
        default:
          return (
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime()
          )
      }
    })
  }, [products, search, category, sort])

  const totalPages = Math.ceil(filteredProducts.length / ITEMS_PER_PAGE)
  const safePage = Math.min(page, Math.max(totalPages, 1))

  const pageProducts = filteredProducts.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE,
  )

  function resetFilters() {
    setSearch('')
    setCategory('All gadgets')
    setSort('newest')
    setPage(1)
  }

  return (
    <main className="rg-shop-page">
      <div className="rg-shop-container">

        {/* <div className="rg-shop-breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <span>Shop</span>
        </div> */}

        <section className="rg-shop-heading">
          <div>
            <span className="rg-shop-kicker">
              THE REGEARBAYBAY MARKETPLACE
            </span>

            <h1>
              Find your next <span>gadget.</span>
            </h1>

            {/* <p>
              Explore quality pre-owned gadgets at smarter prices.
              Discover something great from sellers across Bengaluru.
            </p> */}
          </div>

          <Link href="/sell" className="rg-shop-sell-link">
            Sell your gadget <ArrowUpRight size={17} />
          </Link>
        </section>

        <section className="rg-shop-toolbar">
          <label className="rg-shop-search">
            <Search size={19} />

            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              placeholder="Search smartphones, cameras, brands..."
              aria-label="Search gadgets"
            />

            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setPage(1)
                }}
                aria-label="Clear search"
              >
                <X size={17} />
              </button>
            )}
          </label>

          <label className="rg-shop-sort">
            <SlidersHorizontal size={17} />

            <select
              value={sort}
              onChange={(event) => {
                setSort(event.target.value)
                setPage(1)
              }}
              aria-label="Sort products"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="price-low">Price: Low to high</option>
              <option value="price-high">Price: High to low</option>
            </select>
          </label>
        </section>

        <section className="rg-shop-categories">
          <div className="rg-shop-category-label">
            EXPLORE CATEGORIES
          </div>

          <div className="rg-shop-category-list">
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                className={category === item ? 'active' : ''}
                onClick={() => {
                  setCategory(item)
                  setPage(1)
                }}
              >
                {item}
              </button>
            ))}
          </div>
        </section>

        <section className="rg-shop-results">
          <div className="rg-shop-results-heading">
            <div>
              <h2>
                {category === 'All gadgets' ? 'All gadgets' : category}
              </h2>

              <p>
                {filteredProducts.length}{' '}
                {filteredProducts.length === 1 ? 'product' : 'products'} found
                {search ? ` for "${search}"` : ''}
              </p>
            </div>

            <span className="rg-shop-result-count">
              {String(filteredProducts.length).padStart(2, '0')} ITEMS
            </span>
          </div>

          {pageProducts.length > 0 ? (
            <>
              <div className="rg-shop-grid">
                {pageProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                  />
                ))}
              </div>

              {totalPages > 1 && (
                <nav
                  className="rg-shop-pagination"
                  aria-label="Product pages"
                >
                  <button
                    type="button"
                    disabled={safePage === 1}
                    onClick={() =>
                      setPage((current) => Math.max(1, current - 1))
                    }
                    aria-label="Previous page"
                  >
                    <ChevronLeft size={18} />
                  </button>

                  {Array.from(
                    { length: totalPages },
                    (_, index) => index + 1,
                  )
                    .filter(
                      (number) =>
                        number === 1 ||
                        number === totalPages ||
                        Math.abs(number - safePage) <= 1,
                    )
                    .map((number, index, visiblePages) => (
                      <span
                        key={number}
                        className="rg-shop-page-group"
                      >
                        {index > 0 &&
                          number - visiblePages[index - 1] > 1 && (
                            <span className="rg-shop-ellipsis">...</span>
                          )}

                        <button
                          type="button"
                          className={
                            safePage === number ? 'active' : ''
                          }
                          onClick={() => setPage(number)}
                          aria-current={
                            safePage === number ? 'page' : undefined
                          }
                        >
                          {number}
                        </button>
                      </span>
                    ))}

                  <button
                    type="button"
                    disabled={safePage === totalPages}
                    onClick={() =>
                      setPage((current) =>
                        Math.min(totalPages, current + 1),
                      )
                    }
                    aria-label="Next page"
                  >
                    <ChevronRight size={18} />
                  </button>
                </nav>
              )}
            </>
          ) : (
            <div className="rg-shop-empty">
              <PackageSearch size={42} />

              <h3>No gadgets found</h3>

              <p>
                Try another search or choose a different category.
              </p>

              <button type="button" onClick={resetFilters}>
                Clear all filters
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
