import { sql } from 'drizzle-orm'
import { boolean, date, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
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
  compareAtPrice: integer('compare_at_price'),
  condition: text('condition').notNull(),
  ownershipType: text('ownership_type').notNull().default('pre_owned'),
  billAvailable: boolean('bill_available').notNull().default(false),
  boxAvailable: boolean('box_available').notNull().default(false),
  description: text('description').notNull(),
  location: text('location').notNull().default('Bengaluru, Karnataka'),
  images: text('images').array().notNull().default(sql`ARRAY[]::text[]`),
  isFeatured: boolean('is_featured').notNull().default(false),
  status: text('status').notNull().default('active'),
  sellerPincode: text('seller_pincode'),
  whatsappNumber: text('whatsapp_number'),
  sellerWhatsappNumber: text('seller_whatsapp_number'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  userId: text('userId').notNull(),
})

export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  listingId: text('listing_id').notNull(),
  kind: text('kind').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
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
