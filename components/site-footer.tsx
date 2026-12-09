import Link from 'next/link'
import { ArrowUpRight, MapPin } from 'lucide-react'

export function SiteFooter() {
  return (
    <footer className="site-footer" id="contact">
      <div className="footer-main">
        <div className="footer-brand-column">
          <Link href="/" className="footer-brand">RE<span>:</span>GEARBAY</Link>
          <p>Better tech. Better value.</p>
          <span className="footer-local"><MapPin aria-hidden="true" size={14} /> Bengaluru, Karnataka</span>
        </div>
        <nav className="footer-link-column" aria-label="Marketplace">
          <strong>Marketplace</strong>
          <Link href="/#catalog">Explore gadgets</Link>
          <Link href="/rentals">Rent a GoPro</Link>
          <Link href="/#categories">Shop by category</Link>
          <Link href="/#how-it-works">How it works</Link>
        </nav>
        <nav className="footer-link-column" aria-label="Sell and account">
          <strong>Get started</strong>
          <Link href="/sell">Sell your gadget</Link>
          <Link href="/my-rentals">My rental requests</Link>
          <Link href="/sign-in">Login or create account</Link>
          <Link href="/#contact">Contact regearbay</Link>
        </nav>
        <nav className="footer-link-column" aria-label="About regearbay">
          <strong>regearbay</strong>
          <Link href="/#about">About us</Link>
          <Link href="/privacy">Privacy policy</Link>
          <Link href="/terms">Terms and conditions</Link>
        </nav>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} regearbay. A better second life for good tech.</span>
        <Link href="/#catalog">Made for local finds <ArrowUpRight aria-hidden="true" size={14} /></Link>
      </div>
    </footer>
  )
}
