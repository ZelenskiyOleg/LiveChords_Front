import test from 'node:test'
import assert from 'node:assert/strict'
import { multitracks, previewPeaks, validateTracks } from './multitracks.js'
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
  const tracks = ['abc', 'xyz'].map(data => ({ file: new File([data], 'test.wav') }))
  const blob = await archive({ tracks })
  assert.equal(blob.type, 'application/zip')
  assert.equal(await blob.slice(30, 44).text(), '01-test.wavabc')
  assert.equal(await blob.slice(74, 88).text(), '02-test.wavxyz')
  const end = new DataView(await blob.slice(-22).arrayBuffer())
  assert.equal(end.getUint32(0, true), 0x06054b50)
  assert.equal(end.getUint16(10, true), 3)
  const directory = end.getUint32(16, true)
  assert.equal(await blob.slice(118, 134).text(), 'arrangement.json')
  const manifest = JSON.parse(await blob.slice(134, directory).text())
  assert.deepEqual(manifest.sections, [])
  assert.deepEqual(manifest.tracks.map(t => t.path), ['01-test.wav', '02-test.wav'])
})

test('Сервер сохраняет файл по частям и при переименовании получает только метаданные', async t => {
  const api = multitracks({ id: 'song' }, { isSuperAdmin: true, csrfToken: 'token' }, false)
  const parts = new Map()
  const chunk = 8 * 1024 * 1024
  const file = new File([new Uint8Array(chunk), 'end'], 'guitar.wav')
  const root = '/api/livetracks'
  const list = root + '/songs/song/arrangements'
  const requests = []
  t.mock.method(globalThis, 'fetch', async (url, { method, headers, body }) => {
    requests.push(method + ' ' + url)
    if (method !== 'GET') assert.equal(headers['X-CSRF-Token'], 'token')
    if (url === root + '/uploads') {
      assert.deepEqual(JSON.parse(body), { filename: file.name, size: file.size })
      return Response.json('track')
    }
    if (url.includes('/chunks/')) {
      if (method === 'GET') return new Response(parts.get(url))
      parts.set(url, body)
      return new Response(null, { status: 204 })
    }
    if (method === 'DELETE') return new Response(null, { status: 204 })
    const data = JSON.parse(body)
    assert.equal(data.tracks[0].id, 'track')
    assert.equal('file' in data.tracks[0], false)
    return Response.json({ ...data, id: 'arr', revision: method === 'POST' ? 1 : 2 })
  })
  const progress = []
  const item = await api.save({ name: 'Тест', tracks: [{ file, name: 'Гитара' }] }, n => progress.push(n))
  assert.deepEqual([...parts.values()].map(p => p.size), [chunk, 3])
  assert.equal(progress.at(-1), 100)
  assert.equal(requests.at(-1), 'POST ' + list)
  const selected = await api.load({ ...item, tracks: [...item.tracks, { size: 1 }] }, [0])
  assert.equal(selected.tracks[1].file, undefined)
  assert.equal(await selected.tracks[0].file.slice(chunk).text(), 'end')
  requests.length = 0
  const updated = await api.save({ ...item, name: 'Новое', tracks: [selected.tracks[0]] })
  await api.remove(updated)
  assert.deepEqual(requests, ['PUT ' + list + '/arr/1', 'DELETE ' + list + '/arr/2'])
})

test('Серверные ошибки не переключают редактор на локальное хранилище', async t => {
  const api = multitracks({ id: 'song' }, { isSuperAdmin: true, csrfToken: 'token' }, false)
  const item = { id: 'a', revision: 1, tracks: [{ id: 'b', size: 10 }] }
  const responses = [new Response('short'), new Response(null, { status: 409 }), new Response(null, { status: 403 })]
  t.mock.method(globalThis, 'fetch', async () => responses.shift())
  await assert.rejects(api.load(item), /incomplete/)
  await assert.rejects(api.remove(item), /conflict/)
  await assert.rejects(api.list(), /session/)
})

