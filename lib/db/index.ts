
import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

const globalForDb = globalThis as typeof globalThis & {
  postgresPool?: Pool
}

const pool =
  globalForDb.postgresPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    min: 0,
    connectionTimeoutMillis: 15000,
    idleTimeoutMillis: 30000,
    allowExitOnIdle: false,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  })

if (process.env.NODE_ENV !== 'production') {
  globalForDb.postgresPool = pool
}

pool.on('error', (error) => {
  console.error('[Database pool error]', error)
})

export { pool }

export const db = drizzle(pool, { schema })
