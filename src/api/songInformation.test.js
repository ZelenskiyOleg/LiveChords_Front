import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizeMetadata, metadataPatch, draftPayload, informationRows, metadataFromFields, metadataFields } from './songInformation.js'

test('Метаданные: Unicode, точные повторы, очистка и валидация', () => {
  assert.deepEqual(normalizeMetadata({ themes: [' Вера ', 'Вера', 'вера'] }).themes, ['Вера', 'вера'])
  for (const themes of [[''], ['<tag>'], ['a\u0000'], Array(51).fill('a'), ['😀'.repeat(201)]]) assert.throws(() => normalizeMetadata({ themes }))
  assert.equal(normalizeMetadata({ label: '😀'.repeat(200), releaseYear: 1 }).releaseYear, 1)
  for (const releaseYear of [0, 10000, 1.2, '2026']) assert.throws(() => normalizeMetadata({ releaseYear }))
  assert.throws(() => metadataFromFields({ ...metadataFields({}), releaseYear: '1e3' }))
})
test('Patch сохраняет пропуски и явное очищение; DTO не содержит readonly', () => {
  const original = normalizeMetadata({ label: 'Лейбл', genres: ['Гимн'] })
  const next = { ...original, label: null, genres: [] }
  assert.deepEqual(metadataPatch(original, next), { genres: [], label: null })
  const draft = { version: 7, proposal: { title: 'Песня', metadata: original, addedBy: {}, addedAt: 'date', statistics: {} } }
  assert.deepEqual(draftPayload(draft, next), { version: 7, proposal: { title: 'Песня' }, resolvedConflicts: [], metadata: { genres: [], label: null } })
  assert.equal('metadata' in draftPayload(draft, original), false)
  assert.equal(draft.proposal.metadata.label, 'Лейбл')
})
test('Отображение: null отличается от нуля, автор неизвестен, дата локализована', () => {
  const rows = Object.fromEntries(informationRows({ statistics: { playCount: null, viewCount: 0 }, addedBy: null, addedAt: '2026-12-03T12:00:00.000000Z' }))
  assert.equal(rows.Прослушивания, 'Нет данных')
  assert.equal(rows.Просмотры, '0')
  assert.equal(rows.Добавил, 'Нет данных')
  assert.match(rows['Дата добавления'], /03\.12\.2026/)
  assert.equal(Object.fromEntries(informationRows({ metadata: { themes: ['Вера', 'Хвала'] } })).Темы, 'Вера, Хвала')
})

test('Полный контракт черновика: версии, patch, отправка, сравнение, одобрение и reset', async () => {
  const api = await import('./drafts.js')
  const originalFetch = globalThis.fetch
  const calls = []
  const base = normalizeMetadata({ themeIds: [] })
  const draft = { id: 'draft', version: 8, baseVersion: 3, proposal: { title: 'Песня', metadata: base }, baseProposal: { title: 'Песня', metadata: base }, conflicts: [] }
  globalThis.fetch = async (path, options) => {
    calls.push({ path, ...options, body: options.body ? JSON.parse(options.body) : undefined })
    const body = calls.at(-1).body
    assert.equal(options.credentials, 'same-origin')
    if (options.method !== 'GET') assert.equal(options.headers['X-CSRF-Token'], 'csrf')
    if (path.endsWith('/comparison')) return Response.json({ currentVersion: 5, operations: [{ id: 'metadata', kind: 'metadata', original: base, proposed: { ...base, label: 'Лейбл' }, current: base }] })
    if (path.endsWith('/approve-correction')) return Response.json({ id: 'submission', status: 'approved' })
    if (path.endsWith('/submissions')) return Response.json({ id: 'submission', status: 'pending' })
    if (path.endsWith('/reset')) return Response.json({ ...draft, version: 10 })
    if (options.method === 'PUT') return Response.json({ ...draft, version: 9, proposal: { title: 'Песня', metadata: { ...base, ...body.metadata } } })
    return Response.json(draft)
  }
  try {
    const opened = await api.openMetadataDraft('song', 'csrf')
    const saved = await api.saveMetadataDraft(opened.id, draftPayload(opened, { ...base, label: 'Лейбл' }), 'csrf')
    assert.deepEqual(calls.at(-1).body, { version: 8, proposal: { title: 'Песня' }, resolvedConflicts: [], metadata: { label: 'Лейбл' } })
    const submission = await api.submitMetadataDraft(saved.id, { version: saved.version }, 'csrf', 'submission-key')
    assert.equal(calls.at(-1).body.version, 9)
    assert.equal(calls.at(-1).headers['Idempotency-Key'], 'submission-key')
    const comparison = await api.compareMetadataSubmission(submission.id)
    await api.approveMetadataSubmission(submission.id, { comparedVersion: comparison.currentVersion, operationIds: ['metadata'] }, 'csrf', 'approval-key')
    assert.equal(calls.at(-1).body.comparedVersion, 5)
    assert.equal(calls.at(-1).headers['Idempotency-Key'], 'approval-key')
    const latest = await api.getMetadataDraft('draft')
    const reset = await api.resetMetadataDraft('draft', latest.version, 'csrf')
    assert.equal(reset.version, 10)
    assert.deepEqual(calls.at(-1).body, { version: 8 })
  } finally { globalThis.fetch = originalFetch }
})

