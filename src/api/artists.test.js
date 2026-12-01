import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createArtist, validateArtistPhotos, artistPhotoUrl } from './artists.js'

const photo = (size = 1, type = 'image/jpeg') => ({ size, type, name: 'Фото.jpg' })
test('Ограничения учитывают обе группы и ранее выбранные файлы', () => {
  assert.equal(validateArtistPhotos([photo(10 * 1024 ** 2)], []), '')
  assert.match(validateArtistPhotos([photo(10 * 1024 ** 2 + 1)], []), /10 МиБ/)
  assert.match(validateArtistPhotos([photo(1, 'image/gif')], []), /JPEG/)
  assert.match(validateArtistPhotos(Array.from({ length: 20 }, () => photo()), [photo()]), /20/)
  assert.match(validateArtistPhotos(Array.from({ length: 5 }, () => photo(10 * 1024 ** 2)), [photo()]), /50 МиБ/)
  assert.equal(validateArtistPhotos([], []), '')
  assert.match(validateArtistPhotos([photo()], [], 20), /20/)
  assert.equal(validateArtistPhotos([photo()], [], 19), '')
})
test('Адрес фотографии не удваивает /api и поддерживает другой домен', () => {
  assert.equal(artistPhotoUrl('https://example.org/api/photo'), 'https://example.org/api/photo')
  assert.equal(artistPhotoUrl('/api/artists/a/photos/b'), '/api/artists/a/photos/b')
  assert.equal(artistPhotoUrl('/api/artists/a/photos/b', 'https://example.org/api'), 'https://example.org/api/artists/a/photos/b')
})
test('Создание передаёт файлы по порядку, cookie и CSRF без Content-Type', async () => {
  const original = globalThis.fetch
  let calls = 0
  globalThis.fetch = async (path, options) => {
    calls++
    assert.equal(path, '/api/artists')
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.headers['X-CSRF-Token'], 'csrf')
    assert.equal(options.headers['Content-Type'], undefined)
    assert.equal(options.body.get('name'), 'Имя')
    assert.deepEqual(options.body.getAll('mainPhotos').map(f => f.name), ['1.jpg', '2.jpg'])
    assert.equal(options.body.getAll('backgroundPhotos').length, 1)
    assert.equal(options.body.has('mainPhotos[]'), false)
    return new Response(JSON.stringify({ id: 'id', name: 'Имя', songCount: 0, mainPhotoUrls: [], backgroundPhotoUrls: [] }), { status: 201 })
  }
  try {
    const result = await createArtist({ name: ' Имя ', mainPhotos: [new File(['1'], '1.jpg'), new File(['2'], '2.jpg')], backgroundPhotos: [new File(['3'], '3.jpg')] }, 'csrf')
    assert.equal(result.songCount, 0)
    assert.equal(calls, 1)
  } finally { globalThis.fetch = original }
})
test('Ошибки API сохраняют code/status и не вызывают повтор POST', async () => {
  const original = globalThis.fetch
  try {
    for (const status of [400, 401, 403, 413, 422, 503, 500, 200]) {
      let calls = 0
      globalThis.fetch = async () => { calls++; return new Response(JSON.stringify({ code: 'unknown' }), { status }) }
      await assert.rejects(createArtist({ name: 'Имя' }, 'csrf'), error => error.status === status && error.code === 'unknown')
      assert.equal(calls, 1)
    }
    globalThis.fetch = async () => { throw new TypeError('network') }
    await assert.rejects(createArtist({ name: 'Имя' }, 'csrf'), /связаться/)
  } finally { globalThis.fetch = original }
})
test('Пустое и слишком длинное имя не отправляются', async () => {
  await assert.rejects(createArtist({ name: '  ' }, 'csrf'), /200/)
  await assert.rejects(createArtist({ name: 'я'.repeat(201) }, 'csrf'), /200/)
})

test('Обновление передаёт сохраняемые фото и новые файлы без повторных запросов', async () => {
  const { updateArtist } = await import('./artists.js')
  const original = globalThis.fetch
  let calls = 0
  globalThis.fetch = async (path, options) => {
    calls++
    assert.equal(path, '/api/artists/artist-id')
    assert.equal(options.method, 'PUT')
    assert.equal(options.headers['Content-Type'], undefined)
    assert.equal(options.headers['X-CSRF-Token'], 'csrf')
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.body.get('name'), 'Обновлённый')
    assert.deepEqual(JSON.parse(options.body.get('retainedMainPhotoIds')), ['photo-id'])
    assert.deepEqual(JSON.parse(options.body.get('retainedBackgroundPhotoIds')), [])
    assert.equal(options.body.getAll('mainPhotos').length, 1)
    return new Response(JSON.stringify({ id: 'artist-id', name: 'Обновлённый', songCount: 0 }), { status: 200 })
  }
  try {
    await updateArtist('artist-id', { name: ' Обновлённый ', retainedMainPhotoIds: ['photo-id'], retainedBackgroundPhotoIds: [], mainPhotos: [new File(['1'], 'new.jpg')] }, 'csrf')
    assert.equal(calls, 1)
  } finally { globalThis.fetch = original }
})
