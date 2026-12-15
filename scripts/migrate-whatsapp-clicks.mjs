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
if (!connectionString) {
  throw new Error('Set DATABASE_URL before applying the WhatsApp click tracking migration.')
}

const client = new Client({ connectionString })

try {
  await client.connect()

  const schema = await client.query(`
    SELECT to_regclass('products') IS NOT NULL AS has_products
  `)

  if (!schema.rows[0].has_products) {
    throw new Error('The products table was not found; no migration was applied.')
  }

  const migration = await readFile(
    new URL('../lib/db/migrations/0010_whatsapp_click_tracking.sql', import.meta.url),
    'utf8',
  )

  await client.query(migration)

  const verification = await client.query(`
    SELECT to_regclass('product_whatsapp_click_events') IS NOT NULL AS table_exists
  `)

  if (!verification.rows[0].table_exists) {
    throw new Error('Migration ran, but the WhatsApp click events table is missing.')
  }

  console.log('Applied WhatsApp click tracking migration successfully.')
} finally {
  await client.end()
}
