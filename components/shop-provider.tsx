'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowRight, Check, CircleAlert, X } from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import {
  mergeSavedShopLists,
  removeSavedCartItems,
  updateSavedCartItem,
  updateSavedWishlistItem,
  type ShopProduct,
} from '@/app/actions/shopping'

type CartProduct = ShopProduct & { quantity: number }
type ShopNotice = {
  id: number
  message: string
  href: string
  action: string
  kind: 'success' | 'error'
}

type ShopContextValue = {
  cart: CartProduct[]
  wishlist: ShopProduct[]
  cartCount: number
  wishlistCount: number
  error: string
  addToCart: (product: ShopProduct) => void
  setCartQuantity: (productId: string, quantity: number) => void
  removeFromCart: (productId: string) => void
  clearCartItems: (productIds: string[]) => void
  toggleWishlist: (product: ShopProduct) => void
  isWishlisted: (productId: string) => boolean
  dismissError: () => void
}

const storageCartKey = 'regear-cart-v1'
const storageWishlistKey = 'regear-wishlist-v1'
const storageOwnerKey = 'regear-shop-owner-v1'
const ShopContext = createContext<ShopContextValue | null>(null)

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) as T : fallback
  } catch (error) {
    console.error('[shopping] Saved browser data could not be read.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return fallback
  }
}

