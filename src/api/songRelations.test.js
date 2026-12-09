import { test } from 'node:test'
import assert from 'node:assert/strict'
import { changeRelation, loadOriginalSongPage, relationTarget, relationsPath, nextRelationOffset } from './songRelations.js'

test('Направление удаления для обоих массивов', () => {
  const item = { songId: 'other', type: 'translation' }
  assert.deepEqual(relationTarget('current', 'originals', item), ['current', 'translation', 'other'])
  assert.deepEqual(relationTarget('current', 'versions', item), ['other', 'translation', 'current'])
})
test('Независимые страницы: короткая последняя, полная допускает следующую', () => {
  assert.equal(relationsPath('id', 24), '/api/songs/id/relations?limit=24&offset=24')
  assert.equal(nextRelationOffset([], 24), null)
  assert.equal(nextRelationOffset(Array(23), 0), null)
  assert.equal(nextRelationOffset(Array(24), 24), 48)
})
test('Поиск оригинала исключает каверы и переводы и сохраняет обложку и пагинацию', async () => {
  const fetchBefore = globalThis.fetch
  const path = '/api/songs?q=Орлы'
  const original = { id: 'original', title: 'Орлы', coverUrl: '/cover' }
  const signal = new AbortController().signal
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(options.signal, signal)
      if (url === path) return Response.json({
        items: [original, { id: 'cover' }, { id: 'translation' }],
        nextOffset: 24,
      })
      return Response.json({
        isCover: url.endsWith('/cover'),
        isTranslation: url.endsWith('/translation'),
      })
    }
    assert.deepEqual(await loadOriginalSongPage(path, signal), { items: [original], nextOffset: 24 })
  } finally { globalThis.fetch = fetchBefore }
})

test('PUT и DELETE передают сессию и CSRF без тела; 204 не читается', async () => {
  const original = globalThis.fetch
  try {
    for (const method of ['PUT', 'DELETE']) {
      globalThis.fetch = async (path, options) => {
        assert.equal(path, '/api/songs/version/relations/cover/original')
        assert.equal(options.method, method)
        assert.equal(options.credentials, 'same-origin')
        assert.equal(options.headers['X-CSRF-Token'], 'token')
        assert.equal(options.body, undefined)
        assert.equal(options.headers['Idempotency-Key'], undefined)
        return { status: 204 }
      }
      await changeRelation(method, 'version', 'cover', 'original', 'token')
    }
  } finally { globalThis.fetch = original }
})
test('Ошибки API и сети дают понятные сообщения', async () => {
  const original = globalThis.fetch
  try {
    for (const status of [400, 401, 403, 404, 422, 503]) {
      globalThis.fetch = async () => ({ status, json: async () => ({ code: status === 422 ? 'song_relation_cycle' : undefined }) })
      await assert.rejects(changeRelation('PUT', 'v', 'cover', 'o', 't'), error => error.status === status && /[А-Яа-я]/.test(error.message))
    }
    for (const code of ['self_song_relation', 'invalid_song_relation_type', 'invalid_relation_pagination']) {
      globalThis.fetch = async () => ({ status: 422, json: async () => ({ code }) })
      await assert.rejects(changeRelation('PUT', 'v', 'cover', 'o', 't'), error => error.code === code)
    }
    globalThis.fetch = async () => { throw new Error('network') }
    await assert.rejects(changeRelation('PUT', 'v', 'cover', 'o', 't'), /подключение/)
  } finally { globalThis.fetch = original }
})

test('Карточка: посетителю доступны списки, управление — только с canPrepare и CSRF', async () => {
  const { createServer } = await import('vite')
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  try {
    const { default: SongRelations } = await server.ssrLoadModule('/src/components/SongRelations.jsx')
    const { createElement } = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    for (const session of [null, { canPrepare: false, csrfToken: 't' }, { canPrepare: true }, ...['editor', 'moderator', 'super_admin'].map(role => ({ role, canPrepare: true, csrfToken: 't' }))]) {
      const html = renderToStaticMarkup(createElement(SongRelations, { song: { id: 'current', isCover: true }, session }))
      assert.match(html, /Связанные песни/)
      assert.doesNotMatch(html, /<h[23]/)
      assert.match(html, /Загрузка/)
      assert.equal(html.includes('Добавить оригинал этой песни'), Boolean(session?.canPrepare && session.csrfToken))
    }
  } finally { await server.close() }
})

