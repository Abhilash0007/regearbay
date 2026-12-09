import type { Metadata } from 'next'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { ShoppingListPage } from '@/components/shopping-list-page'
import { getCurrentSession } from '@/lib/access'

export const metadata: Metadata = {
  title: 'Your wishlist',
  description: 'See gadgets saved to your regearbay wishlist.',
}

export default async function WishlistPage() {
  const session = await getCurrentSession()
  return (
    <div className="account-page">
      <SiteHeader />
      <ShoppingListPage kind="wishlist" isSignedIn={Boolean(session?.user)} email={session?.user.email ?? ''} />
      <SiteFooter />
    </div>
  )
}