test('409 и сеть не изменяют черновик/ввод и не вызывают скрытых повторов', async () => {
  const { saveMetadataDraft } = await import('./drafts.js')
  const originalFetch = globalThis.fetch
  const draft = { id: 'draft', version: 5, proposal: { title: 'Песня', metadata: normalizeMetadata({}) } }
  const fields = metadataFields({ label: 'Мой ввод' })
  const body = draftPayload(draft, metadataFromFields(fields))
  let calls = 0
  try {
    globalThis.fetch = async () => { calls++; return Response.json({ code: 'stale_version' }, { status: 409 }) }
    await assert.rejects(saveMetadataDraft(draft.id, body, 'csrf'), error => error.status === 409)
    globalThis.fetch = async () => { calls++; throw new TypeError('network') }
    await assert.rejects(saveMetadataDraft(draft.id, body, 'csrf'), error => error.network)
    assert.equal(calls, 2)
    assert.equal(fields.label, 'Мой ввод')
    assert.equal(draft.version, 5)
    assert.equal(body.metadata.label, 'Мой ввод')
  } finally { globalThis.fetch = originalFetch }
})

test('Форма метаданных использует текстовые поля и не предлагает readonly сведения', async () => {
  const { createServer } = await import('vite')
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  try {
    const { default: SongMetadataEditor } = await server.ssrLoadModule('/src/components/SongMetadataEditor.jsx')
    const { createElement } = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const html = renderToStaticMarkup(createElement(SongMetadataEditor, { fields: metadataFields({ themes: ['Вера'], writers: ['<текст>'] }), onChange: () => {} }))
    for (const label of ['Темы', 'Жанры', 'Авторы', 'Год выпуска']) assert.ok(html.includes(label))
    assert.match(html, /&lt;текст&gt;/)
    assert.doesNotMatch(html, /addedBy|addedAt|statistics|Прослушивания|Просмотры|Издатель|Лейбл|Управление справочником тем|Обновить список тем|<legend/)
  } finally { await server.close() }
})

test('Темы: DTO пишет ID, пропуск сохраняет назначения, очистка отправляет []', () => {
  const id = '65bbdf64-1266-4668-83bd-44b00120252b'
  const base = { ...normalizeMetadata({}), themeIds: [id], themes: ['Вера'] }
  const values = metadataFields(base)
  assert.deepEqual(values.themeIds, [id])
  const next = metadataFromFields({ ...values, label: 'Лейбл' })
  assert.equal('themes' in next, false)
  assert.deepEqual(metadataPatch(base, next), { label: 'Лейбл' })
  assert.deepEqual(metadataPatch(base, { ...next, themeIds: [] }), { themeIds: [], label: 'Лейбл' })
  assert.throws(() => metadataFromFields({ ...values, themeIds: ['invalid'] }))
  assert.throws(() => metadataFromFields({ ...values, themeIds: Array(51).fill(id) }))
})

