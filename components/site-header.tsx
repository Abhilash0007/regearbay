'use client'

import Link from 'next/link'
import { ArrowRight, Menu, PackageCheck, Search, UserRound, X } from 'lucide-react'
import { useState } from 'react'
import { useSession, signOut } from '@/lib/auth-client'

export function SiteHeader({ isAdminUser = false }: { isAdminUser?: boolean }) {
  const { data: session } = useSession()
  const [menuOpen, setMenuOpen] = useState(false)

  function handleSignOut() {
    setMenuOpen(false)
    void signOut({ fetchOptions: { onSuccess: () => window.location.assign('/') } })
  }

  return (
    <header className="site-header">
      <div className="marketplace-promo-bar">
        <span>BETTER TECH, BETTER DEALS</span>
        <span className="promo-divider" aria-hidden="true">·</span>
        <span>Discover pre-owned gadgets from Bengaluru sellers</span>
        <Link href="/#catalog">Explore deals <ArrowRight aria-hidden="true" size={12} /></Link>
      </div>
      <div className="header-main">
        <div className="header-content">
          <Link href="/" className="brand-mark" aria-label="Re:Gear home">
            <span className="brand-icon">R</span>
            <span className="brand-wordmark"><span className="brand-wordmark-name">RE<span className="brand-colon">:</span>GEAR</span><small>BETTER TECH. BETTER VALUE.</small></span>
          </Link>

          <form action="/" method="get" className="header-search" role="search">
            <Search aria-hidden="true" size={17} />
            <label className="sr-only" htmlFor="header-search-input">Search gadgets</label>
            <input id="header-search-input" type="search" name="q" placeholder="Search gadgets..." />
            <button type="submit" aria-label="Search"><ArrowRight aria-hidden="true" size={16} /></button>
          </form>

          <nav className="desktop-nav" aria-label="Main navigation">
            <Link href="/#catalog">Explore</Link>
            <Link href="/#categories">Categories</Link>
            <Link href="/#how-it-works">How it works</Link>
          </nav>

          <div className="header-actions">
            {session?.user ? (
              <Link className="account-link" href={isAdminUser ? '/admin' : '/my-listings'} aria-label={isAdminUser ? 'Open store management' : 'Open my listings'}>
                <UserRound aria-hidden="true" size={17} />
                <span>{session.user.name?.trim() || session.user.email?.split('@')[0] || 'My account'}</span>
                <small>{isAdminUser ? 'Store admin' : 'My account'}</small>
              </Link>
            ) : (
              <Link className="sign-in-button" href="/sign-in"><UserRound aria-hidden="true" size={17} /><span>Login</span></Link>
            )}
            {session?.user && <button className="desktop-signout-button" type="button" onClick={handleSignOut}>Sign out</button>}
            <Link className="header-sell-button" href={session?.user ? '/sell' : '/sign-in?next=%2Fsell'}>Sell Your Gadget <ArrowRight aria-hidden="true" size={15} /></Link>
            <button className="mobile-menu-button" type="button" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </div>

      {menuOpen && (
        <nav className="mobile-nav" aria-label="Mobile navigation">
          <Link href="/#catalog" onClick={() => setMenuOpen(false)}>Explore gadgets</Link>
          <Link href="/#categories" onClick={() => setMenuOpen(false)}>Categories</Link>
          <Link href="/#how-it-works" onClick={() => setMenuOpen(false)}>How it works</Link>
          {isAdminUser ? <Link href="/admin" onClick={() => setMenuOpen(false)}><PackageCheck size={16} /> Manage store</Link> : <>
            <Link href={session?.user ? '/sell' : '/sign-in?next=%2Fsell'} onClick={() => setMenuOpen(false)}>Sell your gadget</Link>
          </>}
          {!session?.user && <Link href="/sign-in" onClick={() => setMenuOpen(false)}>Login / Create account</Link>}
          {session?.user && (
            <>
              {!isAdminUser && <Link href="/my-listings" onClick={() => setMenuOpen(false)}><PackageCheck size={16} /> My listings</Link>}
              <button className="mobile-signout-button" type="button" onClick={handleSignOut}>Sign out</button>
            </>
          )}
        </nav>
      )}
    </header>
  )
}
