'use client'

import Link from 'next/link'
import { ArrowRight, Heart, Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react'
import { BuyNowCheckout } from '@/components/buy-now-checkout'
import { useShop } from '@/components/shop-provider'

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export function ShoppingListPage({ kind, isSignedIn, email }: {
  kind: 'cart' | 'wishlist'
  isSignedIn: boolean
  email: string
}) {
  const {
    cart,
    wishlist,
    error,
    addToCart,
    setCartQuantity,
    removeFromCart,
    toggleWishlist,
    clearCartItems,
    dismissError,
  } = useShop()
  const isCart = kind === 'cart'
  const items = isCart ? cart : wishlist.map((item) => ({ ...item, quantity: 1 }))
  const canCheckout = isCart && cart.length > 0 && cart.every((item) =>
    item.status === 'active' && item.stockCount >= item.quantity && item.shippingEnabled,
  )

  return (
    <main className="shopping-page">
      <header className="shopping-page-heading">
        <p className="section-kicker">YOUR regearbay ACCOUNT</p>
        <h1>{isCart ? 'Your cart.' : 'Your wishlist.'}</h1>
        <p>{isCart
          ? 'Review your items and pay for the cart in one secure checkout.'
          : 'Keep the gadgets you love together and come back when you are ready.'}</p>
      </header>

      {error && <p className="form-error shopping-error" role="alert">{error}<button type="button" onClick={dismissError} aria-label="Dismiss message">×</button></p>}

      {items.length ? (
        <div className="shopping-layout">
          <section className="shopping-items" aria-label={isCart ? 'Cart items' : 'Wishlist items'}>
            {items.map((item) => {
              const quantity = item.quantity
              const unavailable = item.status !== 'active' || item.stockCount < quantity
              return (
                <article className="shopping-item" key={item.id}>
                  <Link className="shopping-item-image" href={`/products/${item.slug}`}>
                    <img src={item.images[0] || '/camera-hero.png'} alt={item.title} />
                  </Link>
                  <div className="shopping-item-details">
                    <Link href={`/products/${item.slug}`} className="shopping-item-title">{item.title}</Link>
                    <span className="shopping-item-price">{rupees.format(item.price)}</span>
                    {unavailable && <span className="shopping-item-unavailable">Out of stock or no longer available</span>}
                    {!item.shippingEnabled && <span className="shopping-item-unavailable">Online shipping is not available for this item</span>}
                    {isCart ? (
                      <div className="shopping-item-controls">
                        <div className="shopping-quantity">
                          <button type="button" aria-label={`Decrease ${item.title} quantity`} disabled={quantity <= 1} onClick={() => setCartQuantity(item.id, quantity - 1)}><Minus size={14} /></button>
                          <span>{quantity}</span>
                          <button type="button" aria-label={`Increase ${item.title} quantity`} disabled={quantity >= item.stockCount} onClick={() => setCartQuantity(item.id, quantity + 1)}><Plus size={14} /></button>
                        </div>
                        <button className="shopping-remove" type="button" onClick={() => removeFromCart(item.id)}><Trash2 size={14} /> Remove</button>
                      </div>
                    ) : (
                      <div className="shopping-item-controls">
                        {item.status === 'active' && item.stockCount > 0 && <button className="shopping-remove" type="button" onClick={() => addToCart(item)}><ShoppingCart size={14} /> Add to cart</button>}
                        <button className="shopping-remove" type="button" onClick={() => toggleWishlist(item)}><Heart size={14} /> Remove from wishlist</button>
                      </div>
                    )}
                  </div>
                  {isCart && <strong className="shopping-item-total">{rupees.format(item.price * quantity + item.shippingFee)}</strong>}
                </article>
              )
            })}
          </section>

          {isCart && (
            <aside className="shopping-summary">
              <p className="section-kicker">ORDER SUMMARY</p>
              <h2>{cart.length} {cart.length === 1 ? 'item' : 'items'}</h2>
              <div><span>Items</span><strong>{rupees.format(cart.reduce((sum, item) => sum + item.price * item.quantity, 0))}</strong></div>
              <div><span>Shipping estimate</span><strong>{rupees.format(cart.reduce((sum, item) => sum + item.shippingFee, 0))}</strong></div>
              <div className="shopping-summary-total"><span>Subtotal estimate</span><strong>{rupees.format(cart.reduce((sum, item) => sum + item.price * item.quantity + item.shippingFee, 0))}</strong></div>
              {canCheckout ? (
                <BuyNowCheckout
                  items={cart.map(({ id, title, quantity }) => ({ id, title, quantity }))}
                  isSignedIn={isSignedIn}
                  email={email}
                  startExpanded
                  onComplete={() => clearCartItems(cart.map((item) => item.id))}
                />
              ) : (
                <p className="shopping-checkout-note">Every cart item must be in stock and eligible for nationwide shipping to check out together. Remove ineligible items or contact the seller.</p>
              )}
            </aside>
          )}
        </div>
      ) : (
        <section className="shopping-empty">
          {isCart ? <ShoppingCart aria-hidden="true" /> : <Heart aria-hidden="true" />}
          <h2>{isCart ? 'Your cart is empty.' : 'Your wishlist is empty.'}</h2>
          <p>{isCart ? 'Add a gadget to your cart and it will be ready for secure checkout.' : 'Save a few gadgets and they will be waiting here.'}</p>
          <Link className="button button-dark" href="/#catalog">Browse gadgets <ArrowRight size={16} /></Link>
        </section>
      )}
    </main>
  )
}