test('Структура ZIP относится к конкретной аранжировке и сохраняет повторные части', async () => {
  const sections = ['Припев', 'Куплет', 'Припев'].map((name, i) => ({
    id: String(i), name, startSeconds: 1.5 + i * 8, endSeconds: 9.5 + i * 8,
  }))
  const track = { file: new File(['abc'], 'бас.wav'), group: 'g', offsetSeconds: 0.5, color: '#abcdef', level: 70 }
  const item = { name: 'Концерт', bpm: 125, musicalKey: 'A', tracks: [track], groups: { g: { name: 'Ритм', level: 100 } }, sections }
  const zip = await archive(item, { timeSignature: '3/4', document: { sections: [{ name: 'Другая часть' }] } })
  const bytes = await zip.arrayBuffer()
  const view = new DataView(bytes)
  const second = 30 + view.getUint16(26, true) + view.getUint32(18, true)
  const start = second + 30 + view.getUint16(second + 26, true)
  const data = JSON.parse(await zip.slice(start, start + view.getUint32(second + 18, true)).text())
  assert.equal(data.schemaVersion, 1)
  assert.deepEqual(data.sections, sections)
  assert.deepEqual(data.groups, item.groups)
  assert.equal(data.timeSignature, '3/4')
  assert.equal(data.bpm, 125)
  assert.equal(data.tracks[0].path, '01-бас.wav')
  assert.equal(data.tracks[0].offsetSeconds, 0.5)
  assert.equal(data.tracks[0].level, 70)
})

test('Сохранение ждёт фоновой передачи и использует последние настройки без повторной загрузки', async t => {
  const api = multitracks({ id: 'song' }, { isSuperAdmin: true, csrfToken: 'token' }, false)
  const file = new File(['abc'], 'bass.wav')
  const started = Promise.withResolvers()
  const finish = Promise.withResolvers()
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    calls.push(url)
    if (url.endsWith('/uploads')) return Response.json('bass')
    if (url.includes('/chunks/')) {
      started.resolve()
      await finish.promise
      return new Response(null, { status: 204 })
    }
    return Response.json(JSON.parse(body))
  })
  api.prepare([{ file }])
  await started.promise
  api.prepare([{ file, name: 'Бас' }])
  const saving = api.save({ tracks: [{ file, name: 'Бас', offsetSeconds: 2 }] })
  assert.equal(calls.length, 2)
  finish.resolve()
  const saved = await saving
  assert.equal(calls.length, 3)
  assert.equal(saved.tracks[0].id, 'bass')
  assert.equal(saved.tracks[0].offsetSeconds, 2)
})

test('После часа редактор повторно загружает временный файл при сохранении', async t => {
  const api = multitracks({ id: 'song' }, { isSuperAdmin: true, csrfToken: 'token' }, false)
  const tracks = [{ file: new File(['abc'], 'bass.wav') }]
  const ready = Promise.withResolvers()
  let uploads = 0
  let now = 0
  t.mock.method(Date, 'now', () => now)
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    if (url.endsWith('/uploads')) return Response.json(String(++uploads))
    if (url.includes('/chunks/')) return new Response(null, { status: 204 })
    return Response.json(JSON.parse(body))
  })
  api.prepare(tracks, percent => { if (percent === 100) ready.resolve() })
  await ready.promise
  now += 3600001
  const saved = await api.save({ tracks })
  assert.equal(saved.tracks[0].id, '2')
})

test('Удаление дорожки и закрытие формы отменяют запросы и очередь', async t => {
  const api = multitracks({ id: 'song' }, { isSuperAdmin: true, csrfToken: 'token' }, false)
  const tracks = [1, 2, 3].map(n => ({ file: new File(['abc'], n + '.wav') }))
  const signals = []
  t.mock.method(globalThis, 'fetch', async (_, { signal }) => {
    signal.throwIfAborted()
    signals.push(signal)
    return new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
  })
  api.prepare(tracks)
  await Promise.resolve()
  assert.equal(signals.length, 2)
  api.prepare([tracks[1]])
  assert.equal(signals[0].aborted, true)
  assert.equal(signals[1].aborted, false)
  api.cancelUploads()
  assert.equal(signals[1].aborted, true)
})

