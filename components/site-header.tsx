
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
import { NotificationBell } from '@/components/notification-bell'

const categoryIcons = [
  Smartphone,
  Laptop,
  Camera,
  Gamepad2,
  Tablet,
  Headphones,
]

export function SiteHeader({
  isAdminUser = false,
}: {
  isAdminUser?: boolean
}) {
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

        setIsScrolled((current) =>
          current
            ? currentScrollY > 55
            : currentScrollY > 110
        )

        ticking = false
      })
    }

    handleScroll()

    window.addEventListener('scroll', handleScroll, {
      passive: true,
    })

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

  const isAccountPage =
    pathname.startsWith('/my-account') ||
    pathname.startsWith('/my-orders') ||
    pathname.startsWith('/my-listings') ||
    pathname.startsWith('/my-rentals') ||
    pathname.startsWith('/my-trade-ins') ||
    pathname.startsWith('/wishlist') ||
    isAdminPage

  const sellHref = isAdminUser
    ? '/sell'
    : session?.user
      ? '/sell-or-exchange'
      : '/sign-in?next=%2Fsell-or-exchange'

  const sellLabel = isAdminUser ? 'Sell' : 'Sell or Trade'

  function closeMobileMenu() {
    setMenuOpen(false)
  }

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
      <div
        className={`${className}${isScrolled ? ' is-scrolled' : ''}`}
      >
        {marketplaceCategories.map((category, index) => {
          const Icon = categoryIcons[index % categoryIcons.length]

          return (
            <Link
              key={category.slug}
              href={categoryPath(category)}
              className="m-hdr-category-item"
            >
              <span className="m-hdr-category-icon">
                <Icon
                  size={21}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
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

          {/* ROW 1: LOGO, SEARCH, ACTIONS */}
          <div className="m-hdr-inner">

            <div className="m-hdr-brand-group">
              <Link
                href="/"
                className="m-hdr-brand"
                aria-label="REGEARBAY home"
              >
                <img
                  className="m-hdr-logo-img"
                  src="/categories/logo5.png"
                  alt="ReGear Logo"
                />
                <span className="m-hdr-wordmark" />
              </Link>
            </div>

            {/* Search and mobile Sell button */}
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
                  <ArrowUpRight
                    size={14}
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>

            {/* HEADER ACTIONS */}
            <div className="m-hdr-actions">

              {/* CART */}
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

              {/* WISHLIST */}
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

              {/* LANGUAGE */}
              {/* <div className="m-hdr-lang">
                <LanguageSwitcher />
              </div> */}

              {/* SIGNED-IN ACCOUNT / MANAGE STORE */}
              {session?.user ? (
                <>
                  <NotificationBell />

                  <details className="m-hdr-account-menu">
                    <summary className="m-hdr-account-trigger">
                      {isAdminUser ? (
                        <Store size={16} aria-hidden="true" />
                      ) : (
                        <UserRound size={16} aria-hidden="true" />
                      )}

                      <span className="m-hdr-hide-xs">
                        {isAdminUser
                          ? 'Manage Store'
                          : session.user.name?.trim() ||
                            session.user.email?.split('@')[0] ||
                            'Account'}
                      </span>

                      <ChevronDown
                        size={14}
                        aria-hidden="true"
                      />
                    </summary>

                    <div className="m-hdr-account-dropdown">
                      {isAdminUser ? (
                        <>
                          <Link href="/admin">
                            <Store size={16} />
                            Dashboard
                          </Link>

                          <Link href="/admin/rentals">
                            <Camera size={16} />
                            Camera Rentals
                          </Link>
                        </>
                      ) : (
                        <>
                          <Link href="/my-account">
                            <UserRound size={16} />
                            My Account
                          </Link>

                          <Link href="/my-orders">
                            <PackageCheck size={16} />
                            My Orders
                          </Link>

                          <Link href="/my-listings">
                            <Store size={16} />
                            My Listings
                          </Link>

                          <Link href="/my-trade-ins">
                            <PackageCheck size={16} />
                            My Trade-ins
                          </Link>

                          <Link href="/my-rentals">
                            <Camera size={16} />
                            My Rentals
                          </Link>

                          <Link href="/wishlist">
                            <Heart size={16} />
                            Wishlist
                          </Link>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={handleSignOut}
                      >
                        <LogOut size={16} />
                        Sign Out
                      </button>
                    </div>
                  </details>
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

              {/* MOBILE MENU BUTTON */}
              <button
                className="m-hdr-burger"
                type="button"
                aria-label={
                  menuOpen ? 'Close navigation' : 'Open navigation'
                }
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
              >
                {menuOpen ? (
                  <X size={19} />
                ) : (
                  <Menu size={19} />
                )}
              </button>
            </div>
          </div>

          {/* DESKTOP: CATEGORY ROW + MAIN NAVIGATION */}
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

            {/* DESKTOP SELL BUTTON */}
            <Link
              className="m-hdr-sell-btn m-hdr-nav-sell-btn"
              href={sellHref}
            >
              <span>{sellLabel}</span>
              <ArrowUpRight
                size={14}
                aria-hidden="true"
              />
            </Link>
          </div>

          {/* MOBILE CATEGORY ROW */}
          <nav
            className="m-hdr-mobile-category-row"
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
              onClick={closeMobileMenu}
            >
              Explore gadgets
            </Link>

            <Link
              href="/rentals"
              onClick={closeMobileMenu}
            >
              Rent a GoPro
            </Link>

            {/* SHOP CATEGORIES */}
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
                    onClick={closeMobileMenu}
                  >
                    {category.name}
                  </Link>
                ))}
              </div>
            </details>

            <Link
              href="/#how-it-works"
              onClick={closeMobileMenu}
            >
              How it works
            </Link>

            {/* SELL / TRADE-IN */}
            <Link
              href={sellHref}
              onClick={closeMobileMenu}
            >
              <ArrowUpRight size={16} />
              {sellLabel === 'Sell' ? 'Sell your gadget' : 'Trade in your gadget'}
            </Link>

            {/* SIGNED-OUT */}
            {!session?.user && (
              <Link
                href="/sign-in"
                onClick={closeMobileMenu}
              >
                <UserRound size={16} />
                Login / Create account
              </Link>
            )}

            {/* SIGNED-IN NESTED MENUS */}
            {session?.user && (
              <>
                {isAdminUser ? (
                  <details className="m-hdr-drawer-nested">
                    <summary>
                      <Store size={16} />
                      Manage Store
                      <ChevronDown size={15} />
                    </summary>

                    <div className="m-hdr-drawer-submenu">
                      <Link
                        href="/admin"
                        onClick={closeMobileMenu}
                      >
                        Dashboard
                      </Link>

                      <Link
                        href="/admin/rentals"
                        onClick={closeMobileMenu}
                      >
                        Camera Rentals
                      </Link>
                    </div>
                  </details>
                ) : (
                  <details className="m-hdr-drawer-nested">
                    <summary>
                      <UserRound size={16} />
                      My Account
                      <ChevronDown size={15} />
                    </summary>

                    <div className="m-hdr-drawer-submenu">
                      <Link
                        href="/my-account"
                        onClick={closeMobileMenu}
                      >
                        Account Overview
                      </Link>

                      <Link
                        href="/my-orders"
                        onClick={closeMobileMenu}
                      >
                        My Orders
                      </Link>

                      <Link
                        href="/my-listings"
                        onClick={closeMobileMenu}
                      >
                        My Listings
                      </Link>

                      <Link
                        href="/my-trade-ins"
                        onClick={closeMobileMenu}
                      >
                        My Trade-ins
                      </Link>

                      <Link
                        href="/my-rentals"
                        onClick={closeMobileMenu}
                      >
                        My Rentals
                      </Link>

                      <Link
                        href="/wishlist"
                        onClick={closeMobileMenu}
                      >
                        Wishlist
                      </Link>
                    </div>
                  </details>
                )}

                <button
                  className="mobile-signout-button"
                  type="button"
                  onClick={handleSignOut}
                >
                  <LogOut size={16} />
                  Sign Out
                </button>
              </>
            )}
          </nav>
        )}
      </header>

      {/* MOBILE BOTTOM NAVIGATION */}
      {!isProductPage && (
        <nav
          className="m-mobile-bottom-nav"
          aria-label="Mobile navigation"
        >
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
            <Play
              size={20}
              fill="currentColor"
              aria-hidden="true"
            />
            <span>Video</span>
          </Link>

          <Link
            className={`m-mobile-bottom-nav-link${isAccountPage ? ' is-active' : ''}`}
            href={
              session?.user
                ? isAdminUser
                  ? '/admin'
                  : '/my-account'
                : '/sign-in'
            }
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
                <span
                  className="m-mobile-bottom-nav-count"
                  aria-hidden="true"
                >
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
