import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { MapPin, ShieldCheck, Sparkles } from 'lucide-react'
import { SellListingForm } from '@/components/sell-listing-form'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'

export const metadata: Metadata = {
  title: 'Sell your gear in Bengaluru',
  description: 'List your pre-loved gadget in Bengaluru. Verify your PIN code and submit it privately for admin review.',
  robots: { index: false, follow: true },
}

export default async function SellPage() {
  if (getDatabaseConfigurationError()) return <DatabaseUnavailable />

  const session = await getCurrentSession()
  if (!session?.user) redirect('/sign-in?next=%2Fsell')
  if (isAdminEmail(session.user.email)) redirect('/admin')

  return (
    <main className="sell-page">
      <SiteHeader />
      <div className="sell-shell">
        <section className="sell-intro" aria-labelledby="sell-title">
          <p className="section-kicker">SELL LOCAL, SELL THOUGHTFULLY</p>
          <h1 id="sell-title">Give good gear <em>another go.</em></h1>
          <p className="sell-intro-copy">Pass your camera, audio gear or everyday gadget on to someone nearby. Every listing is PIN-verified for Bengaluru and reviewed before it can go live.</p>
          <div className="sell-steps">
            <div><span className="sell-step-icon"><MapPin aria-hidden="true" /></span><span><strong>Confirm your area</strong><small>We check your PIN code is in Bengaluru.</small></span></div>
            <div><span className="sell-step-icon"><Sparkles aria-hidden="true" /></span><span><strong>Share the real details</strong><small>Add photos, condition and a fair asking price.</small></span></div>
            <div><span className="sell-step-icon"><ShieldCheck aria-hidden="true" /></span><span><strong>Admin review first</strong><small>Your listing stays private until it is approved.</small></span></div>
          </div>
          <div className="sell-local-note"><ShieldCheck aria-hidden="true" /><p><strong>Made for Bengaluru.</strong><br />Your PIN code and WhatsApp number stay private to the admin. Public listings show Bengaluru and the store&apos;s contact number.</p></div>
        </section>
        <SellListingForm sellerId={session.user.id} />
      </div>
      <SiteFooter />
    </main>
  )
}
