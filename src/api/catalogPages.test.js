import test from 'node:test'
import assert from 'node:assert/strict'
import { countSearchResults, findCatalogPages } from './catalogPages.js'

for (const count of [0, 1, 24, 25, 120, 241, 2400]) {
  test(`finds page count for ${count} items`, async () => {
    let requests = 0
    const load = async path => {
      requests++
      const params = new URL(path, 'https://example.test').searchParams
      assert.equal(params.get('limit'), '1')
      return { items: Number(params.get('offset')) < count ? [{}] : [] }
    }
    assert.equal(await findCatalogPages('songs', undefined, load), Math.max(1, Math.ceil(count / 24)))
    assert.ok(requests < 20)
  })
}

test('propagates request failure', async () => {
  await assert.rejects(findCatalogPages('songs', undefined, async () => { throw new Error('offline') }), /offline/)
})

test('counts filtered results including partial and full final pages without scanning every page', async () => {
  const q = 'Свет + мир & music'
  const signal = new AbortController().signal
  for (const count of [25, 48, 49, 96, 237, 704, 24000]) {
    let requests = 0
    const load = async (path, requestSignal) => {
      requests++
      assert.equal(requestSignal, signal)
      const { pathname, searchParams } = new URL(path, 'https://example.test')
      assert.equal(pathname, '/api/artists')
      assert.equal(searchParams.get('q'), q)
      const offset = Number(searchParams.get('offset'))
      const limit = Number(searchParams.get('limit'))
      const items = Array(Math.max(0, Math.min(count - offset, limit)))
      return { items, nextOffset: offset + limit < count ? offset + limit : null }
    }
    assert.equal(await countSearchResults('artists', q, signal, load), count)
    assert.ok(requests <= 20)
  }
})
