import type { Metadata } from 'next'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'

export const metadata: Metadata = {
  title: 'Returns and refunds policy',
  description:
    'Read the REGEARBAY returns and refunds policy for pre-owned gadgets, including damaged, defective or incorrectly described products.',
  alternates: { canonical: '/returns-refunds' },
}

export default function ReturnsRefundsPage() {
  return (
    <main className="legal-page">
      <SiteHeader />

      <article className="legal-content">
        <p className="section-kicker">CUSTOMER SUPPORT</p>

        <h1>
          Returns &amp; <em>refunds.</em>
        </h1>

        <p className="legal-updated">
          REGEARBAY marketplace · Bengaluru, Karnataka
        </p>

        <p>
          <strong>Last updated: 24 December 2026</strong>
        </p>

        <p>
          At REGEARBAY, we aim to make buying pre-owned gadgets safe and
          transparent. Every product is listed with its available condition
          and relevant details.
        </p>

        <h2>1. Change of mind</h2>
        <p>
          We do not accept returns simply because a customer changes their
          mind, no longer wants the product, or finds a different product
          after purchase.
        </p>

        <h2>2. Eligible returns</h2>
        <p>
          Customers may request a return or refund in the following
          circumstances:
        </p>

        <ul>
          <li>The product is received damaged.</li>
          <li>
            The product has a functional defect that was not disclosed in
            the listing.
          </li>
          <li>The wrong product or item is delivered.</li>
          <li>
            The product is significantly different from its description.
          </li>
        </ul>

        <p>
          All requests are subject to verification and applicable consumer
          protection laws.
        </p>

        <h2>3. Reporting an issue</h2>
        <p>
          Customers should contact REGEARBAY within <strong>3 days of
          delivery</strong> to report an issue.
        </p>

        <p>Please provide:</p>

        <ul>
          <li>Order ID.</li>
          <li>Description of the issue.</li>
          <li>
            Clear photographs or videos showing the issue, where applicable.
          </li>
        </ul>

        <h2>4. Product inspection</h2>
        <p>
          Returned products may be inspected to verify the reported issue.
        </p>

        <p>
          The product should be returned with its accessories, packaging and
          other included items, wherever applicable.
        </p>

        <p>
          A return request will not be rejected merely because original
          packaging is unavailable where applicable law provides otherwise.
        </p>

        <h2>5. Refunds</h2>
        <p>
          Approved refunds will be processed to the original payment method
          or through another mutually agreed lawful method.
        </p>

        <p>
          The processing time will depend on the payment provider and banking
          system.
        </p>

        <h2>6. Exchanges</h2>
        <p>
          Exchanges may be offered depending on product availability and the
          nature of the reported issue.
        </p>

        <h2>7. Contact us</h2>
        <p>
          For return and refund assistance, contact:
        </p>

        <p>
          <strong>REGEARBAY Customer Support</strong>
        </p>

        <p>
          Email:{' '}
          <a href="mailto:regearbay@gmail.com">
            regearbay@gmail.com
          </a>
        </p>

        <p>
          Website:{' '}
          <a href="https://www.regearbay.com">
            https://www.regearbay.com
          </a>
        </p>

        <p>
          This policy does not limit any rights available to customers under
          applicable Indian consumer protection laws.
        </p>
      </article>

      <SiteFooter />
    </main>
  )
}
