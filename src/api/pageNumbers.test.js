import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

test('Общая навигация показывает три первых и две последних страницы, не теряя активную', async () => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  try {
    const { default: PageNumbers } = await vite.ssrLoadModule('/src/components/PageNumbers.jsx')
    function render(page, total) {
      const html = renderToStaticMarkup(createElement(PageNumbers, { page, total, label: 'Страницы' }))
      if (total > 1) {
        assert.match(html, /aria-current="page"/)
        assert.doesNotMatch(html, />Страница /)
      }
      return [...html.matchAll(/>(\d+|…)<\//g)].map(match => match[1]).join(' ')
    }
    assert.equal(render(1, 1), '')
    assert.equal(render(1, 3), '1 2 3')
    assert.equal(render(5, 5), '1 2 3 4 5')
    assert.equal(render(1, 6), '1 2 3 … 5 6')
    assert.equal(render(1, 8), '1 2 3 … 7 8')
    assert.equal(render(9, 10), '1 2 3 … 9 10')
    assert.equal(render(50, 100), '1 2 3 … 50 … 99 100')
  } finally { await vite.close() }
})
