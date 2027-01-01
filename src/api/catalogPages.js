import { catalogPath, getPublic } from './public.js'
import { pageSize } from '../seo/pagination.js'

// Для списков без общего количества проверяем границы страниц.
export async function findCatalogPages(resource, signal, load = getPublic, q = '') {
  async function exists(page) {
    const query = new URLSearchParams({ limit: '1', offset: String((page - 1) * pageSize) })
    if (q) query.set('q', q)
    const result = await load(`/api/${resource}?${query}`, signal)
    if (!Array.isArray(result.items)) throw new Error('Некорректный ответ каталога')
    return result.items.length > 0
  }
  if (!await exists(1)) return 1
  return lastPage(1, exists)
}

export async function lastPage(low, exists) {
  let high = low * 2
  while (await exists(high)) {
    low = high
    high *= 2
    if (high > 2 ** 25) throw new Error('Слишком много страниц каталога')
  }
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2)
    if (await exists(mid)) low = mid
    else high = mid
  }
  return low
}

export function searchPagePath(resource, q, page) {
  const path = catalogPath(resource, { q, limit: pageSize, offset: (page - 1) * pageSize })
  return page === 1 ? path + '&includeTotal=true' : path
}
