import type { Metadata } from 'next'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { ShoppingListPage } from '@/components/shopping-list-page'
import { getCurrentSession } from '@/lib/access'

export const metadata: Metadata = {
  title: 'Your cart',
  description: 'Review your REGEARBAY cart and check out securely.',
  robots: { index: false, follow: true },
}

export default async function CartPage() {
  const session = await getCurrentSession()
  return (
    <div className="account-page">
      <SiteHeader />
      <ShoppingListPage kind="cart" isSignedIn={Boolean(session?.user)} email={session?.user.email ?? ''} />
      <SiteFooter />
    </div>
  )
}
