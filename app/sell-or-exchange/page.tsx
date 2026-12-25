
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import {
  ArrowRightLeft,
  ShieldCheck,
  ClipboardCheck,
  Wallet,
} from 'lucide-react'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { DatabaseUnavailable } from '@/components/database-unavailable'
import { TradeInForm } from '@/components/trade-in-form'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getActiveProducts } from '@/lib/products'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { tradeInDeviceCatalogue } from '@/lib/db/schema'

export const metadata: Metadata = {
  title: 'Sell or Exchange Your Old Gadgets in Bengaluru',
  description:
    'Sell or exchange your old smartphones, laptops, cameras and gadgets with REGEARBAY. Get a final valuation after physical inspection in Bengaluru.',
  robots: { index: false, follow: true },
}

export default async function SellOrExchangePage() {
  if (getDatabaseConfigurationError()) {
    return <DatabaseUnavailable />
  }

  const session = await getCurrentSession()

  if (!session?.user) {
    redirect('/sign-in?next=%2Fsell-or-exchange')
  }

  if (isAdminEmail(session.user.email)) {
    redirect('/admin')
  }

  const [activeProducts, catalogue] = await Promise.all([
    getActiveProducts(),
    db.select({
      id: tradeInDeviceCatalogue.id,
      category: tradeInDeviceCatalogue.category,
      brand: tradeInDeviceCatalogue.brand,
      model: tradeInDeviceCatalogue.model,
      variant: tradeInDeviceCatalogue.variant,
      basePrice: tradeInDeviceCatalogue.basePrice,
      imageUrl: tradeInDeviceCatalogue.imageUrl,
    })
      .from(tradeInDeviceCatalogue)
      .where(eq(tradeInDeviceCatalogue.isActive, true)),
  ])

  return (
    <main className="trade-in-page">
      <SiteHeader />

      <div className="trade-in-shell">
        <section className="trade-in-intro">
          <p className="section-kicker">
            UPGRADE YOUR TECH THE SMART WAY
          </p>

          <h1>
            Your old gear.
            <br />
            <em>New possibilities.</em>
          </h1>

          <p className="trade-in-description">
            Turn your unused gadgets into value. Sell your device to REGEARBAY
            or exchange it when upgrading to something better.
          </p>

          <div className="trade-in-benefits">
            <div>
              <span><ArrowRightLeft /></span>
              <div>
                <strong>Sell or exchange</strong>
                <small>Choose what works for you.</small>
              </div>
            </div>

            <div>
              <span><ClipboardCheck /></span>
              <div>
                <strong>Physical inspection</strong>
                <small>Final value confirmed after checking your device.</small>
              </div>
            </div>

            <div>
              <span><Wallet /></span>
              <div>
                <strong>Transparent settlement</strong>
                <small>Payment or exchange settlement after verification.</small>
              </div>
            </div>
          </div>

          <div className="trade-in-security-note">
            <ShieldCheck />
            <p>
              <strong>Your device details stay private.</strong>
              <br />
              Your request is reviewed by REGEARBAY. No device is accepted
              or payment promised before physical inspection.
            </p>
          </div>
        </section>

        <TradeInForm
          userId={session.user.id}
          products={activeProducts}
          catalogue={catalogue}
        />
      </div>

      <SiteFooter />
    </main>
  )
}
