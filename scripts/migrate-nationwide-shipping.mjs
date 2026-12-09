import { readFile } from 'node:fs/promises'
import { Client } from 'pg'

try {
  const localEnvironment = await readFile(new URL('../.env.local', import.meta.url), 'utf8')
  const migrationVariables = new Set(['DATABASE_URL', 'PGPASSWORD'])
  for (const line of localEnvironment.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (!match || !migrationVariables.has(match[1]) || process.env[match[1]] !== undefined) continue
    const [, name, rawValue] = match
    const value = rawValue.startsWith('"') && rawValue.endsWith('"')
      ? rawValue.slice(1, -1)
      : rawValue.startsWith("'") && rawValue.endsWith("'")
        ? rawValue.slice(1, -1)
        : rawValue.replace(/\s+#.*$/, '')
    process.env[name] = value
  }
} catch (error) {
  if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error
}

const connectionString = process.env.DATABASE_URL
if (!connectionString) throw new Error('Set DATABASE_URL before applying the nationwide shipping migration.')

const client = new Client({ connectionString })
try {
  await client.connect()
  const result = await client.query(`
    SELECT
      to_regclass('products') IS NOT NULL AS has_products,
      to_regclass('"user"') IS NOT NULL AS has_users,
      to_regclass('orders') IS NOT NULL AS has_orders
  `)
  const schema = result.rows[0]
  if (!schema.has_products || !schema.has_users) {
    throw new Error('The marketplace products or user table was not found; no migration was applied.')
  }
  if (schema.has_orders) {
    const existingColumns = await client.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = 'orders'
    `)
    const existingOrderColumns = new Set(existingColumns.rows.map(({ column_name }) => column_name))
    const requiredOrderColumns = ['product_id', 'buyer_id', 'seller_id', 'product_price', 'shipping_fee', 'total_amount', 'razorpay_order_id']
    if (requiredOrderColumns.some((column) => !existingOrderColumns.has(column))) {
      throw new Error('An incompatible orders table already exists; no migration was applied.')
    }
  }

  const migration = await readFile(new URL('../lib/db/migrations/0004_nationwide_shipping_orders.sql', import.meta.url), 'utf8')
  await client.query(migration)
  const updatedSchema = await client.query(`
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND ((table_name = 'products' AND column_name IN ('shipping_enabled', 'shipping_fee', 'handling_days'))
        OR (table_name = 'orders' AND column_name IN ('product_id', 'buyer_id', 'razorpay_order_id'))
        OR (table_name = 'payment_webhook_events' AND column_name = 'id'))
  `)
  if (updatedSchema.rows.length !== 7) {
    throw new Error('Migration ran, but schema verification found missing shipping/order columns.')
  }
  console.log('Applied nationwide shipping and order tables migration.')
} finally {
  await client.end()
}
