
import type { Metadata } from 'next'
import { DatabaseSetupNotice } from '@/components/database-unavailable'
import { ShopCatalog } from '@/components/shop-catalog'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getActiveProducts } from '@/lib/products'
import type { ProductView } from '@/lib/products'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Shop Pre-Owned Gadgets in Bengaluru | REGEARBAYBAY',
  description:
    'Explore pre-owned smartphones, cameras, laptops, gaming consoles and gadgets at great prices in Bengaluru.',
  alternates: {
    canonical: '/shop',
  },
}

export default async function ShopPage() {
  const configurationError = getDatabaseConfigurationError()

  let products: ProductView[] = []

  if (!configurationError) {
    products = await getActiveProducts()
  }

  return (
    <>
      <SiteHeader />

      {configurationError && <DatabaseSetupNotice />}

      <ShopCatalog products={products} />

      <SiteFooter />
    </>
  )
}
