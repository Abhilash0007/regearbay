'use client'

import { useMemo, useState } from 'react'
import { LoaderCircle, Search, Users } from 'lucide-react'
import { loadMoreAdminCustomers } from '@/app/actions/admin-customers'
import type { AdminCustomerView } from '@/lib/admin-customers'

function formatRegistrationDate(value: Date) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value))
}

export function AdminCustomerDirectory({
  initialCustomers,
  initialHasMore,
}: {
  initialCustomers: AdminCustomerView[]
  initialHasMore: boolean
}) {
  const [customers, setCustomers] = useState(initialCustomers)
  const [hasMore, setHasMore] = useState(initialHasMore)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return customers
    return customers.filter((customer) =>
      `${customer.name} ${customer.email} ${customer.phone ?? ''}`.toLowerCase().includes(query),
    )
  }, [customers, search])

  async function loadMore() {
    setIsLoading(true)
    setError('')
    try {
      const result = await loadMoreAdminCustomers(customers.length)
      if (!result.ok) {
        setError(result.message)
        return
      }
      setCustomers((current) => [...current, ...result.customers])
      setHasMore(result.hasMore)
    } catch {
      setError('Customers could not be loaded. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <section className="admin-customer-directory" aria-labelledby="admin-customers-title">
      <div className="admin-customer-toolbar">
        <label className="admin-customer-search">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Search customers</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
            placeholder="Search name, email or phone"
          />
        </label>
        <span className="admin-customer-total">{customers.length} loaded</span>
      </div>

      {filteredCustomers.length ? (
        <div className="admin-customer-table-wrap">
          <table className="admin-customer-table">
            <thead>
              <tr>
                <th scope="col">Customer</th>
                <th scope="col">Phone</th>
                <th scope="col">Account</th>
                <th scope="col">Registered</th>
              </tr>
            </thead>
            <tbody>
              {filteredCustomers.map((customer) => (
                <tr key={customer.id}>
                  <td>
                    <strong>{customer.name || 'Customer'}</strong>
                    <a href={`mailto:${customer.email}`}>{customer.email}</a>
                  </td>
                  <td>
                    {customer.phone
                      ? <a href={`tel:${customer.phone.replace(/[^\d+]/g, '')}`}>{customer.phone}</a>
                      : <span className="admin-customer-missing">Not provided</span>}
                  </td>
                  <td>
                    <span className={`admin-customer-status${customer.isLoggedIn ? ' is-online' : ''}`}>
                      {customer.isLoggedIn ? 'Logged in' : 'Signed out'}
                    </span>
                  </td>
                  <td>{formatRegistrationDate(customer.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="admin-customer-empty">
          <Users size={20} aria-hidden="true" />
          {customers.length ? 'No customers match your search.' : 'No customer accounts yet.'}
        </p>
      )}

      {error && <p className="form-error" role="alert">{error}</p>}
      {hasMore && (
        <button className="button button-light admin-customer-load-more" type="button" onClick={() => void loadMore()} disabled={isLoading}>
          {isLoading ? <LoaderCircle className="spinner" size={16} aria-hidden="true" /> : null}
          Load more customers
        </button>
      )}
    </section>
  )
}
