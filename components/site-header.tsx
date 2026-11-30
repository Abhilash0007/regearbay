'use client'

import Link from 'next/link'
import { ArrowUpRight, ChevronDown, MapPin, Menu, PackageCheck, Search, UserRound, X } from 'lucide-react'
import { useState } from 'react'
import { useSession, signOut } from '@/lib/auth-client'
import { LanguageSwitcher } from '@/components/language-switcher'
import { categoryPath, marketplaceCategories } from '@/lib/category-pages'

export function SiteHeader({ isAdminUser = false }: { isAdminUser?: boolean }) {
  const { data: session } = useSession()
  const [menuOpen, setMenuOpen] = useState(false)

  function handleSignOut() {
    setMenuOpen(false)
    void signOut({ fetchOptions: { onSuccess: () => window.location.assign('/') } })
  }

  return (
    <header className="site-header m-hdr">
      <div className="m-hdr-container">
        {/* ROW 1: Logo + Search + Login & Gold Sell */}
        <div className="m-hdr-inner">
          <div className="m-hdr-brand-group">
            <Link href="/" className="m-hdr-brand" aria-label="Re:Gear home">
              <img className="m-hdr-logo-img" src="/categories/logo2.png" alt="ReGear Logo" />
              <span className="m-hdr-wordmark">
                <strong>
                  RE<span>:</span>GEARBAY
                </strong>
                <small>
                  <MapPin size={11} aria-hidden="true" /> Bengaluru
                </small>
              </span>
            </Link>
          </div>

          <form action="/" method="get" className="m-hdr-search" role="search">
            <Search className="m-hdr-search-ico" aria-hidden="true" size={16} />
            <label className="sr-only" htmlFor="header-search-input">
              Search gadgets
            </label>
            <input
              id="header-search-input"
              type="search"
              name="q"
              placeholder="Search iPhones, MacBooks, cameras..."
            />
            <button type="submit" className="m-hdr-search-btn" aria-label="Search">
              Go
            </button>
          </form>

          <div className="m-hdr-actions">
            <div className="m-hdr-lang">
              <LanguageSwitcher />
            </div>

            {session?.user ? (
              <Link
                className="m-hdr-pill-btn"
                href={isAdminUser ? '/admin' : '/my-listings'}
                aria-label={isAdminUser ? 'Open store management' : 'Open my listings'}
              >
                <UserRound size={15} aria-hidden="true" />
                <span className="m-hdr-hide-xs">
                  {session.user.name?.trim() || session.user.email?.split('@')[0] || 'Account'}
                </span>
              </Link>
            ) : (
              <Link className="m-hdr-pill-btn" href="/sign-in">
                <UserRound size={15} aria-hidden="true" />
                <span>Login</span>
              </Link>
            )}

            <Link
              className="m-hdr-sell-btn"
              href={session?.user ? '/sell' : '/sign-in?next=%2Fsell'}
            >
              <span>Sell</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>

            <button
              className="m-hdr-burger"
              type="button"
              aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>

        {/* ROW 2: Dedicated Second Line for Page Links */}
        <nav className="m-hdr-nav-row" aria-label="Main navigation">
          <Link href="/#catalog">Explore</Link>
          <details className="m-hdr-category-menu">
            <summary>Categories <ChevronDown size={14} aria-hidden="true" /></summary>
            <div className="m-hdr-category-dropdown">
              {marketplaceCategories.map((category) => (
                <Link key={category.slug} href={categoryPath(category)}>{category.name}</Link>
              ))}
            </div>
          </details>
          <Link href="/rentals">Rentals</Link>
          <Link href="/#how-it-works">How it works</Link>
        </nav>
      </div>

      {/* Mobile Slide-Down Drawer */}
      {menuOpen && (
        <nav className="mobile-nav m-hdr-drawer" aria-label="Mobile navigation">
          <div className="m-hdr-drawer-top">
            <span>Menu</span>
            <LanguageSwitcher />
          </div>
          <Link href="/#catalog" onClick={() => setMenuOpen(false)}>Explore gadgets</Link>
          <Link href="/rentals" onClick={() => setMenuOpen(false)}>Rent a GoPro</Link>
          <details className="m-hdr-mobile-categories">
            <summary>Shop by category <ChevronDown size={15} aria-hidden="true" /></summary>
            <div>
              {marketplaceCategories.map((category) => (
                <Link key={category.slug} href={categoryPath(category)} onClick={() => setMenuOpen(false)}>{category.name}</Link>
              ))}
            </div>
          </details>
          <Link href="/#how-it-works" onClick={() => setMenuOpen(false)}>How it works</Link>
          {isAdminUser ? (
            <Link href="/admin" onClick={() => setMenuOpen(false)}>
              <PackageCheck size={16} /> Manage store
            </Link>
          ) : (
            <Link
              href={session?.user ? '/sell' : '/sign-in?next=%2Fsell'}
              onClick={() => setMenuOpen(false)}
            >
              Sell your gadget
            </Link>
          )}
          {!session?.user && (
            <Link href="/sign-in" onClick={() => setMenuOpen(false)}>
              Login / Create account
            </Link>
          )}
          {session?.user && (
            <>
              {!isAdminUser && (
                <Link href="/my-listings" onClick={() => setMenuOpen(false)}>
                  <PackageCheck size={16} /> My listings
                </Link>
              )}
              {!isAdminUser && (
                <Link href="/my-rentals" onClick={() => setMenuOpen(false)}>
                  <PackageCheck size={16} /> My rentals
                </Link>
              )}
              {isAdminUser && (
                <Link href="/admin/rentals" onClick={() => setMenuOpen(false)}>
                  <PackageCheck size={16} /> Manage camera rentals
                </Link>
              )}
              <button className="mobile-signout-button" type="button" onClick={handleSignOut}>
                Sign out
              </button>
            </>
          )}
        </nav>
      )}
    </header>
  )
}