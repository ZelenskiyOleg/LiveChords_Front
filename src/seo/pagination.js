import { useSearchParams } from 'react-router-dom'

export const pageSize = 24

export function catalogPage(params) {
  const value = params.get('page')
  if (value === null) return 1
  if (!/^[1-9]\d{0,7}$/.test(value)) return null
  return Number(value)
}

export function catalogPageHref(pathname, page) {
  return page === 1 ? pathname : `${pathname}?page=${page}`
}
export function useCatalogPagination() {
  const [params, setParams] = useSearchParams()
  const page = catalogPage(params) ?? 1
  return { offset: (page - 1) * pageSize, resetPage: () => setParams({}, { replace: true }) }
}
