import assert from 'node:assert/strict'
import { test } from 'node:test'
import { saveAlbumCover } from './albums.js'
import { savePublishedSong } from './drafts.js'

const cover = new File(['cover'], 'cover.webp', { type: 'image/webp' })

test('Обложка альбома отправляется отдельным PUT с cookie и CSRF', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }))
  await saveAlbumCover('album-id', cover, 'csrf')
  const [url, options] = request.mock.calls[0].arguments
  assert.equal(url, '/api/albums/album-id/cover')
  assert.equal(options.method, 'PUT')
  assert.equal(options.credentials, 'same-origin')
  assert.deepEqual(options.headers, { 'X-CSRF-Token': 'csrf' })
  assert.equal(options.body.get('cover'), cover)
  await assert.rejects(saveAlbumCover('album-id', new File(['text'], 'cover.txt', { type: 'text/plain' }), 'csrf'), /JPEG/)
  assert.equal(request.mock.callCount(), 1)
})

test('При публикации песня и альбом передаются с разными файлами обложек', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json('song-id'))
  const album = { title: 'Альбом', releaseYear: 2026, artistId: 'artist-id', label: null, isSingle: false, songIds: [] }
  const songCover = new File(['song'], 'song.png', { type: 'image/png' })
  assert.deepEqual(await savePublishedSong(null, { title: 'Песня' }, songCover, null, 'csrf', true, { album, cover }), { id: 'song-id' })
  const [url, options] = request.mock.calls[0].arguments
  assert.equal(url, '/api/songs')
  assert.equal(options.method, 'POST')
  assert.deepEqual(JSON.parse(options.body.get('album')), album)
  assert.equal(options.body.get('albumCover'), cover)
  assert.equal(options.body.get('cover'), songCover)
  await assert.rejects(savePublishedSong('song-id', {}, null, null, 'csrf', false, { album, cover }), /только при публикации/)
  assert.equal(request.mock.callCount(), 1)
})
