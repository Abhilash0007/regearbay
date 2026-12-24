
import type { Metadata } from 'next'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { ShoppingListPage } from '@/components/shopping-list-page'
import { CustomerAccountNav } from '@/components/customer-account-nav'
import { getCurrentSession, isAdminEmail } from '@/lib/access'

export const metadata: Metadata = {
  title: 'Your wishlist',
  description: 'See gadgets saved to your REGEARBAY wishlist.',
  robots: { index: false, follow: true },
}

export default async function WishlistPage() {
  const session = await getCurrentSession()

  const isCustomer =
    Boolean(session?.user) &&
    !isAdminEmail(session?.user.email)

  return (
    <div className="account-page">
      <SiteHeader />

      {isCustomer && (
        <div className="account-main">
          <CustomerAccountNav active="/wishlist" />
        </div>
      )}

      <ShoppingListPage
        kind="wishlist"
        isSignedIn={Boolean(session?.user)}
        email={session?.user.email ?? ''}
      />

      <SiteFooter />
    </div>
  )
}
