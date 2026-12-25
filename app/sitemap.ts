import type { MetadataRoute } from 'next'
import { getActiveProducts } from '@/lib/products'
import { getAvailableCameraRentals } from '@/lib/rentals'
import { getPublishedProductVideos } from '@/lib/videos'
import { marketplaceCategories, categoryPath } from '@/lib/category-pages'

export const dynamic = 'force-dynamic'

const BASE_URL = 'https://www.regearbay.com'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages: MetadataRoute.Sitemap = [
    { url: BASE_URL, changeFrequency: 'daily', priority: 1 },
    { url: `${BASE_URL}/shop`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${BASE_URL}/rentals`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${BASE_URL}/videos`, changeFrequency: 'weekly', priority: 0.7 },
    {
      url: `${BASE_URL}/used-gopro-cameras-bangalore`,
      changeFrequency: 'daily',
      priority: 0.8,
    },
    { url: `${BASE_URL}/returns-refunds`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE_URL}/terms`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${BASE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
    ...marketplaceCategories.map((category) => ({
      url: `${BASE_URL}${categoryPath(category)}`,
      changeFrequency: 'daily' as const,
      priority: 0.8,
    })),
  ]

  try {
    const [products, rentals, videos] = await Promise.all([
      getActiveProducts().catch((error) => {
        console.error('[sitemap] Products unavailable:', error)
        return []
      }),
      getAvailableCameraRentals().catch((error) => {
        console.error('[sitemap] Rentals unavailable:', error)
        return []
      }),
      getPublishedProductVideos(null).catch((error) => {
        console.error('[sitemap] Videos unavailable:', error)
        return []
      }),
    ])

    const productPages: MetadataRoute.Sitemap = products.map((product) => ({
      url: `${BASE_URL}/products/${product.slug}`,
      lastModified: product.createdAt,
      changeFrequency: 'weekly',
      priority: 0.8,
    }))

    const rentalPages: MetadataRoute.Sitemap = rentals.map((rental) => ({
      url: `${BASE_URL}/rentals/${rental.id}`,
      lastModified: rental.updatedAt,
      changeFrequency: 'weekly',
      priority: 0.7,
    }))

    const videoPages: MetadataRoute.Sitemap = videos.map((video) => ({
      url: `${BASE_URL}/videos/${video.id}`,
      lastModified: video.createdAt,
      changeFrequency: 'monthly',
      priority: 0.6,
    }))

    return [...staticPages, ...productPages, ...rentalPages, ...videoPages]
  } catch (error) {
    console.error('[sitemap] Could not load dynamic pages:', error)
    return staticPages
  }
}
