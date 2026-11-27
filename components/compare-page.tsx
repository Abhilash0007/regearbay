
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  Sparkles,
} from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'

type ComparedProduct = {
  slug: string
  id: string
  title: string
  brand: string
  category: string
  price: number
  compareAtPrice: number | null
  condition: string
  description: string
  location: string
  images: string[]
}

type Comparison = {
  overallSummary: string
  bestValueProductId: string | null
  bestValueReason: string
  recommendations: {
    productId: string
    suitableFor: string
    reason: string
  }[]
  tradeoffs: {
    productId: string
    points: string[]
  }[]
  buyerChecks: {
    productId: string
    questions: string[]
  }[]
}

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export function ComparePage({
  ids,
  isAdminUser,
}: {
  ids: string[]
  isAdminUser: boolean
}) {
  const [products, setProducts] = useState<ComparedProduct[]>([])
  const [comparison, setComparison] = useState<Comparison | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function loadComparison() {
      try {
        const response = await fetch('/api/compare', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids }),
        })

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.error || 'Unable to compare these gadgets.')
        }

        if (!cancelled) {
          setProducts(data.products)
          setComparison(data.comparison)
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Something went wrong. Please try again.',
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    if (ids.length >= 2 && ids.length <= 3) {
      loadComparison()
    } else {
      setError('Please select between 2 and 3 gadgets to compare.')
      setLoading(false)
    }

    return () => {
      cancelled = true
    }
  }, [ids])

  return (
    <main className="detail-page">
      <SiteHeader isAdminUser={isAdminUser} />

      <div className="detail-shell">
        <Link href="/#catalog" className="detail-back">
          <ArrowLeft size={16} /> Back to gadgets
        </Link>

        <div className="compare-page-heading">
          <p className="section-kicker">
            <Sparkles size={14} /> SMARTER BUYING WITH AI
          </p>
          <h1>Compare your <em>gadgets.</em></h1>
          <p>
            See the differences, understand the trade-offs and make a more
            informed choice.
          </p>
        </div>

        {loading && (
          <div className="compare-loading">
            <LoaderCircle size={30} className="compare-spinner" />
            <h2>Analysing your selected gadgets</h2>
            <p>Gemini is preparing your comparison. This may take a moment.</p>
          </div>
        )}

        {!loading && error && (
          <div className="compare-error">
            <CircleAlert size={25} />
            <h2>Comparison unavailable</h2>
            <p>{error}</p>
            <Link href="/#catalog" className="button button-dark">
              Choose gadgets <ArrowRight size={16} />
            </Link>
          </div>
        )}

        {!loading && !error && comparison && (
          <>
            <section className="compare-products">
              {products.map((product) => (
                <article className="compare-product-card" key={product.id}>
                  <div className="compare-product-image">
                    <img
                      src={product.images[0] || '/camera-hero.png'}
                      alt={product.title}
                    />
                  </div>

                  <p className="section-kicker">
                    {product.brand} · {product.category}
                  </p>

                  <h2>{product.title}</h2>

                  <strong className="compare-product-price">
                    {rupees.format(product.price)}
                  </strong>

                  {product.compareAtPrice !== null && (
                    <span className="compare-price">
                      {rupees.format(product.compareAtPrice)}
                    </span>
                  )}

                  <div className="compare-product-facts">
                    <span><BadgeCheck size={14} /> {product.condition}</span>
                    <span>{product.location || 'Bengaluru'}</span>
                  </div>

                  <p>{product.description}</p>

                  <Link
                    href={`/products/${product.slug}`}
                    className="compare-view-link"
                  >
                    View listing <ArrowRight size={14} />
                  </Link>
                </article>
              ))}
            </section>

            <section className="compare-ai-section">
              <div className="compare-ai-heading">
                <span><Sparkles size={18} /></span>
                <div>
                  <p className="section-kicker">GEMINI AI ANALYSIS</p>
                  <h2>Your comparison, simplified.</h2>
                </div>
              </div>

              <p className="compare-summary">
                {comparison.overallSummary}
              </p>

              {comparison.bestValueProductId && (
                <div className="compare-best-value">
                  <p className="section-kicker">
                    <CheckCircle2 size={15} /> BEST VALUE PICK
                  </p>
                  <h3>
                    {products.find(
                      (item) => item.id === comparison.bestValueProductId,
                    )?.title || 'Selected gadget'}
                  </h3>
                  <p>{comparison.bestValueReason}</p>
                </div>
              )}

              <div className="compare-analysis-grid">
                <section>
                  <h3>Who should choose what?</h3>
                  {comparison.recommendations.map((item, index) => {
                    const product = products.find(
                      (entry) => entry.id === item.productId,
                    )
                    if (!product) return null

                    return (
                      <article className="compare-analysis-item" key={`${item.productId}-${index}`}>
                        <h4>{product.title}</h4>
                        <strong>{item.suitableFor}</strong>
                        <p>{item.reason}</p>
                      </article>
                    )
                  })}
                </section>

                <section>
                  <h3>Trade-offs to consider</h3>
                  {comparison.tradeoffs.map((item, index) => {
                    const product = products.find(
                      (entry) => entry.id === item.productId,
                    )
                    if (!product) return null

                    return (
                      <article className="compare-analysis-item" key={`${item.productId}-${index}`}>
                        <h4>{product.title}</h4>
                        <ul>
                          {item.points.map((point, pointIndex) => (
                            <li key={pointIndex}>{point}</li>
                          ))}
                        </ul>
                      </article>
                    )
                  })}
                </section>
              </div>

              <section className="compare-buyer-checks">
                <h3>Before you buy, ask the seller</h3>
                <p>These are useful questions to verify details not confirmed by the listing.</p>

                {comparison.buyerChecks.map((item, index) => {
                  const product = products.find(
                    (entry) => entry.id === item.productId,
                  )
                  if (!product) return null

                  return (
                    <article key={`${item.productId}-${index}`}>
                      <h4>{product.title}</h4>
                      <ul>
                        {item.questions.map((question, questionIndex) => (
                          <li key={questionIndex}>{question}</li>
                        ))}
                      </ul>
                    </article>
                  )
                })}
              </section>

              <p className="compare-disclaimer">
                AI-generated guidance is based on the information provided
                in each listing. It does not verify device condition,
                specifications, battery health or seller claims. Inspect
                the gadget and confirm details with the seller before buying.
              </p>
            </section>

            <div className="compare-bottom-action">
              <Link href="/#catalog" className="button button-dark">
                Explore more gadgets <ArrowRight size={16} />
              </Link>
            </div>
          </>
        )}
      </div>

      <SiteFooter />
    </main>
  )
}
