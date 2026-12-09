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
if (!connectionString) throw new Error('Set DATABASE_URL before applying the product specifications migration.')

const client = new Client({ connectionString })
try {
  await client.connect()
  const schema = await client.query("SELECT to_regclass('products') IS NOT NULL AS has_products")
  if (!schema.rows[0].has_products) {
    throw new Error('The marketplace products table was not found; no migration was applied.')
  }

  const migration = await readFile(new URL('../lib/db/migrations/0007_product_specifications.sql', import.meta.url), 'utf8')
  await client.query(migration)
  const columns = await client.query(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'products'
      AND column_name = 'specifications'
  `)
  if (columns.rows.length !== 1) {
    throw new Error('Migration ran, but schema verification found the specifications column missing.')
  }
  console.log('Applied product specifications migration.')
} finally {
  await client.end()
}
