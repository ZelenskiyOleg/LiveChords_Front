import { test } from 'node:test'
import assert from 'node:assert/strict'

test('Карточка профиля и боковое меню показывают данные и действия по роли', async () => {
  const { createServer } = await import('vite')
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  try {
    const { AccountMenu, AccountProfile } = await server.ssrLoadModule('/src/pages/Account.jsx')
    const { createElement } = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const render = props => renderToStaticMarkup(createElement(AccountProfile, props))
    const renderMenu = session => renderToStaticMarkup(createElement(AccountMenu, { session, active: 'profile' }))

    const guest = render({ session: null })
    assert.match(guest, /Войти в Live ID/)
    assert.doesNotMatch(guest, /Выйти|История просмотров|role="tablist"/)
    const loading = render({ session: null, loading: true })
    assert.match(loading, /Проверяем сессию/)
    assert.doesNotMatch(loading, /Войти в Live ID/)

    const admin = render({ session: { displayName: 'Олег', email: 'oleg@example.test', isSuperAdmin: true } })
    assert.match(admin, /<h1[^>]*>Олег<\/h1>/)
    assert.match(admin, /oleg@example\.test/)
    assert.match(admin, /Администратор/)
    assert.match(admin, /Выйти/)
    assert.doesNotMatch(admin, /История просмотров|role="tablist"/)

    const guestMenu = renderMenu(null)
    assert.match(guestMenu, /Мои заявки/)
    assert.match(guestMenu, /Настройки аккаунта/)
    assert.doesNotMatch(guestMenu, /История просмотров|Импорт песен|Администрирование|Выйти из аккаунта/)
    const editorMenu = renderMenu({ canPrepare: true })
    assert.match(editorMenu, /Импорт песен/)
    assert.doesNotMatch(guestMenu, /Главная страница/)
    assert.doesNotMatch(editorMenu, /Администрирование|Главная страница/)
    const moderatorMenu = renderMenu({ canPrepare: true, canModerate: true })
    assert.match(moderatorMenu, /Главная страница/)
    assert.doesNotMatch(moderatorMenu, /Администрирование/)
    const adminMenu = renderMenu({ canPrepare: true, isSuperAdmin: true })
    assert.match(adminMenu, /Администрирование/)
    assert.match(adminMenu, /aria-current="page"/)
  } finally { await server.close() }
})

test('Таблица тем показывает все записи, статусы и действия в последнем столбце', async () => {
  const { createServer } = await import('vite')
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  try {
    const { ThemeTable } = await server.ssrLoadModule('/src/components/ThemeCatalog.jsx')
    const { createElement } = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const session = { canPrepare: true, isSuperAdmin: true, adminActive: true, csrfToken: 'test' }
    const catalog = { items: [{ id: 'a', name: 'Вера', active: true }, { id: 'b', name: 'Хвала', active: false }], loading: false, error: '', changed: () => {}, refresh: () => {} }
    const html = renderToStaticMarkup(createElement(ThemeTable, { catalog, session }))
    assert.match(html, /Вера/)
    assert.match(html, /Хвала/)
    assert.match(html, /Действия/)
    assert.match(html, /Действия для темы Вера/)
    assert.match(html, /Добавить тему/)
    assert.match(html, /Поиск по названию/)
    assert.match(html, /Строк на странице/)
    assert.match(html, /Выбрано/)
    assert.doesNotMatch(html, /Тема для изменения|Новое название темы/)
  } finally { await server.close() }
})


test('Таблица тем разбивает записи на страницы по пять и показывает общее количество', async () => {
  const { createServer } = await import('vite')
  const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  try {
    const { ThemeTable } = await server.ssrLoadModule('/src/components/ThemeCatalog.jsx')
    const { createElement } = await import('react')
    const { renderToStaticMarkup } = await import('react-dom/server')
    const items = Array.from({ length: 12 }, (_, i) => ({ id: String(i), name: `Тема-${i + 1}`, active: true }))
    const html = renderToStaticMarkup(createElement(ThemeTable, { catalog: { items, loading: false, error: '', changed: () => {}, refresh: () => {} }, session: { canPrepare: true, isSuperAdmin: true, adminActive: true, csrfToken: 'test' } }))
    assert.match(html, /Тема-5/)
    assert.doesNotMatch(html, />Тема-6</)
    assert.match(html, /Всего тем: 12/)
    assert.match(html, /Пагинация тем/)
  } finally { await server.close() }
})
