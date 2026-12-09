import { ProductCard } from '@/components/product-card'
import type { ProductView } from '@/lib/products'

export function RelatedProducts({ products }: { products: ProductView[] }) {
  if (products.length !== 2) return null

  return (
    <section className="related-products" aria-labelledby="related-products-title">
      <div className="related-products-heading">
        <p className="section-kicker">MORE IN THIS CATEGORY</p>
        <h2 id="related-products-title">You might also like</h2>
      </div>
      <div className="product-grid">
        {products.map((product) => <ProductCard key={product.id} product={product} />)}
      </div>
    </section>
  )
}
