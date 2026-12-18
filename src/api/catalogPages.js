import { getPublic } from './public.js'
import { pageSize } from '../seo/pagination.js'

// The public API returns nextOffset but no total. Probe page boundaries with
// one-item requests, then find the last nonempty page by binary search.
export async function findCatalogPages(resource, signal, load = getPublic) {
  async function exists(page) {
    const query = new URLSearchParams({ limit: '1', offset: String((page - 1) * pageSize) })
    const result = await load(`/api/${resource}?${query}`, signal)
    if (!Array.isArray(result.items)) throw new Error('Некорректный ответ каталога')
    return result.items.length > 0
  }
  if (!await exists(1)) return 1
  let low = 1, high = 2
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
