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
if (!connectionString) throw new Error('Set DATABASE_URL before applying the product inventory migration.')

const client = new Client({ connectionString })
try {
  await client.connect()
  const schema = await client.query(`
    SELECT to_regclass('products') IS NOT NULL AS has_products,
      to_regclass('orders') IS NOT NULL AS has_orders
  `)
  if (!schema.rows[0].has_products || !schema.rows[0].has_orders) {
    throw new Error('The marketplace products or orders table was not found; no migration was applied.')
  }

  const migration = await readFile(new URL('../lib/db/migrations/0005_product_inventory.sql', import.meta.url), 'utf8')
  await client.query(migration)
  const columns = await client.query(`
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND ((table_name = 'products' AND column_name = 'stock_count')
        OR (table_name = 'orders' AND column_name = 'stock_deducted'))
  `)
  if (columns.rows.length !== 2) {
    throw new Error('Migration ran, but schema verification found missing inventory columns.')
  }
  console.log('Applied product inventory and order reservation migration.')
} finally {
  await client.end()
}
