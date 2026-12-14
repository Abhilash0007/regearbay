
'use client'

import Link from 'next/link'
import {
  ArrowUpRight,
  ChevronDown,
  Heart,
  Home,
  LogOut,
  Menu,
  PackageCheck,
  Play,
  Search,
  ShoppingCart,
  Store,
  UserRound,
  X,
  Smartphone,
  Laptop,
  Camera,
  Gamepad2,
  Tablet,
  Headphones,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useSession, signOut } from '@/lib/auth-client'
import { LanguageSwitcher } from '@/components/language-switcher'
import { categoryPath, marketplaceCategories } from '@/lib/category-pages'
import { useShop } from '@/components/shop-provider'

const categoryIcons = [
  Smartphone,
  Laptop,
  Camera,
  Gamepad2,
  Tablet,
  Headphones,
]

export function SiteHeader({ isAdminUser = false }: { isAdminUser?: boolean }) {
  const pathname = usePathname()
  const { data: session } = useSession()
  const { cartCount, wishlistCount } = useShop()

  const [menuOpen, setMenuOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)

  useEffect(() => {
    let ticking = false

    const handleScroll = () => {
      if (ticking) return

      ticking = true

      window.requestAnimationFrame(() => {
        const currentScrollY = window.scrollY

        // Separate enter/exit thresholds prevent flickering near the boundary.
        setIsScrolled((current) =>
          current
            ? currentScrollY > 55
            : currentScrollY > 110
        )

        ticking = false
      })
    }

    handleScroll()

    window.addEventListener('scroll', handleScroll, { passive: true })

    return () => {
      window.removeEventListener('scroll', handleScroll)
    }
  }, [])

  const isVideoPage =
    pathname === '/videos' || pathname.startsWith('/videos/')

  const isRentalsPage =
    pathname === '/rentals' || pathname.startsWith('/rentals/')

  const isShopPage =
    pathname === '/' ||
    pathname.startsWith('/category/') ||
    pathname.startsWith('/products/')

  const isProductPage = pathname.startsWith('/products/')

  const isAdminPage =
    pathname === '/admin' || pathname.startsWith('/admin/')

  const sellHref = isAdminUser
    ? '/sell'
    : session?.user
      ? '/sell-or-exchange'
      : '/sign-in?next=%2Fsell-or-exchange'
  const sellLabel = isAdminUser ? 'Sell' : 'Sell or Trade'

  const isAccountPage =
    pathname.startsWith('/my-account') ||
    pathname.startsWith('/my-orders') ||
    pathname.startsWith('/my-listings') ||
    pathname.startsWith('/my-rentals') ||
    pathname.startsWith('/my-trade-ins') ||
    isAdminPage

  function handleSignOut() {
    setMenuOpen(false)

    void signOut({
      fetchOptions: {
        onSuccess: () => window.location.assign('/'),
      },
    })
  }

  function renderCategories(className: string) {
    return (
      <div className={`${className}${isScrolled ? ' is-scrolled' : ''}`}>
        {marketplaceCategories.map((category, index) => {
          const Icon = categoryIcons[index % categoryIcons.length]

          return (
            <Link
              key={category.slug}
              href={categoryPath(category)}
              className="m-hdr-category-item"
            >
              <span className="m-hdr-category-icon">
                <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
              </span>

              <span className="m-hdr-category-name">
                {category.name}
              </span>
            </Link>
          )
        })}
      </div>
    )
  }

  return (
    <>
      <header className="site-header m-hdr">
      <div className="m-hdr-container">

        {/* ROW 1: Logo + Search + Actions */}
        <div className="m-hdr-inner">
          <div className="m-hdr-brand-group">
            <Link
              href="/"
              className="m-hdr-brand"
              aria-label="regearbay home"
            >
              <img
                className="m-hdr-logo-img"
                src="/categories/logo5.png"
                alt="ReGear Logo"
              />
              <span className="m-hdr-wordmark"></span>
            </Link>
          </div>

          <div className="m-hdr-mobile-search-row">
            <form
              action="/"
              method="get"
              className="m-hdr-search"
              role="search"
            >
              <Search
                className="m-hdr-search-ico"
                aria-hidden="true"
                size={16}
              />

              <label
                className="sr-only"
                htmlFor="header-search-input"
              >
                Search gadgets
              </label>

              <input
                id="header-search-input"
                type="search"
                name="q"
                placeholder="Search iPhones, MacBooks, cameras..."
              />

              <button
                type="submit"
                className="m-hdr-search-btn"
                aria-label="Search"
              >
                Go
              </button>
            </form>

            <div className="m-hdr-search-actions">
              <Link
                className="m-hdr-sell-btn m-hdr-mobile-sell-btn"
                href={sellHref}
              >
                <span>{sellLabel}</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="m-hdr-actions">
            {/* Cart */}
            <Link
              className={`m-hdr-shop-btn${cartCount ? ' has-items' : ''}`}
              href="/cart"
              aria-label={`Cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`}
              title="Cart"
            >
              <ShoppingCart size={17} aria-hidden="true" />
              <span className="m-hdr-shop-label">Cart</span>

              {cartCount > 0 && (
                <span
                  key={cartCount}
                  className="m-hdr-shop-count"
                  aria-hidden="true"
                >
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </Link>

            <Link
              className={`m-hdr-shop-btn${wishlistCount ? ' has-items' : ''}`}
              href="/wishlist"
              aria-label={`Wishlist, ${wishlistCount} ${wishlistCount === 1 ? 'saved item' : 'saved items'}`}
              title="Wishlist"
            >
              <Heart size={17} aria-hidden="true" />
              <span className="m-hdr-shop-label">Wishlist</span>

              {wishlistCount > 0 && (
                <span
                  key={wishlistCount}
                  className="m-hdr-shop-count"
                  aria-hidden="true"
                >
                  {wishlistCount > 99 ? '99+' : wishlistCount}
                </span>
              )}
            </Link>

            <div className="m-hdr-lang">
              <LanguageSwitcher />
            </div>

            {/* Account actions */}
            {session?.user ? (
              <>
               <Link
  className="m-hdr-pill-btn"
  href={isAdminUser ? '/admin' : '/my-account'}
  aria-label={
    isAdminUser
      ? 'Open store management'
      : 'Open my account'
  }
  title={
    session.user.name?.trim() ||
    session.user.email?.split('@')[0] ||
    'Account'
  }
>
                  <UserRound size={15} aria-hidden="true" />

                  <span className="m-hdr-hide-xs">
                    {session.user.name?.trim() ||
                      session.user.email?.split('@')[0] ||
                      'Account'}
                  </span>
                </Link>

                {!isAdminUser && (
                  <Link
                    className="m-hdr-pill-btn"
                    href="/my-trade-ins"
                    aria-label="View my trade-in requests"
                    title="My Trade-ins"
                  >
                    <PackageCheck size={15} aria-hidden="true" />
                    <span className="m-hdr-hide-xs">Trade-ins</span>
                  </Link>
                )}

                {isAdminUser && (
                  <Link
                    className="m-hdr-manage-btn"
                    href="/admin"
                  >
                    <Store size={15} aria-hidden="true" />
                    Manage store
                  </Link>
                )}

                <button
                  className="m-hdr-signout-btn"
                  type="button"
                  onClick={handleSignOut}
                >
                  <LogOut size={15} aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </>
            ) : (
              <Link
                className="m-hdr-pill-btn"
                href="/sign-in"
                aria-label="Sign in to your account"
              >
                <UserRound size={15} aria-hidden="true" />
                <span className="m-hdr-hide-xs">Login</span>
              </Link>
            )}

            <Link
              className="m-hdr-sell-btn m-hdr-desktop-sell-btn"
              href={sellHref}
            >
              <span>{sellLabel}</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>

            {/* Mobile menu */}
            <button
              className="m-hdr-burger"
              type="button"
              aria-label={
                menuOpen ? 'Close navigation' : 'Open navigation'
              }
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>

        {/* DESKTOP: Categories + Main navigation */}
        <div className="m-hdr-desktop-nav">
          {renderCategories('m-hdr-category-scroll')}

          <nav
            className="m-hdr-mode-tabs m-hdr-desktop-mode-tabs"
            aria-label="Main navigation"
          >
            <Link
              className={isShopPage ? 'is-active' : ''}
              href="/"
            >
              Shop
            </Link>

            <Link
              className={isVideoPage ? 'is-active' : ''}
              href="/videos"
            >
              <Play
                size={12}
                fill="currentColor"
                aria-hidden="true"
              />
              Videos
            </Link>

            <Link
              className={isRentalsPage ? 'is-active' : ''}
              href="/rentals"
            >
              Rentals
            </Link>
          </nav>
        </div>

        {/* MOBILE CATEGORY ROW */}
        <nav
          className={`m-hdr-mobile-category-row${
            isProductPage || isAdminPage
              ? ' m-hdr-hide-category-row'
              : ''
          }`}
          aria-label="Product categories"
        >
          {renderCategories('m-hdr-mobile-category-scroll')}
        </nav>
      </div>

      {/* MOBILE DRAWER */}
      {menuOpen && (
        <nav
          className="mobile-nav m-hdr-drawer"
          aria-label="Mobile navigation"
        >
          <div className="m-hdr-drawer-top">
            <span>Menu</span>
            <LanguageSwitcher />
          </div>

          <Link
            href="/#catalog"
            onClick={() => setMenuOpen(false)}
          >
            Explore gadgets
          </Link>

          <Link
            href="/rentals"
            onClick={() => setMenuOpen(false)}
          >
            Rent a GoPro
          </Link>

          <details className="m-hdr-mobile-categories">
            <summary>
              Shop by category
              <ChevronDown size={15} aria-hidden="true" />
            </summary>

            <div>
              {marketplaceCategories.map((category) => (
                <Link
                  key={category.slug}
                  href={categoryPath(category)}
                  onClick={() => setMenuOpen(false)}
                >
                  {category.name}
                </Link>
              ))}
            </div>
          </details>

          <Link
            href="/#how-it-works"
            onClick={() => setMenuOpen(false)}
          >
            How it works
          </Link>

          {/* ADMIN: Original Sell link.
              CUSTOMERS: New Trade-in link. */}
          {isAdminUser ? (
            <Link
              href="/sell"
              onClick={() => setMenuOpen(false)}
            >
              <PackageCheck size={16} />
              Sell your gadget
            </Link>
          ) : (
            <Link
              href={
                session?.user
                  ? '/sell-or-exchange'
                  : '/sign-in?next=%2Fsell-or-exchange'
              }
              onClick={() => setMenuOpen(false)}
            >
              <ArrowUpRight size={16} />
              Trade in your gadget
            </Link>
          )}

          {!session?.user && (
            <Link
              href="/sign-in"
              onClick={() => setMenuOpen(false)}
            >
              Login / Create account
            </Link>
          )}

          {session?.user && (
            <>
              {!isAdminUser && (
                <Link
                  href="/my-listings"
                  onClick={() => setMenuOpen(false)}
                >
                  {!isAdminUser && (
  <Link
    href="/my-account"
    onClick={() => setMenuOpen(false)}
  >
    <UserRound size={16} />
    My Account
  </Link>
)}
                  <PackageCheck size={16} />
                  My listings
                </Link>
              )}

              <Link
                href="/my-orders"
                onClick={() => setMenuOpen(false)}
              >
                <PackageCheck size={16} />
                My orders
              </Link>

              {!isAdminUser && (
                <Link
                  href="/my-trade-ins"
                  onClick={() => setMenuOpen(false)}
                >
                  <PackageCheck size={16} />
                  My trade-ins
                </Link>
              )}

              {!isAdminUser && (
                <Link
                  href="/my-rentals"
                  onClick={() => setMenuOpen(false)}
                >
                  <PackageCheck size={16} />
                  My rentals
                </Link>
              )}

              {isAdminUser && (
                <Link
                  href="/admin/rentals"
                  onClick={() => setMenuOpen(false)}
                >
                  <PackageCheck size={16} />
                  Manage camera rentals
                </Link>
              )}

              <button
                className="mobile-signout-button"
                type="button"
                onClick={handleSignOut}
              >
                Sign out
              </button>
            </>
          )}
        </nav>
      )}
      </header>

      {!isProductPage && (
        <nav className="m-mobile-bottom-nav" aria-label="Mobile navigation">
          <Link
            className={`m-mobile-bottom-nav-link${pathname === '/' ? ' is-active' : ''}`}
            href="/"
            aria-current={pathname === '/' ? 'page' : undefined}
          >
            <Home size={20} aria-hidden="true" />
            <span>Home</span>
          </Link>
          <Link
            className={`m-mobile-bottom-nav-link${isVideoPage ? ' is-active' : ''}`}
            href="/videos"
            aria-current={isVideoPage ? 'page' : undefined}
          >
            <Play size={20} fill="currentColor" aria-hidden="true" />
            <span>Video</span>
          </Link>
          <Link
            className={`m-mobile-bottom-nav-link${isAccountPage ? ' is-active' : ''}`}
            href={session?.user ? (isAdminUser ? '/admin' : '/my-account') : '/sign-in'}
            aria-current={isAccountPage ? 'page' : undefined}
          >
            <UserRound size={20} aria-hidden="true" />
            <span>Account</span>
          </Link>
          <Link
            className={`m-mobile-bottom-nav-link${pathname === '/cart' ? ' is-active' : ''}`}
            href="/cart"
            aria-label={`Cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`}
            aria-current={pathname === '/cart' ? 'page' : undefined}
          >
            <span className="m-mobile-bottom-nav-cart-icon">
              <ShoppingCart size={20} aria-hidden="true" />
              {cartCount > 0 && (
                <span className="m-mobile-bottom-nav-count" aria-hidden="true">
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </span>
            <span>Cart</span>
          </Link>
        </nav>
      )}
    </>
  )
}
