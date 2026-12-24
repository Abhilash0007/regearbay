import { getActiveProducts } from '@/lib/products'

export const dynamic = 'force-dynamic'

const SITE_URL = 'https://www.regearbay.com'

function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function plainText(value: string): string {
  return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

function absoluteImageUrl(value: string): string | null {
  try {
    const url = new URL(value, SITE_URL)

    if (url.protocol !== 'https:') return null

    return url.toString()
  } catch {
    return null
  }
}

function googleCondition(
  condition: string,
): 'new' | 'used' | 'refurbished' {
  const value = condition.trim().toLowerCase()

  if (value === 'new' || value === 'brand new') return 'new'
  if (value === 'refurbished') return 'refurbished'

  return 'used'
}

export async function GET() {
  const products = await getActiveProducts()

  const items = products.flatMap((product) => {
    if (
      product.status !== 'active' ||
      product.stockCount <= 0 ||
      !product.shippingEnabled ||
      !Number.isFinite(product.price) ||
      product.price <= 0
    ) {
      return []
    }

    const image = product.images?.[0]
    const imageUrl = image ? absoluteImageUrl(image) : null

    if (!imageUrl) return []

    const title = plainText(product.title).slice(0, 150)
    const description = plainText(
      product.description || product.title,
    ).slice(0, 5000)

    if (!title || !description) return []

    const productUrl =
      `${SITE_URL}/products/${encodeURIComponent(product.slug)}`

    const brand = plainText(product.brand || '').slice(0, 70)

    return [
      `    <item>
      <g:id>${escapeXml(product.id)}</g:id>
      <g:title>${escapeXml(title)}</g:title>
      <g:description>${escapeXml(description)}</g:description>
      <g:link>${escapeXml(productUrl)}</g:link>
      <g:image_link>${escapeXml(imageUrl)}</g:image_link>
      <g:availability>in_stock</g:availability>
      <g:condition>${googleCondition(product.condition)}</g:condition>
      <g:price>${product.price.toFixed(2)} INR</g:price>
      ${brand ? `<g:brand>${escapeXml(brand)}</g:brand>` : ''}
      <g:product_type>${escapeXml(product.category)}</g:product_type>
    </item>`,
    ]
  })

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>REGEARBAY Products</title>
    <link>${SITE_URL}</link>
    <description>Pre-owned gadgets on REGEARBAY</description>
${items.join('\n')}
  </channel>
</rss>`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}
