
import type { Metadata } from 'next'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'

export const metadata: Metadata = {
  title: 'Terms and conditions',
  description:
    'Terms for browsing, buying, selling and renting gadgets on REGEARBAY.',
  alternates: { canonical: '/terms' },
}

export default function TermsPage() {
  return (
    <main className="legal-page">
      <SiteHeader />
      <article className="legal-content">
        <p className="section-kicker">MARKETPLACE GUIDELINES</p>
        <h1>Terms and <em>conditions.</em></h1>
        <p className="legal-updated">
          REGEARBAY marketplace · Bengaluru, Karnataka
        </p>

        <h2>Using the marketplace</h2>
        <p>
          REGEARBAY helps people discover and list pre-owned gadgets in
          Bengaluru. By using the marketplace, you agree to provide accurate
          information and use the service lawfully and respectfully.
        </p>

        <h2>Listings and review</h2>
        <p>
          Sellers are responsible for the accuracy of their listing details,
          condition descriptions, photos and asking prices. Listings may be
          reviewed before publication and may be declined or removed if they
          do not meet marketplace requirements.
        </p>

        <h2>Buying and selling</h2>
        <p>
          REGEARBAY provides an online marketplace where customers can browse
          products, add eligible products to their cart, place orders and make
          payments through the checkout options available on the website.
        </p>
        <p>
          For orders placed through online checkout, payments are processed
          through the third-party payment service providers made available on
          the website, including Razorpay where applicable. Such transactions
          are subject to the applicable payment provider's terms and
          verification requirements.
        </p>
        <p>
          An order confirmation means that REGEARBAY has received the order.
          Orders remain subject to product availability, verification and
          acceptance. If an order cannot be fulfilled, REGEARBAY may cancel it
          and arrange any applicable refund in accordance with the Returns
          and Refunds Policy and applicable law.
        </p>
        <p>
          Some listings may require buyers to contact REGEARBAY or the seller
          directly to confirm availability, inspect the device, discuss
          delivery arrangements or complete the transaction. The applicable
          process will be indicated on the listing or during checkout.
        </p>
        <p>
          Buyers should carefully review product descriptions, photographs,
          device condition, pricing and delivery details before placing an
          order. Sellers are responsible for providing accurate listing
          information. REGEARBAY may facilitate transactions through its
          website but is not necessarily the seller or owner of the listed
          devices.
        </p>

        <h2>Device condition and transactions</h2>
        <p>
          Pre-owned devices can show wear and may differ in condition. Review
          all available details and ask the seller questions before making a
          decision. REGEARBAY is a marketplace and is not necessarily the seller
          or owner of listed devices.
        </p>

        <h2>Camera rentals</h2>
        <p>
          Camera rental requests are not confirmed until the REGEARBAY
          administrator approves them. The displayed daily price is an
          estimate based on the requested rental duration; confirm the final
          amount and handover details with REGEARBAY before pickup. No online
          payment is processed for camera rentals unless an online payment
          option is explicitly provided. Customers must show the selected
          government ID in person at pickup; REGEARBAY does not collect or
          store the ID number or ID image.
        </p>

        <h2>Changes to these terms</h2>
        <p>
          These terms may be updated as the marketplace changes. Continued
          use after an update means you accept the current version shown on
          this page.
        </p>
      </article>
      <SiteFooter />
    </main>
  )
}