test('Справочник: все страницы, стабильные ID, названия для сравнения и неактивные назначения', async () => {
  const { loadThemes, themeOptions, metadataThemeNames } = await import('./themes.js')
  const originalFetch = globalThis.fetch
  const active = { id: 'a', name: 'Вера', active: true }
  const inactive = { id: 'b', name: 'Хвала', active: false }
  const paths = []
  try {
    globalThis.fetch = async path => { paths.push(path); return Response.json(path.endsWith('offset=0') ? { items: [active], nextOffset: 100 } : { items: [inactive], nextOffset: null }) }
    const catalog = await loadThemes()
    assert.deepEqual(catalog, [active, inactive])
    assert.match(paths[1], /active=all&limit=100&offset=100/)
    assert.deepEqual(themeOptions(catalog, []), [active])
    assert.deepEqual(themeOptions(catalog, ['b']), [active, inactive])
    assert.deepEqual(metadataThemeNames({ themeIds: ['b','a'] }, catalog), ['Хвала','Вера'])
    assert.equal(themeOptions([], ['missing'])[0].id, 'missing')
  } finally { globalThis.fetch = originalFetch }
})
test('Справочник: CSRF, роли, создание, rename без смены ID, деактивация и 409', async () => {
  const { createTheme, updateTheme, themePermissions, themeName } = await import('./themes.js')
  const originalFetch = globalThis.fetch
  const editor = { canPrepare: true, adminActive: true, csrfToken: 'csrf' }
  const admin = { ...editor, isSuperAdmin: true }
  const calls = []
  assert.deepEqual(themePermissions(null), { create: false, edit: false })
  assert.deepEqual(themePermissions(editor), { create: true, edit: false })
  assert.equal(themeName(' Вера '), 'Вера')
  for (const name of ['', '<тема>', 'a\u0000', 'a'.repeat(201)]) assert.throws(() => themeName(name))
  try {
    globalThis.fetch = async (path, options) => {
      calls.push({ path, ...options, body: JSON.parse(options.body) })
      return Response.json({ id: 'same-id', name: 'Вера', active: true })
    }
    await assert.rejects(updateTheme('id', { active: false }, editor))
    assert.equal(calls.length, 0)
    await createTheme(' Вера ', editor)
    assert.deepEqual(calls[0].body, { name: 'Вера' })
    assert.equal(calls[0].headers['X-CSRF-Token'], 'csrf')
    assert.equal(calls[0].credentials, 'same-origin')
    const theme = await updateTheme('same-id', { name: 'Хвала' }, admin)
    assert.equal(theme.id, 'same-id')
    assert.equal(calls[1].method, 'PATCH')
    assert.deepEqual(calls[1].body, { name: 'Хвала' })
    await updateTheme('same-id', { active: false }, admin)
    assert.deepEqual(calls[2].body, { active: false })
    globalThis.fetch = async () => Response.json({ code: 'conflict', status: 'duplicate_theme' }, { status: 409 })
    await assert.rejects(createTheme('Вера', editor), error => error.status === 409 && /уже существует/.test(error.message))
  } finally { globalThis.fetch = originalFetch }
})

test('Переименование темы не делает метаданные грязными; старый ручной ввод не стирается молча', () => {
  const id = '65bbdf64-1266-4668-83bd-44b00120252b'
  const before = { themeIds: [id], themes: ['Вера'] }
  const after = { themeIds: [id], themes: ['Доверие'] }
  assert.deepEqual(metadataPatch(before, after), {})
  assert.deepEqual(metadataFromFields({ ...metadataFields(before), themeIds: [id, id] }).themeIds, [id])
  assert.throws(() => metadataFromFields({ ...metadataFields({}), themes: 'Вера' }), /выбрать из справочника/)
})

test('Управление справочником скрыто от посетителя; редактирование доступно только Super Admin', async () => {
  const { createServer } = await import('vite')
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  try {
    const { ThemeManager } = await server.ssrLoadModule('/src/components/ThemeCatalog.jsx')
    const { createElement } = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const catalog = { items: [], loading: false, error: '', changed: () => {} }
    const render = session => renderToStaticMarkup(createElement(ThemeManager, { catalog, session }))
    assert.equal(render(null), '')
    const editor = { canPrepare: true, adminActive: true, csrfToken: 'csrf' }
    assert.match(render(editor), /Создать тему/)
    assert.doesNotMatch(render(editor), /Тема для изменения/)
    assert.match(render({ ...editor, isSuperAdmin: true }), /Тема для изменения/)
  } finally { await server.close() }
})
