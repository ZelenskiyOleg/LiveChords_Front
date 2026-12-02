import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getCoverOriginals, saveCover } from './songCovers.js'

test('Оригиналы кавера загружаются со всех страниц без перехода к корневой песне', async () => {
  const previous = globalThis.fetch
  const paths = []
  globalThis.fetch = async path => {
    paths.push(path)
    return { ok: true, json: async () => ({ originals: paths.length === 1
      ? Array.from({ length: 100 }, (_, i) => ({ songId: String(i), type: i === 99 ? 'cover' : 'translation' }))
      : [{ songId: 'direct', type: 'cover' }], versions: [] }) }
  }
  try {
    assert.deepEqual((await getCoverOriginals('version')).map(item => item.songId), ['99', 'direct'])
    assert.equal(paths.length, 2)
    assert.match(paths[1], /offset=100/)
  } finally { globalThis.fetch = previous }
})

test('Создание использует документ оригинала и собственные сведения, затем связывает полученный UUID; повтор не создаёт песню', async () => {
  const previous = globalThis.fetch
  const document = { schemaVersion: 1, sections: [{ id: 's', lines: [{ text: 'Текст оригинала', chords: [] }] }], performanceOrder: [{ id: 'a', sectionId: 's' }] }
  let postCount = 0
  let putCount = 0
  let pending
  globalThis.fetch = async (path, options) => {
    if (!options?.method) return { ok: true, json: async () => ({ id: 'original', document }) }
    if (options.method === 'POST') {
      postCount++
      const song = JSON.parse(await options.body.get('song').text())
      assert.deepEqual(song.document, document)
      assert.equal(song.title, 'Мой кавер')
      assert.equal(song.isCover, true)
      assert.equal(song.documentMode, 'original')
      assert.equal(song.languageId, 'ru')
      assert.equal(song.artistId, 'artist')
      assert.deepEqual(song.videoUrls, [])
      assert.equal(options.headers['X-CSRF-Token'], 'csrf')
      return { ok: true, text: async () => 'created-uuid' }
    }
    putCount++
    assert.equal(path, '/api/songs/created-uuid/relations/cover/original')
    assert.equal(pending.songId, 'created-uuid')
    return putCount === 1 ? { status: 503, json: async () => ({}) } : { status: 204 }
  }
  const options = { originalId: 'original', proposal: { title: 'Мой кавер', languageId: 'ru', artistId: 'artist' }, csrfToken: 'csrf', onSaved: value => { pending = value } }
  try {
    await assert.rejects(saveCover(options), /недоступен/)
    assert.equal(postCount, 1)
    assert.equal(await saveCover({ ...options, pending }), 'created-uuid')
    assert.equal(postCount, 1)
    assert.equal(putCount, 2)
  } finally { globalThis.fetch = previous }
})

test('Недоступный оригинал не создаёт новую карточку', async () => {
  const previous = globalThis.fetch
  globalThis.fetch = async (_, options) => { assert.equal(options?.method, undefined); return { ok: false, status: 404 } }
  try { await assert.rejects(saveCover({ originalId: 'missing' }), /не найдена/) }
  finally { globalThis.fetch = previous }
})

test('Признаки независимы: пропуск и null не превращаются в false', async () => {
  const { songFlags } = await import('./songCovers.js')
  for (const isCover of [false, true]) for (const isTranslation of [false, true]) {
    assert.deepEqual(songFlags({ isCover, isTranslation }), { isCover, isTranslation })
  }
  assert.deepEqual(songFlags({}), {})
  assert.deepEqual(songFlags({ isCover: null, isTranslation: undefined }), {})
})

test('Документ выбирается по признакам, а не наличию связей; копия версии не используется', async () => {
  const { getDocumentSource, displaySongDocument } = await import('./songCovers.js')
  const song = { id: 'version', document: { text: 'Сохранённая копия' } }
  const source = { id: 'original', document: { text: 'Актуальный оригинал' } }
  const links = [{ type: 'cover', songId: 'original' }, { type: 'translation', songId: 'original' }, { type: 'cover', songId: 'another' }]
  assert.equal(displaySongDocument(song, getDocumentSource(song, links)), song.document)
  for (const flags of [{ isCover: true }, { isTranslation: true }, { isCover: true, isTranslation: true }]) {
    const version = { ...song, ...flags }
    assert.equal(displaySongDocument(version, getDocumentSource(version, null)), null)
    const missing = getDocumentSource(version, [])
    assert.equal(displaySongDocument(version, missing), null)
    assert.equal(missing.missingTypes.length, Object.values(flags).length)
    const found = getDocumentSource(version, links)
    assert.equal(displaySongDocument(version, found, source), source.document)
    assert.equal(displaySongDocument(version, found), null)
  }
  const both = { ...song, isCover: true, isTranslation: true }
  assert.equal(getDocumentSource(both, links, 'cover:another').selected.songId, 'another')
  assert.equal(getDocumentSource(both, links, 'translation:original').selected.type, 'translation')
  assert.deepEqual(getDocumentSource(both, links.slice(0, 1)).missingTypes, ['translation'])
})

