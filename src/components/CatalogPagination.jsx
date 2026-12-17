import { useEffect, useState } from 'react'
import { Pagination as HeroPagination } from '@heroui/react'
import { useNavigate, useLocation } from 'react-router-dom'
import { findCatalogPages } from '../api/catalogPages.js'
import { catalogPageHref, pageSize } from '../seo/pagination.js'
import { Pagination } from './ApiState.jsx'

export default function CatalogPagination({ resource, offset, nextOffset, loading }) {
  const [total, setTotal] = useState(null)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const page = Math.floor(offset / pageSize) + 1
  useEffect(() => {
    const controller = new AbortController()
    findCatalogPages(resource, controller.signal).then(
      value => { if (!controller.signal.aborted) setTotal(value) },
      () => { if (!controller.signal.aborted) setTotal(null) },
    )
    return () => controller.abort()
  }, [resource])
  if (total === null || page > total) return <Pagination hidePageLabel offset={offset} nextOffset={nextOffset} loading={loading} />
  return <div className="catalog-pagination">
    <HeroPagination aria-label="Страницы каталога" total={total} page={page} boundaries={2} siblings={2}
      isDisabled={loading} variant="light" radius="sm" showControls
      onChange={value => navigate(catalogPageHref(pathname, value))} />
  </div>
}
