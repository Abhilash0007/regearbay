'use client'

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import {
  UserRound,
  X,
  Heart,
  ShoppingCart,
  ChevronRight,
  ChevronDown,
  Play,
  Camera,
  ArrowUpRight,
  Store,
  LogOut,
} from 'lucide-react'
import { marketplaceCategories, categoryPath } from '@/lib/category-pages'
import { LanguageSwitcher } from '@/components/language-switcher'
import './mobile-menu-drawer.css'

type Props = {
  signedIn: boolean
  isAdminUser: boolean
  cartCount: number
  wishlistCount: number
  sellHref: string
  onClose: () => void
  onSignOut: () => void
}

export function MobileMenuDrawer({
  signedIn,
  isAdminUser,
  cartCount,
  wishlistCount,
  sellHref,
  onClose,
  onSignOut,
}: Props) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow

    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()

    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onCloseRef.current()
      }

      if (event.key === 'Tab' && panelRef.current) {
        const items = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), summary, select, input'
          )
        ).filter((el) => el.getClientRects().length > 0)

        const first = items[0]
        const last = items[items.length - 1]

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last?.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first?.focus()
        }
      }
    }

    document.addEventListener('keydown', handleKey)

    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKey)
      previousFocus?.focus()
    }
  }, [])

  return createPortal(
    <div className="rg-menu-layer">
      <div
        className="rg-menu-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        ref={panelRef}
        className="rg-menu-panel"
        role="dialog"
        aria-modal="true"
        aria-label="REGEARBAY navigation"
      >
        <div className="rg-menu-header">
          <Link href="/" onClick={onClose} className="rg-menu-brand">
            <img src="/categories/logo5.png" alt="REGEARBAY" />
            <span>REGEARBAY</span>
          </Link>

          <button
            ref={closeRef}
            type="button"
            className="rg-menu-close"
            aria-label="Close menu"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <div className="rg-menu-scroll">
          <Link
            className="rg-menu-profile"
            href={signedIn ? (isAdminUser ? '/admin' : '/my-account') : '/sign-in'}
            onClick={onClose}
          >
            <span className="rg-menu-profile-icon">
              <UserRound size={23} />
            </span>
            <span className="rg-menu-profile-text">
              <strong>
                {signedIn
                  ? isAdminUser ? 'Manage Store' : 'My Account'
                  : 'Login / Sign up'}
              </strong>
              <small>
                {signedIn ? 'View your dashboard' : 'Access your REGEARBAY account'}
              </small>
            </span>
            <ChevronRight size={18} />
          </Link>

          <div className="rg-menu-quick">
            <Link href="/wishlist" onClick={onClose}>
              <Heart size={19} />
              <span>Wishlist</span>
              {wishlistCount > 0 && <b>{wishlistCount}</b>}
            </Link>
            <Link href="/cart" onClick={onClose}>
              <ShoppingCart size={19} />
              <span>Cart</span>
              {cartCount > 0 && <b>{cartCount}</b>}
            </Link>
          </div>

          <section className="rg-menu-section">
            <h2>Shop by category</h2>
            <div className="rg-menu-categories">
              {marketplaceCategories.map((category) => (
                <Link
                  key={category.slug}
                  href={categoryPath(category)}
                  onClick={onClose}
                >
                  <span className="rg-menu-category-image">
                    <img src={category.image} alt="" />
                  </span>
                  <span>{category.name}</span>
                </Link>
              ))}
            </div>
          </section>

          <section className="rg-menu-section">
            <h2>Explore REGEARBAY</h2>
            <div className="rg-menu-links">
              <Link href="/videos" onClick={onClose}>
                <Play size={19} />
                <span>Videos</span>
                <ChevronRight size={16} />
              </Link>
              <Link href="/rentals" onClick={onClose}>
                <Camera size={19} />
                <span>Rent a GoPro</span>
                <ChevronRight size={16} />
              </Link>
              <Link href={sellHref} onClick={onClose}>
                <ArrowUpRight size={19} />
                <span>{isAdminUser ? 'Sell your gadget' : 'Sell or Trade'}</span>
                <ChevronRight size={16} />
              </Link>
              <Link href="/#how-it-works" onClick={onClose}>
                <Store size={19} />
                <span>How it works</span>
                <ChevronRight size={16} />
              </Link>
            </div>
          </section>

          {signedIn && (
            <section className="rg-menu-section">
              <details className="rg-menu-account">
                <summary>
                  <UserRound size={18} />
                  {isAdminUser ? 'Manage Store' : 'Account options'}
                  <ChevronDown size={16} />
                </summary>

                <div className="rg-menu-account-links">
                  {(isAdminUser
                    ? [
                        ['/admin', 'Dashboard'],
                        ['/admin/rentals', 'Camera Rentals'],
                      ]
                    : [
                        ['/my-account', 'Account Overview'],
                        ['/my-orders', 'My Orders'],
                        ['/my-listings', 'My Listings'],
                        ['/my-trade-ins', 'My Trade-ins'],
                        ['/my-rentals', 'My Rentals'],
                      ]
                  ).map(([href, label]) => (
                    <Link key={href} href={href} onClick={onClose}>
                      {label}
                    </Link>
                  ))}
                </div>
              </details>

              <button
                type="button"
                className="rg-menu-signout"
                onClick={onSignOut}
              >
                <LogOut size={17} />
                Sign out
              </button>
            </section>
          )}

          <div className="rg-menu-language">
            <LanguageSwitcher />
          </div>
        </div>
      </aside>
    </div>,
    document.body
  )
}
