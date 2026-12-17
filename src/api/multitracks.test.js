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
  for (const valid of [files(1), [{ name: "Бас", size: 1, file: { name: "bass.wav" } }], files(2), files(48), files(8, max), files(2, 1, 'a.mp3'), files(2, 1, 'a.flac')]) {
    assert.equal(validateTracks(valid), '')
  }
  for (const invalid of [files(0), files(49), files(2, 0), files(2, max + 1), files(9, max), files(2, 1, 'a.wav.exe')]) {
    assert.ok(validateTracks(invalid))
  }
})

test('Архив содержит обе дорожки с одинаковым именем и сохраняет исходные байты', async () => {
  const blob = await archive(['abc', 'xyz'].map(data => ({ file: new File([data], 'test.wav') })))
  assert.equal(blob.type, 'application/zip')
  assert.equal(await blob.slice(30, 44).text(), '01-test.wavabc')
  assert.equal(await blob.slice(74, 88).text(), '02-test.wavxyz')
  const end = new DataView(await blob.slice(-22).arrayBuffer())
  assert.equal(end.getUint32(0, true), 0x06054b50)
  assert.equal(end.getUint16(10, true), 2)
  assert.equal(end.getUint32(16, true), 88)
})
