'use client'
import { useRouter } from 'next/navigation'
import { useRef, useState,useEffect, type ChangeEvent, type FormEvent } from 'react'
import { ArrowRight, Check, CirclePlus, ImagePlus, LoaderCircle, MapPin, MessageCircle, Pencil, Plus, ShieldCheck, Trash2, UploadCloud, X,
  LayoutDashboard,
  Package,
  ClipboardList,
  RefreshCw,
  ShoppingCart,
  Play,
  Camera,
  Bell,
  Users,
} from 'lucide-react'
import Link from 'next/link'
import { AdminCustomerDirectory } from '@/components/admin-customer-directory'
import { AdminNotificationComposer } from '@/components/admin-notification-composer'
import type { AdminCustomerView } from '@/lib/admin-customers'
import { deleteListing, reviewSellerListing, saveListing, setSellerVerification } from '@/app/actions/listings'
import type { ProductView } from '@/lib/products'
import { SiteNotifications } from '@/components/site-notifications'
import { WhatsAppConnectionPanel } from '@/components/whatsapp-connection-panel'
import type { NotificationView } from '@/lib/notifications'
import type { WhatsAppConnectionStatus } from '@/lib/whatsapp'
import { getWhatsAppPhoneNumber } from '@/lib/phone'
import { SiteHeader } from '@/components/site-header'
import { listingCategories } from '@/lib/categories'
import { SellerOrderManagement } from '@/components/order-management'
import type { orders as orderTable } from '@/lib/db/schema'
import { AdminVideoManager } from '@/components/admin-video-manager'
import type { AdminProductVideoView } from '@/lib/videos'
import { DeviceTestingForm } from '@/components/device-testing-form'
import { readDeviceTestResults } from '@/lib/device-testing'
import { uploadListingImages } from '@/lib/upload-listing-images'
import { AdminTradeInManager } from '@/components/admin-trade-in-manager'
import { AdminTradeInCatalogue } from '@/components/admin-trade-in-catalogue'
const conditions = ['Like new', 'Very good', 'Good', 'Fair']
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

type EditorListing = ProductView | null

export function AdminDashboard({ products, orders, notifications, videos, customers, customersHasMore, defaultWhatsAppNumber, whatsappStatus, whatsappClickTotal, whatsappClickLast7Days }: { products: ProductView[]; orders: (typeof orderTable.$inferSelect)[]; notifications: NotificationView[]; videos: AdminProductVideoView[]; customers: AdminCustomerView[]; customersHasMore: boolean; defaultWhatsAppNumber: string; whatsappStatus: WhatsAppConnectionStatus; whatsappClickTotal: number; whatsappClickLast7Days: number }) {
  const router = useRouter()
  const [editing, setEditing] = useState<EditorListing>(null)
  const [editorInitialStatus, setEditorInitialStatus] = useState('active')
  const [showEditor, setShowEditor] = useState(false)
  const [notice, setNotice] = useState('')
  const [deletingId, setDeletingId] = useState('')
  const [reviewingId, setReviewingId] = useState('')
  const [verifyingSellerId, setVerifyingSellerId] = useState('')
  type AdminSection =
  | 'overview'
  | 'products'
  | 'submissions'
  | 'trade-ins'
  | 'trade-in-catalogue'
  | 'orders'
  | 'videos'
  | 'whatsapp'
  | 'customers'
  | 'notifications'

const [activeSection, setActiveSection] =
  useState<AdminSection>('overview')
  const pendingListings = products.filter((product) => product.status === 'pending')
  const otherListings = products.filter((product) => product.status !== 'pending')
  const activeCount = products.filter((product) => product.status === 'active').length
  const outOfStockCount = products.filter((product) => product.status === 'out_of_stock').length
  const draftCount = products.filter((product) => product.status === 'draft').length

  // Store analytics are calculated from the seller's existing order records.
  const paidOrders = orders.filter(
    (order) =>
      order.paymentStatus === 'successful' &&
      !order.refundRequested &&
      !['refund_pending', 'refunded', 'cancelled'].includes(order.status),
  )
  const collectedSalesPaise = paidOrders.reduce(
    (total, order) => total + order.totalAmount,
    0,
  )
  const checkoutCount = new Set(
    paidOrders.map((order) => order.checkoutGroupId || order.id),
  ).size
  const unitsSold = paidOrders.reduce((total, order) => total + order.quantity, 0)
  const fulfilmentCount = paidOrders.filter((order) =>
    ['seller_confirmation', 'preparing', 'shipped', 'out_for_delivery'].includes(order.status),
  ).length

  const salesLast7Days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date()
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() - (6 - index))

    const nextDate = new Date(date)
    nextDate.setDate(nextDate.getDate() + 1)

    const amount = paidOrders
      .filter((order) => {
        const createdAt = new Date(order.createdAt)
        return createdAt >= date && createdAt < nextDate
      })
      .reduce((total, order) => total + order.totalAmount, 0)

    return {
      label: new Intl.DateTimeFormat('en-IN', { weekday: 'short' }).format(date),
      amount: amount / 100,
    }
  })

  const maxDailySales = Math.max(...salesLast7Days.map((day) => day.amount), 1)
  const recentOrders = orders.slice(0, 5)
  const inventoryValue = products
    .filter((product) => product.status === 'active')
    .reduce((total, product) => total + product.price * product.stockCount, 0)

  async function handleDelete(product: ProductView) {
    if (!window.confirm(`Delete “${product.title}” and its photos? This cannot be undone.`)) return
    setDeletingId(product.id)
    const result = await deleteListing(product.id)
    setDeletingId('')
    setNotice(result.ok ? 'Listing deleted.' : result.message)
    if (result.ok) router.refresh()
  }

  async function handleReview(product: ProductView, decision: 'approve' | 'reject') {
    if (decision === 'approve') {
      openEditor(product, 'active')
      return
    }

    setReviewingId(product.id)
    const result = await reviewSellerListing(product.id, 'reject')
    setReviewingId('')
    setNotice(result.ok ? 'Listing rejected.' : result.message)
    if (result.ok) router.refresh()
  }

  async function toggleSellerVerification(product: ProductView) {
    if (!product.sellerId) {
      setNotice('This listing has no seller account to verify.')
      return
    }
    setVerifyingSellerId(product.sellerId)
    const result = await setSellerVerification(product.sellerId, !product.sellerVerified)
    setVerifyingSellerId('')
    setNotice(result.ok
      ? product.sellerVerified ? 'Seller verification removed.' : 'Seller verified; the badge now appears on their listings.'
      : result.message)
    if (result.ok) router.refresh()
  }

  function openEditor(product: EditorListing, initialStatus = product?.status ?? 'active') {
    setEditing(product)
    setEditorInitialStatus(initialStatus)
    setShowEditor(true)
    setNotice('')
  }

 
