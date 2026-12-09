import { useEffect, useState } from 'react'
import { getPublic } from './public.js'
import { request } from './drafts.js'

export async function loadThemes(signal) {
  const themes = new Map()
  let offset = 0
  do {
    const page = await getPublic(`/api/themes?active=all&limit=100&offset=${offset}`, signal)
    for (const theme of page.items) themes.set(theme.id, theme)
    if (page.nextOffset == null) break
    if (!Number.isInteger(page.nextOffset) || page.nextOffset <= offset) throw new Error('Сервер вернул некорректную страницу тем.')
    offset = page.nextOffset
  } while (!signal?.aborted)
  return [...themes.values()]
}
export function themePermissions(session) {
  const create = Boolean(session?.canPrepare && session.csrfToken && session.adminActive)
  return { create, edit: Boolean(create && session.isSuperAdmin) }
}
export function themeName(value) {
  const name = value.replace(/^\p{White_Space}+|\p{White_Space}+$/gu, '')
  if (!name || [...name].length > 200 || /[\p{Cc}<>]/u.test(name)) throw new Error('Название темы должно содержать 1–200 символов без управляющих символов и угловых скобок.')
  return name
}
async function mutate(path, method, body, session) {
  const rights = themePermissions(session)
  if (!(method === 'POST' ? rights.create : rights.edit)) throw new Error('Недостаточно прав для управления темой.')
  try { return await request(path, { method, body, csrfToken: session.csrfToken, fallback: 'Не удалось сохранить тему' }) } catch (error) {
    if (error.status === 409 && error.problemStatus === 'duplicate_theme') error.message = 'Тема с таким названием уже существует. Введённое название сохранено.'
    throw error
  }
}
export const createTheme = (name, session) => mutate('/api/moderation/themes', 'POST', { name: themeName(name) }, session)
export const updateTheme = (id, patch, session) => mutate(`/api/moderation/themes/${encodeURIComponent(id)}`, 'PATCH', { ...(patch.name !== undefined ? { name: themeName(patch.name) } : {}), ...(patch.active !== undefined ? { active: patch.active } : {}) }, session)
export function metadataThemeNames(metadata, catalog) {
  if (!metadata?.themeIds) return metadata?.themes ?? []
  const names = new Map(catalog.map(theme => [theme.id, theme.name]))
  return metadata.themeIds.map(id => names.get(id) ?? `Тема ${id} (название недоступно)`)
}
// Неактивную тему нельзя назначить заново, но уже выбранную можно удалить.
export function themeOptions(catalog, ids) {
  const known = new Set(catalog.map(theme => theme.id))
  return [...catalog.filter(theme => theme.active || ids.includes(theme.id)), ...ids.filter(id => !known.has(id)).map(id => ({ id, name: `Тема ${id} (недоступна)`, active: false }))]
}

export function useThemeCatalog(enabled = true) {
  const [state, setState] = useState({ items: [], loading: true, error: '' })
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    loadThemes(controller.signal).then(items => {
      if (!controller.signal.aborted) setState({ items, loading: false, error: '' })
    }, error => {
      if (!controller.signal.aborted) setState(current => ({ ...current, loading: false, error: error.message }))
    })
    return () => controller.abort()
  }, [revision, enabled])
  return { ...state,
    refresh: () => { setState(current => ({ ...current, loading: true, error: '' })); setRevision(value => value + 1) },
    changed: theme => { setState(current => ({ ...current, items: [...current.items.filter(item => item.id !== theme.id), theme] })); setRevision(value => value + 1) },
  }
}
