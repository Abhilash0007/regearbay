import type { Metadata } from 'next'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: 'Learn how REGEARBAY handles account, marketplace listing and camera rental information.',
  alternates: { canonical: '/privacy' },
}

export default function PrivacyPage() {
  return (
    <main className="legal-page">
      <SiteHeader />
      <article className="legal-content">
        <p className="section-kicker">YOUR INFORMATION</p>
        <h1>Privacy <em>policy.</em></h1>
        <p className="legal-updated">REGEARBAY marketplace · Bengaluru, Karnataka</p>
        <h2>Information you provide</h2>
        <p>When you create an account, REGEARBAY stores your name and email address to provide account and sign-in features. When you submit a listing, we use the product details, photos, Bengaluru PIN code and seller contact details you provide to review and manage that listing.</p>
        <h2>What is visible to others</h2>
        <p>Approved listings can display their product details, photos, asking price, condition and marketplace location. Seller PIN codes are private and provided only for administration. A seller’s WhatsApp number is displayed on the listing only when the seller opts in; otherwise, the listing may show the store contact number.</p>
        <h2>Photos and direct contact</h2>
        <p>Listing photos are stored by our image-hosting provider so they can be shown with your listing. If you choose to contact a seller through WhatsApp, you leave REGEARBAY and that conversation is handled by WhatsApp and the other participant.</p>
        <h2>Camera rental requests</h2>
        <p>When you request a camera rental, REGEARBAY uses your name, phone number, address, selected government ID type, requested pickup and return times, and account details to review and manage the booking. Booking details are accessible to the REGEARBAY administrator and to you through your account. We do not collect or store a government ID number or ID image; you must show the selected ID in person at pickup. The camera’s exact pickup location is shown on its rental page.</p>
        <h2>Language translation</h2>
        <p>Optional Kannada and Hindi translations are provided by Google Translate. When you select a language, Google Translate may process page text to provide the translation, subject to <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google’s privacy policy</a>. Your language choice is saved in this browser.</p>
        <h2>Your choices</h2>
        <p>You can update your seller contact details through your listings page. Listings and accounts are managed by the REGEARBAY administrator. For a privacy question or request, contact the marketplace administrator.</p>
        <h2>Updates</h2>
        <p>This policy may be updated as marketplace features change. The latest version will be available on this page.</p>
      </article>
      <SiteFooter />
    </main>
  )
}
