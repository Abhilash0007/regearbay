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
if (!connectionString) throw new Error('Set DATABASE_URL before applying the product trust and questions migration.')

const client = new Client({ connectionString })
try {
  await client.connect()
  const schema = await client.query(`
    SELECT to_regclass('products') IS NOT NULL AS has_products,
      to_regclass('"user"') IS NOT NULL AS has_users
  `)
  if (!schema.rows[0].has_products || !schema.rows[0].has_users) {
    throw new Error('The marketplace products or user table was not found; no migration was applied.')
  }

  const migration = await readFile(new URL('../lib/db/migrations/0009_product_trust_and_questions.sql', import.meta.url), 'utf8')
  await client.query(migration)
  const result = await client.query(`
    SELECT to_regclass('product_questions') IS NOT NULL AS has_questions,
      EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND table_name = 'products'
          AND column_name = 'device_test_results'
      ) AS has_device_tests,
      EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND table_name = 'user'
          AND column_name = 'is_seller_verified'
      ) AS has_seller_verification
  `)
  if (!result.rows[0].has_questions || !result.rows[0].has_device_tests || !result.rows[0].has_seller_verification) {
    throw new Error('Migration ran, but one or more product trust features are missing.')
  }
  console.log('Applied product trust and questions migration.')
} finally {
  await client.end()
}
