import { sql } from 'drizzle-orm'
import { bigint, boolean, date, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'
import type { DeviceTestResults } from '@/lib/device-testing'

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
  phone: text('phone'),
  isSellerVerified: boolean('is_seller_verified').notNull().default(false),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expiresAt').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId').notNull().references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt'),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  createdAt: timestamp('createdAt').defaultNow(),
  updatedAt: timestamp('updatedAt').defaultNow(),
})

export const products = pgTable('products', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  brand: text('brand').notNull(),
  category: text('category').notNull(),
  price: integer('price').notNull(),
  stockCount: integer('stock_count').notNull().default(1),
  compareAtPrice: integer('compare_at_price'),
  condition: text('condition').notNull(),
  ownershipType: text('ownership_type').notNull().default('pre_owned'),
  billAvailable: boolean('bill_available').notNull().default(false),
  boxAvailable: boolean('box_available').notNull().default(false),
  description: text('description').notNull(),
  specifications: text('specifications').array().notNull().default(sql`ARRAY[]::text[]`),
  deviceTestResults: jsonb('device_test_results').$type<DeviceTestResults>().notNull().default({}),
  location: text('location').notNull().default('Bengaluru, Karnataka'),
  images: text('images').array().notNull().default(sql`ARRAY[]::text[]`),
  images360: text('images_360').array().notNull().default(sql`ARRAY[]::text[]`),
  isFeatured: boolean('is_featured').notNull().default(false),
  status: text('status').notNull().default('active'),
  sellerPincode: text('seller_pincode'),
  whatsappNumber: text('whatsapp_number'),
  sellerWhatsappNumber: text('seller_whatsapp_number'),
  shippingEnabled: boolean('shipping_enabled').notNull().default(false),
  shippingFee: integer('shipping_fee').notNull().default(0),
  handlingDays: integer('handling_days').notNull().default(2),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  userId: text('userId').notNull(),
})