export function ShopProvider({ children }: { children: ReactNode }) {
  const { data: session } = useSession()
  const [cart, setCart] = useState<CartProduct[]>([])
  const [wishlist, setWishlist] = useState<ShopProduct[]>([])
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState<ShopNotice | null>(null)
  const syncedUserId = useRef('')
  const storedOwnerId = useRef('')
  const noticeId = useRef(0)
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const showNotice = useCallback((message: string, href: string, action: string, kind: ShopNotice['kind'] = 'success') => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current)
    const id = ++noticeId.current
    setNotice({ id, message, href, action, kind })
    noticeTimer.current = setTimeout(() => setNotice((current) => current?.id === id ? null : current), 4000)
  }, [])

  const dismissNotice = useCallback(() => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current)
    noticeTimer.current = null
    setNotice(null)
  }, [])

  useEffect(() => () => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current)
  }, [])

  useEffect(() => {
    setCart(readStorage<CartProduct[]>(storageCartKey, []))
    setWishlist(readStorage<ShopProduct[]>(storageWishlistKey, []))
    try {
      storedOwnerId.current = localStorage.getItem(storageOwnerKey) ?? ''
    } catch (caught) {
      console.error('[shopping] Saved account marker could not be read.', caught instanceof Error ? { message: caught.message } : { type: 'unknown' })
    }
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready || !session?.user.id || syncedUserId.current === session.user.id) return
    const userId = session.user.id
    syncedUserId.current = userId

    void mergeSavedShopLists({
      cart: (storedOwnerId.current && storedOwnerId.current !== userId ? [] : cart)
        .map(({ id, quantity }) => ({ productId: id, quantity })),
      wishlist: (storedOwnerId.current && storedOwnerId.current !== userId ? [] : wishlist)
        .map(({ id }) => id),
    }).then((result) => {
      if (!result.ok) {
        setError(result.message)
        syncedUserId.current = ''
        return
      }
      setCart(result.lists.cart)
      setWishlist(result.lists.wishlist)
      storedOwnerId.current = userId
      try {
        localStorage.setItem(storageOwnerKey, userId)
      } catch (caught) {
        console.error('[shopping] Account marker could not be saved.', caught instanceof Error ? { message: caught.message } : { type: 'unknown' })
      }
    }).catch((caught: unknown) => {
      console.error('[shopping] Account sync failed.', caught instanceof Error ? { message: caught.message } : { type: 'unknown' })
      setError('Your saved items could not be synced. Please try again.')
      syncedUserId.current = ''
    })
  }, [cart, ready, session?.user.id, wishlist])

  useEffect(() => {
    if (!ready) return
    try {
      localStorage.setItem(storageCartKey, JSON.stringify(cart))
      localStorage.setItem(storageWishlistKey, JSON.stringify(wishlist))
    } catch (caught) {
      console.error('[shopping] Saved browser data could not be written.', caught instanceof Error ? { message: caught.message } : { type: 'unknown' })
      setError('Your browser could not save these items. Sign in to keep them in your account.')
    }
  }, [cart, ready, wishlist])

  const addToCart = useCallback((product: ShopProduct) => {
    if (product.status !== 'active' || product.stockCount < 1) {
      const message = 'This item is out of stock.'
      setError(message)
      showNotice(message, '/cart', 'Open cart', 'error')
      return
    }
    const existing = cart.find((item) => item.id === product.id)
    const nextQuantity = Math.min((existing?.quantity ?? 0) + 1, product.stockCount)
    setCart((current) => {
      return existing
        ? current.map((item) => item.id === product.id ? { ...product, quantity: nextQuantity } : item)
        : [...current, { ...product, quantity: nextQuantity }]
    })
    setError('')
    showNotice(
      existing?.quantity === nextQuantity
        ? 'You already have the maximum available quantity in your cart.'
        : `${product.title} ${existing ? 'quantity updated in' : 'added to'} your cart.`,
      '/cart',
      'View cart',
      existing?.quantity === nextQuantity ? 'error' : 'success',
    )
    if (session?.user) {
      void updateSavedCartItem(product.id, nextQuantity).then((result) => {
        if (!result.ok) {
          setError(result.message)
          showNotice(result.message, '/cart', 'View cart', 'error')
        }
      }).catch((caught: unknown) => {
        console.error('[shopping] Cart update failed.', caught instanceof Error ? { message: caught.message } : { type: 'unknown' })
        const message = 'Your cart could not be synced. Please try again.'
        setError(message)
        showNotice(message, '/cart', 'View cart', 'error')
      })
    }
  }, [cart, session?.user, showNotice])

  const setCartQuantity = useCallback((productId: string, quantity: number) => {
    const item = cart.find((entry) => entry.id === productId)
    if (!item) return
    const nextQuantity = Math.max(0, Math.min(item.stockCount, quantity))
    setCart((current) => nextQuantity === 0
      ? current.filter((entry) => entry.id !== productId)
      : current.map((entry) => entry.id === productId ? { ...entry, quantity: nextQuantity } : entry))
    setError('')
    if (session?.user) {
      void updateSavedCartItem(productId, nextQuantity).then((result) => {
        if (!result.ok) {
          setError(result.message)
          showNotice(result.message, '/cart', 'View cart', 'error')
        }
      }).catch((caught: unknown) => {
        console.error('[shopping] Cart update failed.', caught instanceof Error ? { message: caught.message } : { type: 'unknown' })
        const message = 'Your cart could not be synced. Please try again.'
        setError(message)
        showNotice(message, '/cart', 'View cart', 'error')
      })
    }
  }, [cart, session?.user, showNotice])

  const removeFromCart = useCallback((productId: string) => setCartQuantity(productId, 0), [setCartQuantity])

  const clearCartItems = useCallback((productIds: string[]) => {
    setCart((current) => current.filter((item) => !productIds.includes(item.id)))
    setError('')
    if (session?.user) {
      void removeSavedCartItems(productIds).then((result) => {
        if (!result.ok) {
          setError(result.message)
          showNotice(result.message, '/cart', 'View cart', 'error')
        }
      }).catch((caught: unknown) => {
        console.error('[shopping] Cart removal failed.', caught instanceof Error ? { message: caught.message } : { type: 'unknown' })
        const message = 'Your cart could not be synced. Please try again.'
        setError(message)
        showNotice(message, '/cart', 'View cart', 'error')
      })
    }
  }, [session?.user, showNotice])

  const toggleWishlist = useCallback((product: ShopProduct) => {
    const shouldSave = !wishlist.some((item) => item.id === product.id)
    setWishlist((current) => {
      return shouldSave
        ? [...current, product]
        : current.filter((item) => item.id !== product.id)
    })
    setError('')
    showNotice(
      shouldSave ? `${product.title} added to your wishlist.` : `${product.title} removed from your wishlist.`,
      '/wishlist',
      'View wishlist',
    )
    if (session?.user) {
      void updateSavedWishlistItem(product.id, shouldSave).then((result) => {
        if (!result.ok) {
          setError(result.message)
          showNotice(result.message, '/wishlist', 'View wishlist', 'error')
        }
      }).catch((caught: unknown) => {
        console.error('[shopping] Wishlist update failed.', caught instanceof Error ? { message: caught.message } : { type: 'unknown' })
        const message = 'Your wishlist could not be synced. Please try again.'
        setError(message)
        showNotice(message, '/wishlist', 'View wishlist', 'error')
      })
    }
  }, [session?.user, showNotice, wishlist])

  const value = useMemo<ShopContextValue>(() => ({
    cart,
    wishlist,
    cartCount: cart.reduce((total, item) => total + item.quantity, 0),
    wishlistCount: wishlist.length,
    error,
    addToCart,
    setCartQuantity,
    removeFromCart,
    clearCartItems,
    toggleWishlist,
    isWishlisted: (productId) => wishlist.some((item) => item.id === productId),
    dismissError: () => setError(''),
  }), [addToCart, cart, clearCartItems, error, removeFromCart, setCartQuantity, toggleWishlist, wishlist])

  return (
    <ShopContext.Provider value={value}>
      {children}
      {notice && (
        <div className={`shop-toast shop-toast-${notice.kind}`} key={notice.id} role={notice.kind === 'error' ? 'alert' : 'status'} aria-live={notice.kind === 'error' ? 'assertive' : 'polite'}>
          <span className="shop-toast-icon">
            {notice.kind === 'error' ? <CircleAlert size={18} aria-hidden="true" /> : <Check size={18} aria-hidden="true" />}
          </span>
          <div className="shop-toast-copy">
            <p>{notice.message}</p>
            <Link href={notice.href} onClick={dismissNotice}>{notice.action}<ArrowRight size={14} aria-hidden="true" /></Link>
          </div>
          <button type="button" className="shop-toast-dismiss" onClick={dismissNotice} aria-label="Dismiss notification">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </ShopContext.Provider>
  )
}

export function useShop() {
  const context = useContext(ShopContext)
  if (!context) throw new Error('useShop must be used within ShopProvider.')
  return context
}