test('Выбранные дорожки загружаются параллельно с ограничением и сохраняют порядок', async t => {
  const api = multitracks({ id: 'song' }, { isSuperAdmin: true }, false)
  const tracks = Array.from({ length: 7 }, (_, id) => ({ id, size: 1, filename: id + '.wav' }))
  let active = 0
  let peak = 0
  t.mock.method(globalThis, 'fetch', async url => {
    peak = Math.max(peak, ++active)
    await new Promise(resolve => setImmediate(resolve))
    active--
    return new Response(url.split('/').at(-3))
  })
  const result = await api.load({ tracks }, [6, 5, 4, 3, 2, 1])
  assert.equal(peak, 4)
  assert.equal(result.tracks[0].file, undefined)
  assert.deepEqual(await Promise.all(result.tracks.slice(1).map(t => t.file.text())), ['1', '2', '3', '4', '5', '6'])
})

test('Копия используется повторно, сохранение и архив работают с оригиналом', async t => {
  globalThis.Audio = class { canPlayType() { return 'probably' } }
  t.after(() => { delete globalThis.Audio })
  const api = multitracks({ id: 'song' }, { isSuperAdmin: true, csrfToken: 'token' }, false)
  const item = { id: 'a', revision: 1, tracks: [{ id: 'x', filename: 'test.wav', size: 3 }] }
  const requests = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push(url)
    if (url.endsWith('/preview')) return new Response(new Blob([new Uint8Array([2, 0, 0, 0, 5, 10]), 'OggS', new Uint8Array(24), 'OpusHead']))
    if (options.method === 'PUT') return Response.json(JSON.parse(options.body))
    return new Response('abc')
  })
  const loaded = await api.load(item, [0])
  const file = loaded.tracks[0].file
  assert.equal(file.type, 'audio/ogg')
  assert.deepEqual([...previewPeaks(file)], [5, 10])
  assert.equal((await api.load(item)).tracks[0].file, file)
  assert.equal(requests.length, 1)
  assert.deepEqual((await api.save(loaded)).tracks, item.tracks)
  const zip = await api.download(loaded)
  assert.equal(await zip.slice(30, 44).text(), '01-test.wavabc')
  assert.ok(requests.at(-1).endsWith('/chunks/0'))
})

test('Нет готовой копии или нет поддержки Opus — загружается оригинал', async t => {
  let supported = 'probably'
  globalThis.Audio = class { canPlayType() { return supported } }
  t.after(() => { delete globalThis.Audio })
  const api = multitracks({ id: 'song' }, { isSuperAdmin: true }, false)
  const item = { tracks: [{ id: 'x', filename: 'test.wav', size: 3 }] }
  let previews = 0
  t.mock.method(globalThis, 'fetch', async url => {
    if (!url.endsWith('/preview')) return new Response('abc')
    previews++
    return new Response(null, { status: 204 })
  })
  assert.equal(await (await api.load(item)).tracks[0].file.text(), 'abc')
  supported = ''
  assert.equal(await (await api.load(item)).tracks[0].file.text(), 'abc')
  assert.equal(previews, 1)
})

test('Автоклик и дорожки стартуют по одним часам с учётом перемотки и сдвигов', async () => {
  const { scheduleTracks } = await import('../components/audioPlayback.js')
  let now = 5
  const starts = []
  const tracks = [0, 0, 0.25, 121].map(startAt => ({
    startAt, source: { start: (...args) => starts.push(args) },
  }))
  const epoch = scheduleTracks({ get currentTime() { return now++ } }, tracks, 120)
  assert.deepEqual(starts, [[epoch, 120], [epoch, 120], [epoch, 119.75], [epoch + 1, 0]])
})