export const productVideos = pgTable('product_videos', {
  id: text('id').primaryKey(),
  productId: text('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  videoUrl: text('video_url').notNull().unique(),
  caption: text('caption').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('product_videos_created_idx').on(table.createdAt),
  index('product_videos_product_idx').on(table.productId),
])

export const productVideoLikes = pgTable('product_video_likes', {
  videoId: text('video_id').notNull().references(() => productVideos.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  primaryKey({ columns: [table.videoId, table.userId] }),
  index('product_video_likes_user_idx').on(table.userId),
])

export const productVideoComments = pgTable('product_video_comments', {
  id: text('id').primaryKey(),
  videoId: text('video_id').notNull().references(() => productVideos.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  body: text('body').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('product_video_comments_video_created_idx').on(table.videoId, table.createdAt),
])

export const productQuestions = pgTable('product_questions', {
  id: text('id').primaryKey(),
  productId: text('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  askerId: text('asker_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  question: text('question').notNull(),
  answer: text('answer'),
  answeredById: text('answered_by_id').references(() => user.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  answeredAt: timestamp('answered_at', { withTimezone: true }),
}, (table) => [
  index('product_questions_product_created_idx').on(table.productId, table.createdAt),
])

export const orders = pgTable('orders', {
  id: text('id').primaryKey(),
  productId: text('product_id').notNull().references(() => products.id, { onDelete: 'restrict' }),
  buyerId: text('buyer_id').notNull().references(() => user.id, { onDelete: 'restrict' }),
  sellerId: text('seller_id').notNull().references(() => user.id, { onDelete: 'restrict' }),
  productTitle: text('product_title').notNull(),
  productPrice: bigint('product_price', { mode: 'number' }).notNull(),
  quantity: integer('quantity').notNull().default(1),
  shippingFee: bigint('shipping_fee', { mode: 'number' }).notNull(),
  totalAmount: bigint('total_amount', { mode: 'number' }).notNull(),
  status: text('status').notNull().default('pending_payment'),
  paymentStatus: text('payment_status').notNull().default('pending'),
  refundRequested: boolean('refund_requested').notNull().default(false),
  stockDeducted: boolean('stock_deducted').notNull().default(false),
  checkoutGroupId: text('checkout_group_id'),
  razorpayOrderId: text('razorpay_order_id'),
  razorpayPaymentId: text('razorpay_payment_id'),
  customerName: text('customer_name').notNull(),
  customerEmail: text('customer_email').notNull(),
  customerPhone: text('customer_phone').notNull(),
  addressLine1: text('address_line_1').notNull(),
  addressLine2: text('address_line_2'),
  city: text('city').notNull(),
  state: text('state').notNull(),
  pincode: text('pincode').notNull(),
  handlingDays: integer('handling_days').notNull(),
  courierName: text('courier_name'),
  trackingNumber: text('tracking_number'),
  trackingUrl: text('tracking_url'),
  reservedUntil: timestamp('reserved_until', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('orders_buyer_created_idx').on(table.buyerId, table.createdAt),
  index('orders_seller_created_idx').on(table.sellerId, table.createdAt),
  index('orders_checkout_group_idx').on(table.checkoutGroupId),
  index('orders_status_idx').on(table.status),
  uniqueIndex('orders_active_product_idx').on(table.productId).where(sql`${table.status} = 'pending_payment'`),
])

export const tradeInDeviceCatalogue = pgTable(
  'trade_in_device_catalogue',
  {
    id: text('id').primaryKey(),
    category: text('category').notNull(),
    brand: text('brand').notNull(),
    model: text('model').notNull(),
    variant: text('variant').notNull(),
    releaseYear: integer('release_year'),
    basePrice: integer('base_price'),
    imageUrl: text('image_url'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('trade_in_catalogue_device_unique').on(
      table.category,
      table.brand,
      table.model,
      table.variant,
    ),
    index('trade_in_catalogue_category_idx').on(table.category),
  ],
)

export const tradeInRequests = pgTable('trade_in_requests', {
  id: text('id').primaryKey(),

  // Customer and request details
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),

  requestType: text('request_type').notNull(), // sell | exchange
  category: text('category').notNull(),
  brand: text('brand').notNull(),
  model: text('model').notNull(),
  variant: text('variant'),
  catalogueDeviceId: text('catalogue_device_id')
    .references(() => tradeInDeviceCatalogue.id, { onDelete: 'set null' }),
  purchaseYear: integer('purchase_year'),

  // Device condition
  deviceCondition: text('device_condition').notNull(),
  deviceIssues: text('device_issues'),
  accessories: text('accessories').array().notNull().default(sql`ARRAY[]::text[]`),
  billAvailable: boolean('bill_available').notNull().default(false),
  boxAvailable: boolean('box_available').notNull().default(false),
  photos: text('photos').array().notNull().default(sql`ARRAY[]::text[]`),

  // Bengaluru contact and collection details
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull(),
  pincode: text('pincode').notNull(),
  area: text('area').notNull(),

  // Exchange details
  requestedProductId: text('requested_product_id')
    .references(() => products.id, { onDelete: 'restrict' }),

  // Admin valuation and inspection
  status: text('status').notNull().default('submitted'),
  estimatedOffer: integer('estimated_offer'),
  finalOffer: integer('final_offer'),
  adminNote: text('admin_note'),
  reviewedById: text('reviewed_by_id')
    .references(() => user.id, { onDelete: 'set null' }),

  inspectionAt: timestamp('inspection_at', { withTimezone: true }),
  offerAcceptedAt: timestamp('offer_accepted_at', { withTimezone: true }),
  deviceReceivedAt: timestamp('device_received_at', { withTimezone: true }),
  verifiedAt: timestamp('verified_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),

  // Settlement tracking
  settlementStatus: text('settlement_status').notNull().default('not_required'),
  settlementMethod: text('settlement_method'),
  settlementReference: text('settlement_reference'),

  // Link to the resulting purchase, if exchanged
  orderId: text('order_id')
    .references(() => orders.id, { onDelete: 'set null' }),

  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('trade_in_requests_user_created_idx').on(table.userId, table.createdAt),
  index('trade_in_requests_status_created_idx').on(table.status, table.createdAt),
  index('trade_in_requests_pincode_idx').on(table.pincode),
  index('trade_in_requests_order_idx').on(table.orderId),
])

export const paymentWebhookEvents = pgTable('payment_webhook_events', {
  id: text('id').primaryKey(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const cartItems = pgTable('cart_items', {
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  productId: text('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  quantity: integer('quantity').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  primaryKey({ columns: [table.userId, table.productId] }),
  index('cart_items_user_created_idx').on(table.userId, table.createdAt),
])

export const wishlistItems = pgTable('wishlist_items', {
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  productId: text('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  primaryKey({ columns: [table.userId, table.productId] }),
  index('wishlist_items_user_created_idx').on(table.userId, table.createdAt),
])

export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  listingId: text('listing_id'),
  kind: text('kind').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  imageUrl: text('image_url'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const cameraRentals = pgTable('camera_rentals', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  specifications: text('specifications').array().notNull().default(sql`ARRAY[]::text[]`),
  dailyRate: integer('daily_rate').notNull(),
  images: text('images').array().notNull().default(sql`ARRAY[]::text[]`),
  pickupLocation: text('pickup_location').notNull(),
  availabilityStart: date('availability_start').notNull(),
  availabilityEnd: date('availability_end'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('camera_rentals_active_idx').on(table.isActive),
])

export const cameraRentalBookings = pgTable('camera_rental_bookings', {
  id: text('id').primaryKey(),
  rentalId: text('rental_id').notNull().references(() => cameraRentals.id, { onDelete: 'restrict' }),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  customerName: text('customer_name').notNull(),
  phone: text('phone').notNull(),
  address: text('address').notNull(),
  idType: text('id_type').notNull(),
  idWillBeShownAtPickup: boolean('id_will_be_shown_at_pickup').notNull(),
  pickupAt: timestamp('pickup_at', { withTimezone: true }).notNull(),
  returnAt: timestamp('return_at', { withTimezone: true }).notNull(),
  status: text('status').notNull().default('pending'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('camera_rental_bookings_rental_schedule_idx').on(table.rentalId, table.pickupAt, table.returnAt),
  index('camera_rental_bookings_user_created_idx').on(table.userId, table.createdAt),
  index('camera_rental_bookings_status_idx').on(table.status),
])


export const productWhatsappClickEvents = pgTable('product_whatsapp_click_events', {
  id: text('id').primaryKey(),
  productId: text('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('product_whatsapp_click_events_created_idx').on(table.createdAt),
  index('product_whatsapp_click_events_product_created_idx').on(table.productId, table.createdAt),
])