test('Создание перевода устанавливает признак до PUT; ошибки сброса и UUID редактирования', async () => {
  const { savePublishedSong } = await import('./drafts.js')
  const previous = globalThis.fetch
  let checkpoint
  const paths = []
  globalThis.fetch = async (path, options) => {
    paths.push(path)
    if (!options?.method) return { ok: true, json: async () => ({ document: { sections: [] } }) }
    if (options.method === 'POST') {
      const data = JSON.parse(await options.body.get('song').text())
      assert.equal(data.isTranslation, true)
      assert.equal(data.isCover, undefined)
      return { ok: true, text: async () => 'translation-uuid' }
    }
    if (path.includes('/relations/')) return { status: 204 }
    assert.equal(path, '/api/songs/version-uuid')
    const data = JSON.parse(await options.body.get('song').text())
    assert.equal(data.isCover, false)
    assert.equal(data.isTranslation, undefined)
    return { ok: false, status: 422, json: async () => ({ code: 'cover_relations_exist' }) }
  }
  try {
    await saveCover({ relationType: 'translation', originalId: 'original', proposal: {}, csrfToken: 'token', onSaved: value => { checkpoint = value } })
    assert.equal(checkpoint.relationType, 'translation')
    assert.equal(paths.at(-1), '/api/songs/translation-uuid/relations/translation/original')
    await assert.rejects(savePublishedSong('version-uuid', { isCover: false }, null, null, 'token', false), /Нельзя снять признак кавера/)
    globalThis.fetch = async () => ({ ok: false, status: 422, json: async () => ({ code: 'translation_relations_exist' }) })
    await assert.rejects(savePublishedSong('version-uuid', { isTranslation: false }, null, null, 'token', false), /Нельзя снять признак перевода/)
  } finally { globalThis.fetch = previous }
})

test('Multipart редактирования сохраняет оба признака и не добавляет пропущенные поля', async () => {
  const { savePublishedSong } = await import('./drafts.js')
  const { songFlags } = await import('./songCovers.js')
  const previous = globalThis.fetch
  let expected
  globalThis.fetch = async (path, options) => {
    assert.equal(path, '/api/songs/current-version')
    const data = JSON.parse(await options.body.get('song').text())
    assert.deepEqual(data, expected)
    return { ok: true, text: async () => 'current-version' }
  }
  try {
    for (const flags of [{}, { isCover: true }, { isTranslation: true }, { isCover: true, isTranslation: true }, { isCover: false, isTranslation: false }]) {
      expected = flags
      await savePublishedSong('current-version', songFlags(flags), null, null, 'token', false)
    }
  } finally { globalThis.fetch = previous }
})

test('Собственный документ кавера используется без оригинала; переключение только после правок документа', async () => {
  const { getDocumentSource, displaySongDocument, savedDocumentMode } = await import('./songCovers.js')
  const baseline = { sections: [{ lines: [{ text: 'Текст', chords: [{ symbol: 'Am' }] }] }], performanceOrder: ['s'] }
  const song = { isCover: true, documentMode: 'own', document: baseline }
  assert.equal(displaySongDocument(song, getDocumentSource(song, [])), baseline)
  assert.equal(savedDocumentMode('original', baseline, structuredClone(baseline)), 'original')
  for (const edit of [doc => { doc.sections[0].lines[0].text = 'Правка' }, doc => { doc.sections[0].lines[0].chords[0].symbol = 'C' }, doc => { doc.performanceOrder.push('s') }]) {
    const changed = structuredClone(baseline); edit(changed)
    assert.equal(savedDocumentMode('original', baseline, changed), 'own')
  }
  assert.equal(savedDocumentMode('own', baseline, baseline), 'own')
})

test('Перегенерация технических UUID не отключает наследование', async () => {
  const { savedDocumentMode } = await import('./songCovers.js')
  const baseline = { schemaVersion: 1, sections: [{ id: 's', label: 'Куплет', lines: [{ id: 'l', text: 'Текст', chords: [] }] }], performanceOrder: [{ id: 'p', sectionId: 's' }] }
  const next = structuredClone(baseline)
  next.sections[0].id = 'new-s'; next.sections[0].lines[0].id = 'new-l'
  next.performanceOrder[0] = { id: 'new-p', sectionId: 'new-s' }
  assert.equal(savedDocumentMode('original', baseline, next), 'original')
})
