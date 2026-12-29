import { catalogPath, getPublic } from './public.js'
import { pageSize } from '../seo/pagination.js'

// The public API returns nextOffset but no total. Probe page boundaries with
// one-item requests, then find the last nonempty page by binary search.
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

// Called only when the first search page already confirms a second page.
// Read the last page at its normal size to include the partial row count.
export async function countSearchResults(resource, q, signal, load = getPublic) {
  const read = (offset, limit) => load(catalogPath(resource, { q, offset, limit }), signal)
  const last = await lastPage(2, async page => {
    const result = await read((page - 1) * pageSize, 1)
    return result.items.length > 0
  })
  const offset = (last - 1) * pageSize
  const result = await read(offset, pageSize)
  if (!result.items.length || result.nextOffset != null) throw new Error('Результаты поиска изменились')
  return offset + result.items.length
}
