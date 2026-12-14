import { test } from 'node:test'
import assert from 'node:assert/strict'

test('Главная показывает скелетоны только в разделах популярных песен и артистов до загрузки данных', async () => {
  const { createServer } = await import('vite')
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  try {
    const { default: Home } = await server.ssrLoadModule('/src/pages/Home.jsx')
    const { createElement } = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { MemoryRouter } = await import('react-router-dom')
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Home)))
    assert.match(html, /<video[^>]*aria-hidden="true"/)
    assert.match(html, /<source src="\/wsora-202612132110\.webm"[^>]*media="\(min-width: 1024px\)"/)
    assert.match(html, /<source src="\/wsora-202612132110\.mp4" type="video\/mp4"\s*\/>/)
    assert.doesNotMatch(html, /<video[^>]*autoplay/i)
    assert.match(html, /<h1[^>]*>Live<span class="liveset-brand-accent">Chords<\/span> для <span class="sr-only">Медиа команды<\/span>/)
    assert.match(html, /class="text-rotate-sr-only">Вокалистов</)
    assert.match(html, /LiveChords — библиотека песен и аккордов для команд прославления\./)
    const headings = [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map(match => match[1].replace(/<[^>]+>/g, ''))
    assert.match(html, /<h2 id="catalog-title"><a[^>]*href="\/musics"[^>]*>Популярные песни<\/a>/)
    assert.match(html, /<h2 id="popular-artists-title"><a[^>]*href="\/artists"[^>]*>Популярные артисты<\/a>/)
    assert.deepEqual(headings, ['Популярные песни', 'Популярные артисты'])
    const loadingSections = [...html.matchAll(/<section\b[^>]*aria-labelledby="([^"]+)"[^>]*>(.*?)<\/section>/g)]
    assert.deepEqual(loadingSections.map(([, id, content]) => [id, /home-skeleton-image/.test(content)]), [
      ['home-title', false], ['catalog-title', true], ['popular-artists-title', true],
    ])
    assert.doesNotMatch(html, /Пока нет данных об альбомах/)
    assert.equal((html.match(/<h1/g) ?? []).length, 1)
    assert.doesNotMatch(html, /href="\/album\//)
    assert.match(html, /home-catalog-heading/)

    const { PublicData } = await server.ssrLoadModule('/src/api/publicData.js')
    const renderHome = selection => renderToStaticMarkup(createElement(MemoryRouter, null,
      createElement(PublicData.Provider, { value: { '/api/home': selection } }, createElement(Home))))
    const empty = renderHome({ songs: [], artists: [] })
    assert.match(empty, /В подборке пока нет песен/)
    assert.match(empty, /В подборке пока нет групп/)
    const daily = renderHome({
      songs: [{ id: '2', title: 'Вторая песня' }, { id: '1', title: 'Первая песня' }],
      artists: [{ id: '3', name: 'Выбранная группа', songCount: 2 }],
    })
    assert.match(daily, /Вторая песня.*Первая песня.*Выбранная группа/s)
    assert.doesNotMatch(daily, /home-skeleton-image|В подборке пока нет/)
  } finally { await server.close() }
})
