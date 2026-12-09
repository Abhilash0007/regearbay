import { Storefront } from '@/components/storefront'
import { DatabaseSetupNotice } from '@/components/database-unavailable'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getActiveProducts } from '@/lib/products'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Buy & Sell Pre-Owned Gadgets in Bengaluru',
  description:
    'Discover quality pre-owned smartphones, cameras, gaming consoles and electronics in Bengaluru. Buy and sell trusted second-hand gadgets with regearbay.',
  alternates: {
    canonical: '/',
  },
}

export default async function HomePage() {
  if (getDatabaseConfigurationError()) {
    return (
      <>
        <DatabaseSetupNotice />
        <Storefront products={[]} isAdminUser={false} />
      </>
    )
  }

  const [products, session] = await Promise.all([getActiveProducts(), getCurrentSession()])
  return <Storefront products={products} isAdminUser={isAdminEmail(session?.user.email)} />
}
