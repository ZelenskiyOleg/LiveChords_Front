import { test } from 'node:test'
import assert from 'node:assert/strict'

test('Главная: до загрузки данных новые песни скрыты, раздел альбомов под артистами', async () => {
  const { createServer } = await import('vite')
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  try {
    const { default: Home } = await server.ssrLoadModule('/src/pages/Home.jsx')
    const { createElement } = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { MemoryRouter } = await import('react-router-dom')
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Home)))
    const headings = [...html.matchAll(/<h[12][^>]*>(.*?)<\/h[12]>/g)].map(match => match[1])
    assert.deepEqual(headings, ['Популярные песни', 'Популярные артисты', 'Альбомы'])
    assert.doesNotMatch(html, /new-songs-title|Пока нет данных о новых песнях/)
    assert.doesNotMatch(html, /Пока нет данных об альбомах/)
    assert.equal((html.match(/<h1/g) ?? []).length, 1)
    assert.doesNotMatch(html, /href="\/album\//)
    assert.match(html, /home-catalog-heading/)
  } finally { await server.close() }
})

test('Новые песни: непустая выборка отображается существующими карточками в порядке API, пустая скрыта', async () => {
  const { createServer } = await import('vite')
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  try {
    const { RecentSongs } = await server.ssrLoadModule('/src/pages/Home.jsx')
    const { createElement } = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    assert.equal(renderToStaticMarkup(createElement(RecentSongs, { items: [] })), '')
    const items = [
      { id: 'second', title: 'Вторая песня', artistName: 'Исполнитель', addedAt: '2026-12-04T10:00:00Z' },
      { id: 'first', title: 'Первая песня', artistName: 'Другой исполнитель', addedAt: '2026-12-03T10:00:00Z' },
    ]
    const html = renderToStaticMarkup(createElement(RecentSongs, { items }))
    assert.match(html, /Новые песни/)
    assert.match(html, /music-grid/)
    assert.match(html, /music-item/)
    assert.match(html, /href="\/song\/second"/)
    assert.ok(html.indexOf('Вторая песня') < html.indexOf('Первая песня'))
    assert.doesNotMatch(html, /Пока нет данных/)
  } finally { await server.close() }
})
