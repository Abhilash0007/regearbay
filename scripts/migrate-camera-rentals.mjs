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
  throw new Error('Set DATABASE_URL before applying the camera rental migration.')
}

const client = new Client({ connectionString })
try {
  await client.connect()
  const migrations = [
    '0001_camera_rentals.sql',
    '0002_product_out_of_stock_status.sql',
    '0003_listing_condition_details.sql',
  ]
  for (const migrationName of migrations) {
    const migration = await readFile(new URL(`../lib/db/migrations/${migrationName}`, import.meta.url), 'utf8')
    await client.query(migration)
    console.log(`Applied ${migrationName}.`)
  }
  console.log('Rental tables, listing statuses, and listing condition details are ready.')
} finally {
  await client.end()
}
