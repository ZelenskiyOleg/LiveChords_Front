import { getPublic } from './public.js'

export const RELATION_LIMIT = 24
export const relationsPath = (id, offset = 0) => `/api/songs/${encodeURIComponent(id)}/relations?${new URLSearchParams({ limit: RELATION_LIMIT, offset })}`
export const nextRelationOffset = (items, offset) => items.length < RELATION_LIMIT ? null : offset + RELATION_LIMIT
export const relationTarget = (id, direction, item) => direction === 'originals'
  ? [id, item.type, item.songId]
  : [item.songId, item.type, id]

export async function loadOriginalSongPage(path, signal) {
  const page = await getPublic(path, signal)
  const checked = await Promise.all(page.items.map(async song => {
    if (song.isCover || song.isTranslation) return null
    if (song.isCover === false && song.isTranslation === false) return song

    const detail = await getPublic(`/api/songs/${encodeURIComponent(song.id)}`, signal)
    if (detail.isCover !== false || detail.isTranslation !== false) return null
    return { ...song, coverUrl: song.coverUrl ?? detail.coverUrl }
  }))
  return { ...page, items: checked.filter(Boolean) }
}

export async function changeRelation(method, id, type, originalId, csrfToken) {
  let response
  try {
    response = await fetch(`/api/songs/${encodeURIComponent(id)}/relations/${encodeURIComponent(type)}/${encodeURIComponent(originalId)}`, {
      method,
      credentials: 'same-origin',
      headers: { Accept: 'application/json', 'X-CSRF-Token': csrfToken },
    })
  } catch {
    throw new Error('Не удалось связаться с сервером. Проверьте подключение и повторите попытку.')
  }
  if (response.status === 204) return
  let problem
  try { problem = await response.json() } catch { problem = null }
  const messages = {
    invalid_song_relation_type: 'Неизвестный тип связи.',
    self_song_relation: 'Нельзя связать песню с самой собой.',
    song_relation_cycle: 'Эта связь создаёт цикл. Выберите другой оригинал.',
    invalid_relation_pagination: 'Некорректные параметры страницы связей.',
  }
  const statuses = {
    400: 'Некорректный запрос связи. Обновите карточку и повторите попытку.',
    401: 'Для изменения связей войдите в Live ID.',
    403: 'Нет права подготовки материалов или не пройдена проверка доступа. Обновите сессию.',
    404: 'Песня отсутствует или недоступна для операции. Для добавления обе песни должны быть опубликованы.',
    422: 'Не удалось сохранить связь. Проверьте выбранные песни и тип.',
    503: 'Сервис учётных записей временно недоступен. Повторите попытку позже.',
  }
  const error = new Error(messages[problem?.code] ?? statuses[response.status] ?? `Не удалось изменить связь (HTTP ${response.status}).`)
  error.status = response.status
  error.code = problem?.code
  throw error
}
