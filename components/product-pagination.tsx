'use client'

import Link from 'next/link'

const PAGE_SIZE = 10

type ProductPaginationProps = {
  currentPage: number
  itemCount: number
  onPageChange?: (page: number) => void
  basePath?: string
  query?: Record<string, string>
}

export function ProductPagination({
  currentPage,
  itemCount,
  onPageChange,
  basePath = '/',
  query = {},
}: ProductPaginationProps) {
  const pageCount = Math.ceil(itemCount / PAGE_SIZE)
  if (pageCount <= 1) return null

  function pageHref(page: number) {
    const params = new URLSearchParams(query)
    params.set('page', String(page))
    return `${basePath}?${params.toString()}`
  }

  return (
    <nav className="product-pagination" aria-label="Product listing pages">
      {onPageChange ? (
        <button type="button" disabled={currentPage <= 1} onClick={() => onPageChange(currentPage - 1)}>Previous</button>
      ) : (
        <Link aria-disabled={currentPage <= 1} tabIndex={currentPage <= 1 ? -1 : undefined} href={pageHref(Math.max(1, currentPage - 1))}>Previous</Link>
      )}
      <span>Page {currentPage} of {pageCount}</span>
      {onPageChange ? (
        <button type="button" disabled={currentPage >= pageCount} onClick={() => onPageChange(currentPage + 1)}>Next</button>
      ) : (
        <Link aria-disabled={currentPage >= pageCount} tabIndex={currentPage >= pageCount ? -1 : undefined} href={pageHref(Math.min(pageCount, currentPage + 1))}>Next</Link>
      )}
    </nav>
  )
}