return (
  <main className="admin-page">
    <SiteHeader isAdminUser />

    <div className="admin-dashboard-shell">
      <nav className="customer-account-nav admin-dashboard-nav" aria-label="Admin sections">
<button
          type="button"
          className={`customer-account-nav-link ${activeSection === 'overview' ? 'is-active' : ''}`}
          onClick={() => setActiveSection('overview')}
        >
          <LayoutDashboard className="admin-nav-icon" size={17} strokeWidth={1.8} aria-hidden="true" />
          Overview
        </button>

        <button
          type="button"
          className={`customer-account-nav-link ${activeSection === 'products' ? 'is-active' : ''}`}
          onClick={() => setActiveSection('products')}
        >
          <Package className="admin-nav-icon" size={17} strokeWidth={1.8} aria-hidden="true" />
          Products
        </button>

        <button
          type="button"
          className={`customer-account-nav-link ${activeSection === 'submissions' ? 'is-active' : ''}`}
          onClick={() => setActiveSection('submissions')}
        >
          <ClipboardList className="admin-nav-icon" size={17} strokeWidth={1.8} aria-hidden="true" />
          Seller submissions
          {pendingListings.length > 0 && (
            <span>{pendingListings.length}</span>
          )}
        </button>

        <button
          type="button"
          className={`customer-account-nav-link ${activeSection === 'trade-ins' ? 'is-active' : ''}`}
          onClick={() => setActiveSection('trade-ins')}
        >
          <RefreshCw className="admin-nav-icon" size={17} strokeWidth={1.8} aria-hidden="true" />
          Trade-in requests
        </button>

        <button
          type="button"
          className={`customer-account-nav-link ${activeSection === 'trade-in-catalogue' ? 'is-active' : ''}`}
          onClick={() => setActiveSection('trade-in-catalogue')}
        >
          <Package className="admin-nav-icon" size={17} strokeWidth={1.8} aria-hidden="true" />
          Trade-in catalogue
        </button>

        <button
          type="button"
          className={`customer-account-nav-link ${activeSection === 'orders' ? 'is-active' : ''}`}
          onClick={() => setActiveSection('orders')}
        >
          <ShoppingCart className="admin-nav-icon" size={17} strokeWidth={1.8} aria-hidden="true" />
          Orders
        </button>

        <button
          type="button"
          className={`customer-account-nav-link ${activeSection === 'videos' ? 'is-active' : ''}`}
          onClick={() => setActiveSection('videos')}
        >
          <Play className="admin-nav-icon" size={17} strokeWidth={1.8} aria-hidden="true" />
          Videos &amp; Reels
        </button>

        <button
          type="button"
          className={`customer-account-nav-link ${activeSection === 'whatsapp' ? 'is-active' : ''}`}
          onClick={() => setActiveSection('whatsapp')}
        >
          <MessageCircle className="admin-nav-icon" size={17} strokeWidth={1.8} aria-hidden="true" />
          WhatsApp settings
        </button>

        <button
          type="button"
          className={`customer-account-nav-link ${activeSection === 'customers' ? 'is-active' : ''}`}
          onClick={() => setActiveSection('customers')}
        >
          <Users className="admin-nav-icon" size={17} strokeWidth={1.8} aria-hidden="true" />
          Customers
        </button>

        <button
          type="button"
          className={`customer-account-nav-link ${activeSection === 'notifications' ? 'is-active' : ''}`}
          onClick={() => setActiveSection('notifications')}
        >
          <Bell className="admin-nav-icon" size={17} strokeWidth={1.8} aria-hidden="true" />
          Send notifications
        </button>

        <Link className="customer-account-nav-link" href="/admin/rentals">
          <Camera className="admin-nav-icon" size={17} strokeWidth={1.8} aria-hidden="true" />
          Camera rentals
        </Link>
</nav>

      <section className="admin-main admin-dashboard-main" aria-labelledby="admin-title">
        {notice && (
          <p className="admin-notice" role="status">
            {notice}
          </p>
        )}

        {/* OVERVIEW */}
        {activeSection === 'overview' && (
          <>
            <div className="admin-heading">
              <div>
                <p className="section-kicker">YOUR BENGALURU STORE</p>
                <h1 id="admin-title">
                  Store <em>overview.</em>
                </h1>
                <p>
                  Monitor your marketplace activity and manage your store.
                </p>
              </div>

              <button
                className="button button-dark"
                type="button"
                onClick={() => openEditor(null)}
              >
                <Plus aria-hidden="true" /> Add a listing
              </button>
            </div>

            <div className="admin-stats">
              <div>
                <span>Live listings</span>
                <strong>{activeCount.toString().padStart(2, '0')}</strong>
              </div>
              <div>
                <span>Out of stock</span>
                <strong>{outOfStockCount.toString().padStart(2, '0')}</strong>
              </div>
              <div>
                <span>Needs review</span>
                <strong>{pendingListings.length.toString().padStart(2, '0')}</strong>
              </div>
              <div>
                <span>Drafts</span>
                <strong>{draftCount.toString().padStart(2, '0')}</strong>
              </div>
              <div>
                <span>Total listings</span>
                <strong>{products.length.toString().padStart(2, '0')}</strong>
              </div>
            </div>

            <section className="admin-analytics" aria-label="Store performance analytics">
              <div className="admin-analytics-heading">
                <div>
                  <p className="section-kicker">PERFORMANCE</p>
                  <h2>Sales at a glance</h2>
                  <p>Based on successfully paid orders for this store.</p>
                </div>
                <span className="admin-analytics-period">LAST 7 DAYS</span>
              </div>

              <div className="admin-analytics-stats">
                <article className="admin-analytics-stat admin-analytics-stat-featured">
                  <span>Sales collected</span>
                  <strong>{rupees.format(collectedSalesPaise / 100)}</strong>
                  <small>Excludes refunded payments</small>
                </article>
                <article className="admin-analytics-stat">
                  <span>Paid checkouts</span>
                  <strong>{checkoutCount.toLocaleString('en-IN')}</strong>
                  <small>Grouped multi-item checkouts</small>
                </article>
                <article className="admin-analytics-stat">
                  <span>Units sold</span>
                  <strong>{unitsSold.toLocaleString('en-IN')}</strong>
                  <small>Across paid order items</small>
                </article>
                <article className="admin-analytics-stat">
                  <span>To fulfil</span>
                  <strong>{fulfilmentCount.toLocaleString('en-IN')}</strong>
                  <small>Paid items not yet delivered</small>
                </article>
                <article className="admin-analytics-stat admin-whatsapp-analytics-stat">
                  <span>WhatsApp enquiries</span>
                  <strong>{whatsappClickTotal.toLocaleString('en-IN')}</strong>
                  <small>{whatsappClickLast7Days.toLocaleString('en-IN')} clicks in the last 7 days</small>
                  <small>Product-page button clicks, not confirmed messages</small>
                </article>
              </div>

              <div className="admin-analytics-grid">
                <section className="admin-analytics-panel admin-sales-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <h3>Sales activity</h3>
                      <p>Daily paid sales · last seven days</p>
                    </div>
                    <strong>{rupees.format(salesLast7Days.reduce((sum, day) => sum + day.amount, 0))}</strong>
                  </div>

                  <div className="admin-sales-chart" role="img" aria-label={
                    'Daily sales for the last seven days: ' +
                    salesLast7Days.map((day) => `${day.label} ${rupees.format(day.amount)}`).join(', ')
                  }>
                    {salesLast7Days.map((day) => (
                      <div className="admin-sales-day" key={day.label + salesLast7Days.indexOf(day)}>
                        <span className="admin-sales-value">
                          {day.amount > 0 ? rupees.format(day.amount) : '—'}
                        </span>
                        <div className="admin-sales-bar-track">
                          <div
                            className="admin-sales-bar"
                            style={{ height: `${day.amount > 0 ? Math.max(5, (day.amount / maxDailySales) * 100) : 0}%` }}
                          />
                        </div>
                        <span className="admin-sales-label">{day.label}</span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="admin-analytics-panel admin-inventory-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <h3>Inventory health</h3>
                      <p>Current catalogue snapshot</p>
                    </div>
                    <Package size={19} aria-hidden="true" />
                  </div>

                  <div className="admin-inventory-total">
                    <strong>{products.length.toLocaleString('en-IN')}</strong>
                    <span>Total listings</span>
                  </div>

                  <div className="admin-inventory-row">
                    <span><i className="inventory-dot inventory-dot-live" /> Live listings</span>
                    <strong>{activeCount}</strong>
                  </div>
                  <div className="admin-inventory-row">
                    <span><i className="inventory-dot inventory-dot-stock" /> Out of stock</span>
                    <strong>{outOfStockCount}</strong>
                  </div>
                  <div className="admin-inventory-row">
                    <span><i className="inventory-dot inventory-dot-review" /> Awaiting review</span>
                    <strong>{pendingListings.length}</strong>
                  </div>
                  <div className="admin-inventory-row">
                    <span><i className="inventory-dot inventory-dot-draft" /> Drafts</span>
                    <strong>{draftCount}</strong>
                  </div>

                  <div className="admin-inventory-value">
                    <span>Listed stock value</span>
                    <strong>{rupees.format(inventoryValue)}</strong>
                    <small>Active listing price × available stock</small>
                  </div>
                </section>
              </div>

              <section className="admin-analytics-panel admin-recent-orders">
                <div className="admin-panel-heading">
                  <div>
                    <h3>Recent orders</h3>
                    <p>Latest store order items</p>
                  </div>
                  <button type="button" className="admin-text-action" onClick={() => setActiveSection('orders')}>
                    View all <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>

                {recentOrders.length ? (
                  <div className="admin-recent-order-list">
                    {recentOrders.map((order) => (
                      <article className="admin-recent-order" key={order.id}>
                        <div className="admin-recent-order-main">
                          <strong>{order.productTitle}</strong>
                          <span>
                            {order.customerName} · {new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(new Date(order.createdAt))}
                          </span>
                        </div>
                        <div className="admin-recent-order-side">
                          <strong>{rupees.format(order.totalAmount / 100)}</strong>
                          <span className={`status-pill status-${order.status}`}>{order.status.replaceAll('_', ' ')}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="admin-analytics-empty">Your latest orders will appear here when customers check out.</p>
                )}
              </section>
            </section>

            <SiteNotifications
              notifications={notifications}
              title="Store notifications"
              emptyText="New seller submissions and contact updates will appear here."
            />
          </>
        )}

        {/* PRODUCTS */}
        {activeSection === 'products' && (
          <>
            <div className="admin-heading">
              <div>
                <p className="section-kicker">INVENTORY MANAGEMENT</p>
                <h1 id="admin-title">
                  All <em>products.</em>
                </h1>
                <p>
                  Add, edit, manage and remove products from your marketplace.
                </p>
              </div>

              <button
                className="button button-dark"
                type="button"
                onClick={() => openEditor(null)}
              >
                <Plus aria-hidden="true" /> Add a listing
              </button>
            </div>

            <div className="admin-list-heading">
              <div>
                <h2>All gear</h2>
                <span>
                  {otherListings.length}{' '}
                  {otherListings.length === 1 ? 'listing' : 'listings'}
                </span>
              </div>
              <span>Newest first</span>
            </div>

            {otherListings.length ? (
              <div className="admin-listings">
                {otherListings.map((product) => (
                  <article className="admin-listing" key={product.id}>
                    <img
                      src={product.images[0] || '/camera-hero.png'}
                      alt={product.title}
                      className="admin-listing-image"
                    />

                    <div className="admin-listing-main">
                      <span className="product-meta">
                        {product.brand} · {product.category}
                      </span>
                      <h3>{product.title}</h3>

                      <div className="admin-listing-meta">
                        <strong>{rupees.format(product.price)}</strong>
                        <span>{product.condition}</span>
                        <span>Stock: {product.stockCount}</span>

                        <span className={`status-pill status-${product.status}`}>
                          {product.status === 'out_of_stock'
                            ? 'Out of stock'
                            : product.status}
                        </span>

                        {product.isFeatured && (
                          <span className="status-pill status-featured">
                            Featured
                          </span>
                        )}

                        {product.sellerPincode && (
                          <span>PIN {product.sellerPincode}</span>
                        )}

                        {product.sellerPincode && product.sellerId && (
                          <button
                            className={`seller-verification-admin${product.sellerVerified ? ' is-verified' : ''}`}
                            type="button"
                            disabled={verifyingSellerId === product.sellerId}
                            onClick={() => void toggleSellerVerification(product)}
                          >
                            <ShieldCheck aria-hidden="true" size={13} />
                            {product.sellerVerified
                              ? 'Verified · Remove'
                              : 'Verify seller'}
                          </button>
                        )}

                        <span>
                          {product.shippingEnabled
                            ? 'Nationwide shipping enabled'
                            : 'Local collection only'}
                        </span>

                        {getWhatsAppPhoneNumber(product.sellerWhatsappNumber) && (
                          <a
                            className="admin-seller-contact"
                            href={`https://wa.me/${getWhatsAppPhoneNumber(product.sellerWhatsappNumber)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <MessageCircle aria-hidden="true" />
                            Seller WhatsApp
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="admin-listing-actions">
                      <button
                        className="icon-button"
                        type="button"
                        aria-label={`Edit ${product.title}`}
                        onClick={() => openEditor(product)}
                      >
                        <Pencil aria-hidden="true" />
                      </button>

                      <button
                        className="icon-button danger"
                        type="button"
                        aria-label={`Delete ${product.title}`}
                        disabled={deletingId === product.id}
                        onClick={() => handleDelete(product)}
                      >
                        {deletingId === product.id ? (
                          <LoaderCircle className="spinner" aria-hidden="true" />
                        ) : (
                          <Trash2 aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="admin-empty">
                <div className="empty-icon">
                  <ImagePlus aria-hidden="true" />
                </div>
                <h3>Your first store listing starts here.</h3>
                <p>
                  Add your own inventory or approve a seller submission to
                  publish Bengaluru gear.
                </p>
                <button
                  className="button button-dark"
                  type="button"
                  onClick={() => openEditor(null)}
                >
                  <CirclePlus aria-hidden="true" /> Create a store listing
                </button>
              </div>
            )}
          </>
        )}

        {/* SELLER SUBMISSIONS */}
        {activeSection === 'submissions' && (
          <section className="admin-review-section" aria-labelledby="admin-title">
            <div className="admin-heading">
              <div>
                <p className="section-kicker">SELLER MANAGEMENT</p>
                <h1 id="admin-title">
                  Seller <em>submissions.</em>
                </h1>
                <p>
                  Review seller listings before approving them for your
                  marketplace.
                </p>
              </div>
            </div>

            <div className="admin-list-heading">
              <div>
                <h2>Pending submissions</h2>
                <span>{pendingListings.length} waiting for review</span>
              </div>
              <span>Private until approved</span>
            </div>

            {pendingListings.length ? (
              <div className="review-list">
                {pendingListings.map((product) => (
                  <article className="review-card" key={product.id}>
                    <div
                      className="review-photos"
                      aria-label={`${product.images.length} photos for ${product.title}`}
                    >
                      {product.images.slice(0, 4).map((image, index) => (
                        <img
                          key={image}
                          src={image}
                          alt={`Photo ${index + 1} of ${product.title}`}
                        />
                      ))}
                    </div>

                    <div className="review-copy">
                      <div className="review-title-row">
                        <div>
                          <span className="product-meta">
                            {product.brand} · {product.category}
                          </span>
                          <h3>{product.title}</h3>
                        </div>
                        <span className="status-pill status-pending">
                          Needs review
                        </span>
                      </div>

                      <p className="review-description">
                        {product.description}
                      </p>

                      <div className="review-facts">
                        <strong>{rupees.format(product.price)}</strong>
                        <span>{product.condition}</span>
                        <span>PIN {product.sellerPincode || 'not recorded'}</span>
                      </div>

                      <p className="review-seller">
                        Submitted by {product.sellerName || 'Marketplace seller'}
                        {product.sellerEmail ? ` · ${product.sellerEmail}` : ''}
                      </p>

                      {product.sellerId && (
                        <button
                          className={`seller-verification-admin${product.sellerVerified ? ' is-verified' : ''}`}
                          type="button"
                          disabled={verifyingSellerId === product.sellerId}
                          onClick={() => void toggleSellerVerification(product)}
                        >
                          <ShieldCheck aria-hidden="true" size={14} />
                          {product.sellerVerified
                            ? 'Verified seller · Remove'
                            : 'Verify seller account'}
                        </button>
                      )}

                      {getWhatsAppPhoneNumber(product.sellerWhatsappNumber) ? (
                        <a
                          className="review-seller-whatsapp"
                          href={`https://wa.me/${getWhatsAppPhoneNumber(product.sellerWhatsappNumber)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <MessageCircle aria-hidden="true" />
                          Seller WhatsApp: +{getWhatsAppPhoneNumber(product.sellerWhatsappNumber)}
                        </a>
                      ) : (
                        <p className="review-seller-contact-missing">
                          Seller has not added a WhatsApp number yet. They can
                          add it in My listings.
                        </p>
                      )}
                    </div>

                    <div
                      className="review-actions"
                      aria-label={`Review actions for ${product.title}`}
                    >
                      <button
                        className="button button-light"
                        type="button"
                        onClick={() => openEditor(product)}
                      >
                        Edit details
                      </button>

                      <button
                        className="button button-dark"
                        type="button"
                        disabled={reviewingId === product.id}
                        onClick={() => handleReview(product, 'approve')}
                      >
                        {reviewingId === product.id ? (
                          <LoaderCircle className="spinner" aria-hidden="true" />
                        ) : (
                          <Check aria-hidden="true" />
                        )}
                        Approve &amp; publish
                      </button>

                      <button
                        className="button button-light review-reject"
                        type="button"
                        disabled={reviewingId === product.id}
                        onClick={() => handleReview(product, 'reject')}
                      >
                        <X aria-hidden="true" /> Reject
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="review-empty">
                <ShieldCheck aria-hidden="true" />
                <p>There are no seller listings waiting for review.</p>
              </div>
            )}
          </section>
        )}

        {/* TRADE-INS */}
        {activeSection === 'trade-ins' && (
          <>
            <div className="admin-heading">
              <div>
                <p className="section-kicker">CUSTOMER REQUESTS</p>
                <h1 id="admin-title">
                  Trade-in <em>requests.</em>
                </h1>
                <p>
                  Review device details, make offers and manage verification
                  and settlement.
                </p>
              </div>
            </div>

            <AdminTradeInManager />
          </>
        )}

        {/* TRADE-IN CATALOGUE */}
        {activeSection === 'trade-in-catalogue' && (
          <>
            <div className="admin-heading">
              <div>
                <p className="section-kicker">DEVICE VALUATION</p>
                <h1 id="admin-title">
                  Trade-in <em>catalogue.</em>
                </h1>
                <p>
                  Manage indicative device values, product photos and bulk catalogue updates.
                </p>
              </div>
            </div>

            <AdminTradeInCatalogue />
          </>
        )}

        {/* ORDERS */}
        {activeSection === 'orders' && (
          <>
            <div className="admin-heading">
              <div>
                <p className="section-kicker">STORE OPERATIONS</p>
                <h1 id="admin-title">
                  Customer <em>orders.</em>
                </h1>
                <p>
                  Manage purchases and customer order updates.
                </p>
              </div>
            </div>

            <SellerOrderManagement orders={orders} />
          </>
        )}

        {/* VIDEOS */}
        {activeSection === 'videos' && (
          <>
            <div className="admin-heading">
              <div>
                <p className="section-kicker">CONTENT MANAGEMENT</p>
                <h1 id="admin-title">
                  Videos <em>& Reels.</em>
                </h1>
                <p>
                  Manage product videos and marketplace reels.
                </p>
              </div>
            </div>

            <AdminVideoManager products={products} videos={videos} />
          </>
        )}

        {/* WHATSAPP */}
        {activeSection === 'whatsapp' && (
          <>
            <div className="admin-heading">
              <div>
                <p className="section-kicker">CUSTOMER COMMUNICATION</p>
                <h1 id="admin-title">
                  WhatsApp <em>settings.</em>
                </h1>
                <p>
                  Manage your store's WhatsApp connection and notifications.
                </p>
              </div>
            </div>

            <WhatsAppConnectionPanel status={whatsappStatus} />
          </>
        )}

        {activeSection === 'customers' && (
          <>
            <div className="admin-heading">
              <div>
                <p className="section-kicker">CUSTOMER ACCOUNTS</p>
                <h1 id="admin-title">
                  Your <em>customers.</em>
                </h1>
                <p>View customer contact details and whether they currently have an active session.</p>
              </div>
            </div>
            <AdminCustomerDirectory initialCustomers={customers} initialHasMore={customersHasMore} />
          </>
        )}

        {activeSection === 'notifications' && (
          <>
            <div className="admin-heading">
              <div>
                <p className="section-kicker">CUSTOMER COMMUNICATION</p>
                <h1 id="admin-title">
                  Send a <em>notification.</em>
                </h1>
                <p>Send an in-app update to every customer account.</p>
              </div>
            </div>
            <AdminNotificationComposer />
          </>
        )}
      </section>
    </div>

    {showEditor && (
      <ListingEditor
        listing={editing}
        initialStatus={editorInitialStatus}
        defaultWhatsAppNumber={defaultWhatsAppNumber}
        onClose={() => setShowEditor(false)}
        onSaved={(savedStatus) => {
          setShowEditor(false);
          setNotice(
            editing?.status === 'pending' && savedStatus === 'active'
              ? 'Listing approved and seller notified.'
              : editing?.status === 'pending' && savedStatus === 'rejected'
                ? 'Listing rejected and seller notified.'
                : editing
                  ? 'Listing updated.'
                  : savedStatus === 'active'
                    ? 'Your listing is live.'
                    : 'Listing saved.'
          );
          router.refresh();
        }}
      />
    )}
  </main>
)

}


function ListingEditor({
  listing,
  initialStatus,
  defaultWhatsAppNumber,
  onClose,
  onSaved,
}: {
  listing: EditorListing
  initialStatus: string
  defaultWhatsAppNumber: string
  onClose: () => void
  onSaved: (savedStatus: string) => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const framesInputRef = useRef<HTMLInputElement>(null)

  const [existingImages, setExistingImages] = useState(listing?.images ?? [])
  const [files, setFiles] = useState<File[]>([])
  const [selectedFiles, setSelectedFiles] = useState('')

  const [existingImages360, setExistingImages360] = useState(
    listing?.images360 ?? [],
  )
  const [files360, setFiles360] = useState<File[]>([])
  const [previews360, setPreviews360] = useState<string[]>([])

  const [error, setError] = useState('')
  const [isPending, setIsPending] = useState(false)
  const [status, setStatus] = useState(initialStatus)
  const [isFeatured, setIsFeatured] = useState(listing?.isFeatured ?? false)
  const [shippingEnabled, setShippingEnabled] = useState(
    listing?.shippingEnabled ?? false,
  )

  useEffect(() => {
    const urls = files360.map((file) => URL.createObjectURL(file))
    setPreviews360(urls)

    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [files360])

  function chooseFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.currentTarget.files ?? [])
    const available = Math.max(0, 6 - existingImages.length)
    const accepted = selected.slice(0, available)

    setFiles(accepted)
    setSelectedFiles(accepted.map((file) => file.name).join(', '))

    setError(
      accepted.length < selected.length
        ? 'You can use up to 6 regular photos per listing.'
        : '',
    )

    event.currentTarget.value = ''
  }

  function choose360Files(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.currentTarget.files ?? [])
    const available = Math.max(
      0,
      36 - existingImages360.length - files360.length,
    )
    const accepted = selected.slice(0, available)

    setFiles360((current) => [...current, ...accepted])

    if (accepted.length < selected.length) {
      setError('You can use up to 36 360° frames per listing.')
    } else {
      setError('')
    }

    event.currentTarget.value = ''
  }

  function remove360Frame(index: number) {
    setExistingImages360((current) =>
      current.filter((_, frameIndex) => frameIndex !== index),
    )
    setError('')
  }

  function removeNew360Frame(index: number) {
    setFiles360((current) =>
      current.filter((_, frameIndex) => frameIndex !== index),
    )
    setError('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (!existingImages.length && !files.length) {
      setError('Add at least one product photo before saving this listing.')
      return
    }

    setIsPending(true)

    const formData = new FormData(event.currentTarget)

    try {
      const uploadedImages = await uploadListingImages(files, 'listings')
      const uploadedImages360 = await uploadListingImages(files360, 'listings')

      const result = await saveListing({
        id: listing?.id,
        title: String(formData.get('title') || ''),
        brand: String(formData.get('brand') || ''),
        category: String(formData.get('category') || ''),
        price: Number(formData.get('price')),
        stockCount: Number(formData.get('stockCount')),
        compareAtPrice: formData.get('compareAtPrice')
          ? Number(formData.get('compareAtPrice'))
          : null,
        condition: String(formData.get('condition') || ''),
        ownershipType: String(formData.get('ownershipType') || 'pre_owned'),
        billAvailable: formData.get('billAvailable') === 'on',
        boxAvailable: formData.get('boxAvailable') === 'on',
        description: String(formData.get('description') || ''),
        specifications: String(formData.get('specifications') || '')
          .split('\n')
          .map((item) => item.trim())
          .filter(Boolean),
        deviceTestResults: readDeviceTestResults(formData),
        whatsappNumber: String(formData.get('whatsappNumber') || ''),
        images: [...existingImages, ...uploadedImages],
        images360: [...existingImages360, ...uploadedImages360],
        isFeatured,
        status,
        shippingEnabled,
        shippingFee: Number(formData.get('shippingFee') || 0),
        handlingDays: Number(formData.get('handlingDays') || 2),
      })

      if (!result.ok) throw new Error(result.message)

      onSaved(status)
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : 'The listing could not be saved. Please try again.',
      )
    } finally {
      setIsPending(false)
    }
  }

  return (
    <div
      className="editor-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="listing-editor"
        role="dialog"
        aria-modal="true"
        aria-labelledby="editor-title"
      >
        <div className="editor-heading">
          <div>
            <p className="section-kicker">
              {listing ? 'UPDATE THE GEAR EDIT' : 'ADD TO THE EDIT'}
            </p>
            <h2 id="editor-title">{listing ? 'Edit listing' : 'New listing'}</h2>
          </div>
          <button
            className="icon-button"
            type="button"
            aria-label="Close editor"
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </button>
        </div>

        <form className="editor-form" onSubmit={handleSubmit}>
          <div className="photo-dropzone">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              multiple
              onChange={chooseFiles}
              aria-label="Upload product photos"
              hidden
            />
            <span className="upload-icon">
              <UploadCloud aria-hidden="true" />
            </span>
            <strong>Add product photos</strong>
            <small>
              JPG, PNG, WebP or AVIF · max 8 MB each · up to 6 photos
            </small>
            <button
              className="button button-light"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isPending}
            >
              <ImagePlus aria-hidden="true" /> Choose photos
            </button>
            {selectedFiles && (
              <span className="selected-files">{selectedFiles}</span>
            )}
          </div>

          {existingImages.length > 0 && (
            <div className="existing-images" aria-label="Current listing photos">
              {existingImages.map((image, index) => (
                <div className="existing-image" key={image}>
                  <img src={image} alt={`Listing photo ${index + 1}`} />
                  <button
                    type="button"
                    aria-label={`Remove photo ${index + 1}`}
                    disabled={isPending}
                    onClick={() =>
                      setExistingImages((current) =>
                        current.filter((item) => item !== image),
                      )
                    }
                  >
                    <X aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <section className="admin-360-upload" aria-labelledby="admin-360-title">
            <div className="admin-360-heading">
              <div>
                <h3 id="admin-360-title">360° product view</h3>
                <p>
                  Optional · Add up to 36 frames for interactive product rotation.
                </p>
              </div>
              <span className="admin-360-count">
                {existingImages360.length + files360.length}/36
              </span>
            </div>

            <input
              ref={framesInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              multiple
              onChange={choose360Files}
              disabled={
                existingImages360.length + files360.length >= 36 ||
                isPending
              }
              aria-label="Upload 360-degree product frames"
              hidden
            />
            <button
              className="admin-360-dropzone"
              type="button"
              onClick={() => framesInputRef.current?.click()}
              disabled={
                existingImages360.length + files360.length >= 36 ||
                isPending
              }
            >
              <UploadCloud aria-hidden="true" />
              <span>
                <strong>Choose 360° frames</strong>
                <small>JPG, PNG, WebP or AVIF · max 8 MB each</small>
              </span>
            </button>

            {(existingImages360.length > 0 || previews360.length > 0) && (
              <div className="admin-360-frames">
                {existingImages360.map((image, index) => (
                  <div className="admin-360-frame" key={image}>
                    <img
                      src={image}
                      alt={`Existing 360-degree frame ${index + 1}`}
                    />
                    <span>{index + 1}</span>
                    <button
                      type="button"
                      aria-label={`Remove existing 360-degree frame ${index + 1}`}
                      disabled={isPending}
                      onClick={() => remove360Frame(index)}
                    >
                      <X aria-hidden="true" />
                    </button>
                  </div>
                ))}

                {previews360.map((preview, index) => (
                  <div className="admin-360-frame" key={`${preview}-${index}`}>
                    <img
                      src={preview}
                      alt={`New 360-degree frame ${existingImages360.length + index + 1}`}
                    />
                    <span>{existingImages360.length + index + 1}</span>
                    <button
                      type="button"
                      aria-label={`Remove new 360-degree frame ${index + 1}`}
                      disabled={isPending}
                      onClick={() => removeNew360Frame(index)}
                    >
                      <X aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <p className="admin-360-help">
              Select frames in rotation order, starting from the front of the
              product. Existing frames are retained unless you remove them.
            </p>
          </section>

          <div className="editor-field-grid">
            <label className="form-label">
              Listing title
              <input
                name="title"
                required
                minLength={3}
                maxLength={100}
                defaultValue={listing?.title}
                placeholder="e.g. GoPro HERO11 Black"
              />
            </label>
            <label className="form-label">
              Brand
              <input
                name="brand"
                required
                maxLength={60}
                defaultValue={listing?.brand}
                placeholder="e.g. GoPro"
              />
            </label>
          </div>

          <div className="editor-field-grid">
            <label className="form-label">
              Category
              <select
                name="category"
                defaultValue={listing?.category ?? listingCategories[0]}
              >
                {listingCategories.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="form-label">
              Condition
              <select
                name="condition"
                defaultValue={listing?.condition ?? conditions[1]}
              >
                {conditions.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="editor-field-grid">
            <label className="form-label">
              Item type
              <select
                name="ownershipType"
                defaultValue={listing?.ownershipType ?? 'pre_owned'}
              >
                <option value="pre_owned">Pre-owned</option>
                <option value="new">New</option>
              </select>
            </label>
            <div className="listing-check-group">
              <label>
                <input
                  type="checkbox"
                  name="billAvailable"
                  defaultChecked={listing?.billAvailable ?? false}
                />{' '}
                Original bill available
              </label>
              <label>
                <input
                  type="checkbox"
                  name="boxAvailable"
                  defaultChecked={listing?.boxAvailable ?? false}
                />{' '}
                Original box available
              </label>
            </div>
          </div>

          <div className="editor-field-grid">
            <label className="form-label">
              Your price (₹)
              <input
                name="price"
                type="number"
                min="1"
                step="1"
                required
                defaultValue={listing?.price}
                placeholder="e.g. 18000"
              />
            </label>
            <label className="form-label">
              Original price (₹)
              <input
                name="compareAtPrice"
                type="number"
                min="1"
                step="1"
                defaultValue={listing?.compareAtPrice ?? ''}
                placeholder="Optional"
              />
            </label>
          </div>

          <label className="form-label">
            Stock quantity
            <input
              name="stockCount"
              type="number"
              min="0"
              max="1000000"
              step="1"
              required
              defaultValue={listing?.stockCount ?? 1}
            />
            <small>
              Stock is reduced after successful payment. A zero balance
              automatically marks this listing out of stock.
            </small>
          </label>

          <label className="form-label">
            Description
            <textarea
              name="description"
              required
              minLength={12}
              maxLength={2000}
              rows={4}
              defaultValue={listing?.description}
              placeholder="Share what is included, how it works and any signs of use."
            />
          </label>

          <label className="form-label">
            Key specifications
            <small>
              Optional. Add one per line as “Name: value”, such as “Resolution:
              5.3K”.
            </small>
            <textarea
              name="specifications"
              rows={4}
              maxLength={2600}
              defaultValue={listing?.specifications.join('\n')}
              placeholder={'RAM: 8 GB\nStorage: 256 GB\nProcessor: A16 Bionic'}
            />
          </label>

          <DeviceTestingForm initialResults={listing?.deviceTestResults} />

          <label className="form-label">
            Public WhatsApp contact
            <input
              name="whatsappNumber"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={24}
              pattern="[+0-9 ()-]{8,24}"
              required={status === 'active'}
              defaultValue={listing?.whatsappNumber ?? defaultWhatsAppNumber}
              placeholder="+91 98765 43210"
            />
            <small>
              Customers use this number to contact the listing. For seller
              listings, it can be the seller’s number if they opted in, or the
              store number otherwise.
            </small>
          </label>

          <section
            className="editor-shipping-settings"
            aria-label="Nationwide shipping settings"
          >
            <label>
              <input
                type="checkbox"
                checked={shippingEnabled}
                onChange={(event) =>
                  setShippingEnabled(event.target.checked)
                }
              />{' '}
              Enable nationwide shipping and Buy Now
            </label>

            {shippingEnabled ? (
              <>
                <div className="editor-field-grid">
                  <label className="form-label">
                    Shipping charge (₹)
                    <input
                      name="shippingFee"
                      type="number"
                      min="0"
                      max="1000000"
                      step="1"
                      defaultValue={listing?.shippingFee ?? 0}
                      required
                    />
                  </label>
                  <label className="form-label">
                    Dispatch handling (days)
                    <input
                      name="handlingDays"
                      type="number"
                      min="1"
                      max="30"
                      step="1"
                      defaultValue={listing?.handlingDays ?? 2}
                      required
                    />
                  </label>
                </div>
                <small>
                  Buyers see the shipping charge before payment. Courier
                  booking and rates are not integrated yet.
                </small>
              </>
            ) : (
              <small>
                Leave disabled if this item is available for Bengaluru local
                inspection and handover only.
              </small>
            )}
          </section>

          <div className="editor-field-grid">
            <label className="form-label">
              Listing status
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value="pending">Needs review</option>
                <option value="active">Live on storefront</option>
                {(listing?.status === 'active' ||
                  listing?.status === 'out_of_stock') && (
                  <option value="out_of_stock">Out of stock</option>
                )}
                <option value="draft">Keep as draft</option>
                <option value="sold">Mark as sold</option>
                <option value="rejected">Rejected</option>
              </select>
            </label>

            <label className="feature-toggle">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(event) => setIsFeatured(event.target.checked)}
              />
              <span>
                <strong>Feature this find</strong>
                <small>Give it a little extra attention</small>
              </span>
            </label>
          </div>

          {error && <p role="alert" className="form-error">{error}</p>}

          <div className="editor-footer">
            <button
              className="button button-light"
              type="button"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              className="button button-dark"
              type="submit"
              disabled={isPending}
            >
              {isPending ? (
                <LoaderCircle className="spinner" aria-hidden="true" />
              ) : (
                <Check aria-hidden="true" />
              )}
              {listing ? 'Save changes' : 'Publish listing'}{' '}
              <ArrowRight aria-hidden="true" />
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