test('Строка связи: фото исполнителя, название и аудио с управлением', async () => {
  const { createServer } = await import('vite')
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  try {
    const { RelationSongRow } = await server.ssrLoadModule('/src/components/SongRelations.jsx')
    const { createElement } = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { MemoryRouter } = await import('react-router-dom')
    const item = { songId: 'version', type: 'cover', title: 'Песня', artistName: 'Исполнитель', languageName: 'Русский' }
    const serviceLinks = [
      { key: 'yandexMusic', label: 'Яндекс Музыка', url: 'https://music.yandex.ru/album/1/track/2' },
      { key: 'appleMusic', label: 'Apple Music', url: 'https://music.apple.com/ru/song/123' },
      { key: 'youtube', label: 'YouTube', url: 'https://youtu.be/abc' },
      { key: 'vkMusic', label: 'VK Музыка', url: 'https://vk.com/music/album/1' },
    ]
    const render = (audioUrl, links = serviceLinks, session = null, busy = false) => renderToStaticMarkup(createElement(MemoryRouter, null,
      createElement(RelationSongRow, { item, audioUrl, session, busy, onDelete: () => {}, durationSeconds: 185, serviceLinks: links, photoUrl: '/artist-photo.jpg' })))
    const html = render('/audio.mp3')
    assert.match(html, /artist-photo.jpg/)
    assert.match(html, /Песня/)
    assert.match(html, /Исполнитель/)
    assert.match(html, /<audio[^>]*hidden=""[^>]*preload="none"/)
    assert.match(html, /song-audio-controls/)
    assert.match(html, /audio-scrubber/)
    assert.match(html, /Воспроизвести аудио/)
    assert.match(html, /3:05/)
    for (const link of serviceLinks) assert.ok(html.includes(`href="${link.url}" target="_blank" rel="noopener noreferrer"`))
    for (const link of serviceLinks) {
      assert.ok(html.includes(`href="/music-services.svg?v=2#${link.key}"`))
      assert.ok(html.includes(`title="${link.label}"`))
      assert.ok(!html.includes(`>${link.label}</a>`))
    }
    assert.doesNotMatch(render(null, []), /song-relation-services/)
    assert.doesNotMatch(html, /Русский/)
    assert.doesNotMatch(render(null), /<audio/)
    for (const session of [null, { canPrepare: true, csrfToken: 't' }, { isSuperAdmin: true, canPrepare: true }, { isSuperAdmin: true, canPrepare: false, csrfToken: 't' }]) {
      assert.doesNotMatch(render(null, [], session), /song-relation-menu/)
    }
    const admin = { isSuperAdmin: true, canPrepare: true, csrfToken: 't' }
    const adminHtml = render('/audio.mp3', serviceLinks, admin)
    assert.match(adminHtml, /<button[^>]*aria-label="Действия с версией «Песня»"[^>]*aria-haspopup="true"[^>]*aria-expanded="false"/)
    assert.match(render(null, [], admin, true), /<button[^>]*disabled=""[^>]*aria-label="Действия с версией/)
  } finally { await server.close() }
})

test('Запуск аудио ставит остальные дорожки на паузу', async () => {
  const { pauseOtherAudio } = await import('../components/audioPlayback.js')
  const paused = []
  const current = { pause: () => paused.push('current') }
  const top = { pause: () => paused.push('top') }
  const version = { pause: () => paused.push('version') }
  const audios = [current, top, version]
  for (const active of audios) {
    paused.length = 0
    active.ownerDocument = { querySelectorAll: selector => { assert.equal(selector, 'audio'); return audios } }
    pauseOtherAudio(active)
    assert.equal(paused.length, 2)
    assert.ok(!paused.includes(audios.indexOf(active) === 0 ? 'current' : active === top ? 'top' : 'version'))
  }
})
