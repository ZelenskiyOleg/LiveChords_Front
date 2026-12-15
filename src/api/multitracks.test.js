import test from 'node:test'
import assert from 'node:assert/strict'
import { multitracks, validateTracks } from './multitracks.js'
import { archive } from './multitracksDemo.js'

test('Доступ только после определения сессии суперадминистратора', () => {
  const song = { id: 'song' }
  const admin = { profileId: 'admin', isSuperAdmin: true }
  for (const role of [null, {}, { canPrepare: true }, { isModerator: true }, { isSuperAdmin: 'false' }]) {
    assert.equal(multitracks(song, role, false), null)
  }
  assert.equal(multitracks(song, admin, true), null)
  assert.equal(multitracks(song, admin, undefined), null)
  assert.ok(multitracks(song, admin, false))
})

test('Ограничения количества, расширений, индивидуального и общего размера', () => {
  const max = 512 * 2 ** 20
  const files = (n, size = 1, name = 'test.WAV') => Array(n).fill({ name, size })
  for (const valid of [files(2), files(48), files(8, max), files(2, 1, 'a.mp3'), files(2, 1, 'a.flac')]) {
    assert.equal(validateTracks(valid), '')
  }
  for (const invalid of [files(1), files(49), files(2, 0), files(2, max + 1), files(9, max), files(2, 1, 'a.wav.exe')]) {
    assert.ok(validateTracks(invalid))
  }
})

test('Архив содержит обе дорожки с одинаковым именем и сохраняет исходные байты', async () => {
  const blob = archive(['abc', 'xyz'].map(data => ({ file: new File([data], 'test.wav') })))
  assert.equal(blob.size, 3072)
  assert.equal(await blob.slice(0, 11).text(), '01-test.wav')
  assert.equal(await blob.slice(512, 515).text(), 'abc')
  assert.equal(await blob.slice(1024, 1035).text(), '02-test.wav')
  assert.equal(await blob.slice(1536, 1539).text(), 'xyz')
})
