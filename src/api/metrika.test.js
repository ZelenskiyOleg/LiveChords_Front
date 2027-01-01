import { test } from 'node:test'
import assert from 'node:assert/strict'
import { viewGoal } from './metrika.js'

test('Цели открытий требуют публичную карточку, цель поиска — непустой запрос', () => {
  const view = (path, valid = true) => viewGoal(new URL(path, 'https://livechords.ru'), valid)
  assert.equal(view('/song/12345678'), 'lc_song_open')
  assert.equal(view('/song/12345678', false), undefined)
  assert.equal(view('/artist/abc?page=2'), 'lc_artist_open')
  assert.equal(view('/artists'), undefined)
  assert.equal(view('/search?q=abc', false), 'lc_search')
  assert.equal(view('/search?q=%20'), undefined)
})
