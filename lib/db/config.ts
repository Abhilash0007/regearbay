export function getDatabaseConfigurationError(): string | null {
  const connectionString = process.env.DATABASE_URL?.trim()
  if (!connectionString) {
    return 'The marketplace database is not configured. Set DATABASE_URL to a PostgreSQL connection URL with a password.'
  }

  let url: URL
  try {
    url = new URL(connectionString)
  } catch {
    return 'DATABASE_URL must be a valid PostgreSQL connection URL with a password.'
  }

  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    return 'DATABASE_URL must be a PostgreSQL connection URL with a password.'
  }

  if (!url.password && !url.searchParams.get('password') && !process.env.PGPASSWORD) {
    return 'DATABASE_URL must include a PostgreSQL password. Add the database password to the connection URL or set PGPASSWORD.'
  }

  return null
}
