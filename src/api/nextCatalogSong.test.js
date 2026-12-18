import test from 'node:test'
import assert from 'node:assert/strict'
import { nextCatalogSong } from '../components/nextCatalogSong.js'

test('выбирает следующую песню с аудио, пропуская песни без записи', async () => {
  const songs = [
    { id: 'a', audioUrl: '/a' }, { id: 'b', audioUrl: null },
    { id: 'c' }, { id: 'd' }, { id: 'e', audioUrl: '/e' },
  ]
  const checked = []
  const result = await nextCatalogSong(songs, 'a', async song => {
    checked.push(song.id)
    return { audioUrl: song.id === 'd' ? '/d' : null }
  }, new AbortController().signal)
  assert.equal(result.song.id, 'd')
  assert.deepEqual(checked, ['c', 'd'])
  assert.equal(await nextCatalogSong(songs, 'e', () => { throw Error('unexpected') }, new AbortController().signal), null)
})

test('отмена во время проверки не запускает следующую песню', async () => {
  const request = new AbortController()
  const result = await nextCatalogSong([{ id: 'a' }, { id: 'b' }], 'a', async () => {
    request.abort()
    return { audioUrl: '/b' }
  }, request.signal)
  assert.equal(result, null)
})
