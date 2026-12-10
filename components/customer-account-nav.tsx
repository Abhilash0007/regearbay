
import Link from 'next/link'
import {
  LayoutDashboard,
  Package,
  Tag,
  RefreshCw,
  Camera,
  Heart,
} from 'lucide-react'

const accountLinks = [
  {
    label: 'Overview',
    href: '/my-account',
    icon: LayoutDashboard,
  },
  {
    label: 'My Orders',
    href: '/my-orders',
    icon: Package,
  },
  {
    label: 'My Listings',
    href: '/my-listings',
    icon: Tag,
  },
  {
    label: 'My Trade-ins',
    href: '/my-trade-ins',
    icon: RefreshCw,
  },
  {
    label: 'My Rentals',
    href: '/my-rentals',
    icon: Camera,
  },
  {
    label: 'Wishlist',
    href: '/wishlist',
    icon: Heart,
  },
]

export function CustomerAccountNav({
  active,
}: {
  active: string
}) {
  return (
    <nav
      className="customer-account-nav"
      aria-label="Customer account navigation"
    >
      {accountLinks.map((item) => {
        const Icon = item.icon
        const isActive = active === item.href

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`customer-account-nav-link${
              isActive ? ' is-active' : ''
            }`}
            aria-current={isActive ? 'page' : undefined}
          >
            <Icon size={17} strokeWidth={1.8} />
            <span>{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
