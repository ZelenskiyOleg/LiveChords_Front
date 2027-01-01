import { useCallback } from 'react'
import { useLocation } from 'react-router-dom'
import { findCatalogPages } from '../api/catalogPages.js'
import { catalogPageHref, pageSize } from '../seo/pagination.js'
import PageNumbers from './PageNumbers.jsx'

export default function CatalogPagination({ resource, offset, nextOffset, loading, total, q, onChange }) {
  const { pathname } = useLocation()
  const page = Math.floor(offset / pageSize) + 1
  const loadTotal = useCallback(signal => findCatalogPages(resource, signal, undefined, q), [resource, q])
  if (!offset && nextOffset == null) return null
  return <div className="catalog-pagination">
    <PageNumbers label="Страницы каталога" page={page} total={total} loadTotal={loadTotal}
      hasNext={nextOffset != null} disabled={loading}
      hrefFor={onChange ? undefined : value => catalogPageHref(pathname, value)}
      onChange={onChange && (value => onChange((value - 1) * pageSize))} />
  </div>
}
