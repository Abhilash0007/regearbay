import Link from 'next/link'
import { getDatabaseConfigurationError } from '@/lib/db/config'

export function DatabaseSetupNotice() {
  return (
    <p className="database-setup-notice" role="status">
      {getDatabaseConfigurationError()}
    </p>
  )
}

export function DatabaseUnavailable() {
  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="database-unavailable-title">
        <Link href="/" className="auth-logo">RE<span>:</span>GEAR</Link>
        <p className="section-kicker">SETUP REQUIRED</p>
        <h1 id="database-unavailable-title">The marketplace is unavailable.</h1>
        <p className="auth-intro">The app cannot connect to its database yet.</p>
        <DatabaseSetupNotice />
        <Link className="button button-dark auth-submit" href="/">Back to the storefront</Link>
      </section>
    </main>
  )
}
