export const marketplaceCategories = [
  {
    name: 'Smartphones',
    slug: 'smartphones',
    image: '/categories/smartphones.svg',
    description: 'Find smartphones from trusted local sellers, compare prices and check item details before you connect.',
    keywords: ['phone', 'smartphone', 'mobile', 'iphone', 'pixel', 'samsung'],
  },
  {
    name: 'Laptops',
    slug: 'laptops',
    image: '/categories/laptops.svg',
    description: 'Explore laptops for work, study and play, with clear condition details and Bengaluru sellers.',
    keywords: ['laptop', 'macbook', 'notebook'],
  },
  {
    name: 'Cameras',
    slug: 'cameras',
    image: '/categories/cameras.svg',
    description: 'Browse cameras and photography gear from local sellers, with listing photos and condition information.',
    keywords: ['camera', 'photography'],
  },
  {
    name: 'Action cameras',
    slug: 'action-cameras',
    image: '/categories/actioncamera.svg',
    description: 'Discover action cameras for your next trip, ride or creative project, including GoPro listings.',
    keywords: ['gopro', 'action camera', 'actioncam'],
  },
  {
    name: 'Gaming consoles',
    slug: 'gaming-consoles',
    image: '/categories/gaming.svg',
    description: 'Shop gaming consoles and gear from Bengaluru sellers, and compare listings before making your move.',
    keywords: ['console', 'gaming', 'playstation', 'xbox', 'nintendo'],
  },
  {
    name: 'Tablets',
    slug: 'tablets',
    image: '/categories/tablets.svg',
    description: 'Browse tablets for creativity, entertainment and everyday use at a smarter price.',
    keywords: ['tablet', 'ipad'],
  },
  {
    name: 'Audio',
    slug: 'audio',
    image: '/categories/accessories2.svg',
    description: 'Discover headphones, speakers and audio gear with useful condition and included-item details.',
    keywords: ['audio', 'headphone', 'earbud', 'speaker'],
  },
  {
    name: 'Drones',
    slug: 'drones',
    image: '/categories/drone.svg',
    description: 'Explore drones and aerial camera gear listed by local Bengaluru sellers.',
    keywords: ['drone'],
  },
  {
    name: 'Accessories',
    slug: 'accessories',
    image: '/categories/accessories.svg',
    description: 'Find useful tech accessories, from chargers and cases to everyday add-ons.',
    keywords: ['accessor', 'charger', 'case', 'cable'],
  },
  {
    name: 'Other',
    slug: 'other',
    image: '/categories/gadgets.svg',
    description: 'Explore more quality-tested gadgets and tech finds from the Bengaluru marketplace.',
    keywords: [],
  },
] as const

export type MarketplaceCategory = (typeof marketplaceCategories)[number]

export function getMarketplaceCategory(slug: string): MarketplaceCategory | undefined {
  return marketplaceCategories.find((category) => category.slug === slug)
}

export function matchesMarketplaceCategory(
  product: { category: string; title: string; brand: string },
  category: MarketplaceCategory,
) {
  if (product.category === category.name) return true

  if (category.name === 'Cameras') {
    return product.category === 'Action cameras'
  }

  if (category.name === 'Action cameras') {
    const text = `${product.title} ${product.brand} ${product.category}`.toLowerCase()
    return category.keywords.some((keyword) => text.includes(keyword))
  }

  return false
}

export function categoryPath(category: MarketplaceCategory) {
  return `/category/${category.slug}`
}
