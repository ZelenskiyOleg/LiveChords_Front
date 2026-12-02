import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as drafts from './drafts.js'
import { isHttpVideoUrl, normalizeVideoUrls, savePublishedSong } from './drafts.js'

test('Нормализация сохраняет порядок, удаляет пустые строки и допускает очистку массива', () => {
  assert.deepEqual(normalizeVideoUrls([' https://vk.com/video-1_2 ', '', '  ', 'https://www.youtube.com/watch?v=example']), ['https://vk.com/video-1_2', 'https://www.youtube.com/watch?v=example'])
  assert.deepEqual(normalizeVideoUrls([' ', '']), [])
  assert.deepEqual(normalizeVideoUrls(undefined), [])
})

test('Допускаются только абсолютные HTTP/HTTPS-ссылки', () => {
  for (const url of ['https://vk.com/video-1_2', 'http://example.org/video', ' HTTPS://youtube.com/watch?v=x ']) assert.equal(isHttpVideoUrl(url), true)
  for (const url of ['javascript:alert(1)', 'data:text/html,test', 'ftp://example.org', '//example.org', '/video', 'https://', 'https://exa mple.org', '', null]) assert.equal(isHttpVideoUrl(url), false)
})

test('POST и PUT передают массив внутри song, сохраняя CSRF, обложку и аудио', async () => {
  const originalFetch = globalThis.fetch
  try {
    for (const isNew of [true, false]) {
      for (const videoUrls of [['https://vk.com/video-1_2', 'https://youtube.com/watch?v=x'], []]) {
        globalThis.fetch = async (path, options) => {
          assert.equal(path, isNew ? '/api/songs' : '/api/songs/song-id')
          assert.equal(options.method, isNew ? 'POST' : 'PUT')
          assert.equal(options.credentials, 'same-origin')
          assert.equal(options.headers['X-CSRF-Token'], 'csrf')
          assert.equal(options.headers['Content-Type'], undefined)
          const song = JSON.parse(await options.body.get('song').text())
          assert.deepEqual(song.videoUrls, videoUrls)
          assert.equal(song.youtubeUrl, null)
          assert.equal(options.body.has('videoUrls'), false)
          assert.equal(await options.body.get('cover').text(), 'cover')
          assert.equal(await options.body.get('audio').text(), 'audio')
          return new Response('song-id')
        }
        await savePublishedSong('song-id', { videoUrls, youtubeUrl: 'https://youtube.com/watch?v=old' }, new Blob(['cover']), new Blob(['audio']), 'csrf', isNew)
      }
    }
  } finally { globalThis.fetch = originalFetch }
})

test('Редактор показывает старую ссылку вместе с остальными видео без повторов', () => {
  const old = 'https://youtube.com/watch?v=old'
  const other = 'https://vk.com/video-1_2'
  assert.deepEqual(drafts.getSongVideoUrls({ youtubeUrl: old }), [old])
  assert.deepEqual(drafts.getSongVideoUrls({ videoUrls: [other], youtubeUrl: old }), [other, old])
  assert.deepEqual(drafts.getSongVideoUrls({ videoUrls: [old], youtubeUrl: ` ${old} ` }), [old])
  assert.deepEqual(drafts.getSongVideoUrls({ videoUrls: [], youtubeUrl: null }), [])
})
