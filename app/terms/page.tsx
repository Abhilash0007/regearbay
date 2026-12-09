import type { Metadata } from 'next'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'

export const metadata: Metadata = {
  title: 'Terms and conditions',
  description: 'Terms for browsing, listing and renting gadgets on regearbay.',
}

export default function TermsPage() {
  return (
    <main className="legal-page">
      <SiteHeader />
      <article className="legal-content">
        <p className="section-kicker">MARKETPLACE GUIDELINES</p>
        <h1>Terms and <em>conditions.</em></h1>
        <p className="legal-updated">regearbay marketplace · Bengaluru, Karnataka</p>
        <h2>Using the marketplace</h2>
        <p>regearbay helps people discover and list pre-owned gadgets in Bengaluru. By using the marketplace, you agree to provide accurate information and use the service lawfully and respectfully.</p>
        <h2>Listings and review</h2>
        <p>Sellers are responsible for the accuracy of their listing details, condition descriptions, photos and asking prices. Listings may be reviewed before publication and may be declined or removed if they do not meet marketplace requirements.</p>
        <h2>Buying and selling</h2>
        <p>Buyers and sellers communicate directly and arrange any inspection, payment and handover between themselves. regearbay does not process a checkout or payment for a listing. Confirm the gadget&apos;s condition and all transaction details with the other party before completing a deal.</p>
        <h2>Device condition and transactions</h2>
        <p>Pre-owned devices can show wear and may differ in condition. Review all available details and ask the seller questions before making a decision. regearbay is a marketplace and is not the seller of listed devices.</p>
        <h2>Camera rentals</h2>
        <p>Camera rental requests are not confirmed until the regearbay administrator approves them. The displayed daily price is an estimate based on the requested rental duration; confirm the final amount and handover details with regearbay before pickup. No online payment is processed on this website. Customers must show the selected government ID in person at pickup; regearbay does not collect or store the ID number or ID image.</p>
        <h2>Changes to these terms</h2>
        <p>These terms may be updated as the marketplace changes. Continued use after an update means you accept the current version shown on this page.</p>
      </article>
      <SiteFooter />
    </main>
  )
}
