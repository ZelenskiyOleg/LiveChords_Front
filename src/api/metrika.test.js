import { test } from 'node:test'
import assert from 'node:assert/strict'
import { afterPageTitle, viewGoal } from './metrika.js'

test('Цели открытий требуют публичную карточку, цель поиска — непустой запрос', () => {
  const view = (path, valid = true) => viewGoal(new URL(path, 'https://livechords.ru'), valid)
  assert.equal(view('/song/12345678'), 'lc_song_open')
  assert.equal(view('/song/12345678', false), undefined)
  assert.equal(view('/artist/abc?page=2'), 'lc_artist_open')
  assert.equal(view('/artists'), undefined)
  assert.equal(view('/search?q=abc', false), 'lc_search')
  assert.equal(view('/search?q=%20'), undefined)
})

test('Метрика ждёт заголовок страницы и отменяет устаревший переход', t => {
  let notify
  const doc = { title: 'LiveChords', head: { querySelector: () => null } }
  const hits = []
  const report = () => hits.push(doc.title)
  const original = globalThis.MutationObserver
  t.after(() => {
    if (original) globalThis.MutationObserver = original
    else delete globalThis.MutationObserver
  })
  globalThis.MutationObserver = class {
    constructor(callback) { notify = callback }
    observe() {}
    disconnect() { notify = null }
  }
  const cancel = afterPageTitle(doc, report)
  cancel()
  assert.equal(notify, null)
  afterPageTitle(doc, report)
  notify()
  assert.deepEqual(hits, [])
  doc.title = 'О проекте | LiveChords'
  notify()
  assert.equal(notify, null)
  assert.deepEqual(hits, [doc.title])
})

test('Поиск с noindex учитывается без ожидания смены заголовка', () => {
  const doc = { title: 'LiveChords', head: { querySelector: () => ({}) } }
  let hits = 0
  afterPageTitle(doc, () => hits++)
  assert.equal(hits, 1)
})
