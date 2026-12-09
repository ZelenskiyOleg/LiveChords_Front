import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildMusicLinks, getMusicServiceLinks, isMusicLink } from './musicLinks.js'
import { savePublishedSong } from './drafts.js'

test('Ссылки нормализуются, пустые поля очищаются', () => {
  assert.deepEqual(buildMusicLinks({ appleMusic: ' https://music.apple.com/ru/song/123 ', vkMusic: '' }), { appleMusic: 'https://music.apple.com/ru/song/123' })
  assert.deepEqual(buildMusicLinks(), {})
})
test('Проверяются протокол, домен сервиса и отсутствие учётных данных', () => {
  for (const url of ['javascript:alert(1)', 'http://music.apple.com/song/123', 'https://music.apple.com.evil.test/song/123', 'https://user@music.apple.com/song/123', 'https://music.apple.com/']) {
    assert.equal(isMusicLink('appleMusic', url), false)
    assert.throws(() => buildMusicLinks({ appleMusic: url }))
  }
  assert.equal(isMusicLink('yandexMusic', 'https://music.yandex.ru/album/1/track/2'), true)
  assert.equal(isMusicLink('vkMusic', 'https://vk.com/music/album/1'), true)
})
test('Кнопки ведут на прямые ссылки; YouTube берётся из существующих видео', () => {
  const links = getMusicServiceLinks({ musicLinks: { appleMusic: 'https://music.apple.com/ru/song/123' }, videoUrls: ['https://vimeo.com/1', 'https://youtu.be/abc'] })
  assert.deepEqual(links.map(link => link.url), ['https://music.apple.com/ru/song/123', 'https://youtu.be/abc'])
  assert.deepEqual(getMusicServiceLinks({ musicLinks: { appleMusic: 'javascript:alert(1)' } }), [])
})

test('Создание и редактирование передают musicLinks в JSON песни, включая очистку', async () => {
  const originalFetch = globalThis.fetch
  try {
    for (const isNew of [true, false]) {
      for (const musicLinks of [{ appleMusic: 'https://music.apple.com/ru/song/123' }, {}]) {
        globalThis.fetch = async (path, options) => {
          assert.equal(options.method, isNew ? 'POST' : 'PUT')
          assert.equal(options.headers['X-CSRF-Token'], 'csrf')
          const song = JSON.parse(await options.body.get('song').text())
          assert.deepEqual(song.musicLinks, musicLinks)
          return new Response('song-id')
        }
        await savePublishedSong('song-id', { musicLinks, videoUrls: [] }, null, null, 'csrf', isNew)
      }
    }
  } finally { globalThis.fetch = originalFetch }
})

test('Spotify появляется среди ссылок только при корректном адресе', () => {
  const valid = 'https://open.spotify.com/track/123'
  assert.deepEqual(getMusicServiceLinks({ musicLinks: { spotify: valid } }), [{ key: 'spotify', label: 'Spotify', url: valid }])
  assert.deepEqual(getMusicServiceLinks({ musicLinks: { spotify: 'https://open.spotify.com.example/track/123' } }), [])
  assert.deepEqual(getMusicServiceLinks({ musicLinks: {} }), [])
})
