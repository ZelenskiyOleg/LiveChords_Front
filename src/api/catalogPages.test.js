import test from 'node:test'
import assert from 'node:assert/strict'
import { findCatalogPages } from './catalogPages.js'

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
