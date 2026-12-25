import { readFile } from 'node:fs/promises'
import { Client } from 'pg'

if (!process.argv.includes('--apply')) {
  console.log('No database changes made.')
  console.log('Use --apply to run the migration.')
  process.exit(0)
}

try {
  const env = await readFile(new URL('../.env.local', import.meta.url), 'utf8')

  for (const line of env.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?(DATABASE_URL)\s*=\s*(.*?)\s*$/)
    if (!match || process.env.DATABASE_URL !== undefined) continue

    let value = match[2]
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    } else {
      value = value.replace(/\s+#.*$/, '')
    }

    process.env.DATABASE_URL = value
  }
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is missing.')
}

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 15000,
})

try {
  await client.connect()

  const migration = await readFile(
    new URL('../lib/db/migrations/0013_trade_in_request_catalogue.sql', import.meta.url),
    'utf8',
  )

  await client.query('BEGIN')
  await client.query(migration)

  const result = await client.query(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'trade_in_requests'
      AND column_name = 'catalogue_device_id'
  `)

  if (result.rowCount !== 1) {
    throw new Error('catalogue_device_id column was not created.')
  }

  await client.query('COMMIT')
  console.log('Trade-in request catalogue association migration applied.')
} catch (error) {
  await client.query('ROLLBACK').catch(() => {})
  console.error('Migration failed:', error.message)
  process.exitCode = 1
} finally {
  await client.end()
}
