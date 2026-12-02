import { test } from 'node:test'
import assert from 'node:assert/strict'
import { importSongs, validateImportArchive, createImportSubmission } from './drafts.js'

const archive = () => new File(['zip'], 'songs.zip', { type: 'application/zip' })
const report = status => ({ importId: 'hash', status, total: 1, songs: [{ index: 0, title: '<Название>', songId: 'id', skipped: false }], warnings: [], warningsTruncated: false, errors: [] })

test('ZIP: расширение и граница 50 МиБ', () => {
  assert.equal(validateImportArchive({ name: 'SONGS.ZIP', size: 50 * 1024 ** 2 }), '')
  assert.match(validateImportArchive({ name: 'songs.zip', size: 50 * 1024 ** 2 + 1 }), /50 МиБ/)
  assert.match(validateImportArchive({ name: 'songs.txt', size: 1 }), /ZIP/)
  assert.match(validateImportArchive(null), /Выберите/)
})
test('Импорт передаёт только archive, cookie и CSRF; статусы отчёта сохраняются', async () => {
  const original = globalThis.fetch
  try {
    for (const status of ['completed', 'partial', 'failed', 'requires_review']) {
      let calls = 0
      globalThis.fetch = async (path, options) => {
        calls++
        assert.equal(path, '/api/moderation/imports')
        assert.equal(options.method, 'POST')
        assert.equal(options.credentials, 'same-origin')
        assert.equal(options.headers['X-CSRF-Token'], 'csrf')
        assert.equal(options.headers['Content-Type'], undefined)
        assert.deepEqual([...options.body.keys()], ['archive'])
        return new Response(JSON.stringify(report(status)))
      }
      assert.deepEqual(await importSongs(archive(), 'csrf'), report(status))
      assert.equal(calls, 1)
    }
  } finally { globalThis.fetch = original }
})
test('HTTP-ошибки и неопределённый результат не повторяют POST', async () => {
  const original = globalThis.fetch
  try {
    for (const status of [400, 401, 403, 409, 413, 422, 500, 503]) {
      let calls = 0
      globalThis.fetch = async () => { calls++; return new Response(JSON.stringify({ code: 'unknown', status: 'import_in_progress' }), { status }) }
      await assert.rejects(importSongs(archive(), 'csrf'), error => error.status === status && error.code === 'unknown' && (status !== 409 || /ещё выполняется/.test(error.message)))
      assert.equal(calls, 1)
    }
    let calls = 0
    globalThis.fetch = async () => { calls++; throw new TypeError('network') }
    await assert.rejects(importSongs(archive(), 'csrf'), /мог продолжить/)
    assert.equal(calls, 1)
    globalThis.fetch = async () => new Response(JSON.stringify({ status: 'unknown' }))
    await assert.rejects(importSongs(archive(), 'csrf'), /некорректный отчёт/)
  } finally { globalThis.fetch = original }
})
test('Повторная отправка блокируется до завершения запроса, автоматического повтора нет', async () => {
  let finish
  let calls = 0
  const submit = createImportSubmission(() => { calls++; return new Promise(resolve => { finish = resolve }) })
  const pending = submit(archive(), 'csrf')
  await assert.rejects(submit(archive(), 'csrf'), /уже выполняется/)
  assert.equal(calls, 1)
  finish(report('requires_review'))
  assert.equal((await pending).status, 'requires_review')
  assert.equal(calls, 1)
})

test('Подготовка ZIP не публикует песню, использует отдельный endpoint и CSRF', async () => {
  const { previewImport, loadImportPreview } = await import('./drafts.js')
  const original = globalThis.fetch
  const importId = 'ab'.repeat(32)
  const result = { report: { importId, warnings: [] }, tracks: [{ index: 0, song: { languageId: 'ru', document: { sections: [] } }, audioError: 'invalid_audio' }] }
  const calls = []
  try {
    globalThis.fetch = async (path, options) => {
      calls.push(path)
      assert.notEqual(path, '/api/songs')
      assert.notEqual(path, '/api/moderation/imports')
      if (options.method === 'POST') {
        assert.equal(options.headers['X-CSRF-Token'], 'csrf')
        assert.deepEqual([...options.body.keys()], ['archive'])
      }
      return new Response(JSON.stringify(result))
    }
    assert.deepEqual(await previewImport(archive(), 'csrf'), result)
    assert.deepEqual(await loadImportPreview(importId), result)
    assert.deepEqual(calls, ['/api/moderation/import-previews', `/api/moderation/import-previews/${importId}`])
    globalThis.fetch = async () => new Response(JSON.stringify({ tracks: [] }))
    await assert.rejects(previewImport(archive(), 'csrf'), /некорректные данные/)
  } finally { globalThis.fetch = original }
})

test('Исполнитель разрешается отдельным запросом с CSRF; занятый импорт не считается конфликтом песни', async () => {
  const { resolveImportArtist, previewImport } = await import('./drafts.js')
  const original = globalThis.fetch
  try {
    globalThis.fetch = async (path, options) => {
      assert.equal(path, '/api/moderation/import-previews/artist')
      assert.equal(options.headers['X-CSRF-Token'], 'csrf')
      assert.deepEqual(JSON.parse(options.body), { name: 'Исполнитель' })
      return new Response(JSON.stringify('artist-id'))
    }
    assert.equal(await resolveImportArtist('Исполнитель', 'csrf'), 'artist-id')
    globalThis.fetch = async () => new Response(JSON.stringify({ code: 'conflict', status: 'import_in_progress' }), { status: 409 })
    await assert.rejects(previewImport(archive(), 'csrf'), /архив ещё обрабатывается/)
  } finally { globalThis.fetch = original }
})
