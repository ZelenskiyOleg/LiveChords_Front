import { getPublic } from './public.js'

const endpoint = '/api/albums'

const messages = {
  unauthenticated: 'Войдите в Live ID, чтобы сохранить альбом.',
  forbidden: 'Проверьте право подготовки материалов и обновите сессию.',
  not_found: 'Альбом не найден.',
  invalid_album_title: 'Введите название длиной от 1 до 200 символов.',
  invalid_album_label: 'Лейбл должен содержать не более 200 символов.',
  invalid_album_release_year: 'Укажите год выхода от 1 до 9999.',
  invalid_album_artist: 'Выбранный исполнитель не найден.',
  invalid_album_song: 'Одна из песен больше не опубликована.',
  duplicate_album_song: 'Одна из песен указана дважды.',
  live_account_unavailable: 'Сервис авторизации временно недоступен.',
}

async function saveAlbum(path, method, values, csrfToken) {
  let response
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify(values),
    })
  } catch {
    throw new Error('Связь с сервером прервалась. Проверьте альбом перед повторной отправкой.')
  }
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(messages[body?.code] ?? `Не удалось сохранить альбом (HTTP ${response.status}).`)
  }
  if (!body?.id) throw new Error('Сервер вернул некорректный ответ. Проверьте состояние альбома.')
  return body
}

export function createAlbum(values, csrfToken) {
  return saveAlbum(endpoint, 'POST', values, csrfToken)
}

export async function addSongToAlbum(albumId, songId, csrfToken) {
  const path = `${endpoint}/${encodeURIComponent(albumId)}`
  const { title, releaseYear, artistId, label, isSingle, songs } = await getPublic(path)
  const songIds = songs.map(song => song.id)
  if (songIds.includes(songId)) return
  await saveAlbum(path, 'PUT', {
    title, releaseYear, artistId, label, isSingle, songIds: [...songIds, songId],
  }, csrfToken)
}

export const ALBUM_COVER_TYPES = 'image/jpeg,image/png,image/webp,image/gif'

export function validateAlbumCover(file) {
  if (!file || file.size === 0 || !ALBUM_COVER_TYPES.split(',').includes(file.type)) {
    return 'Выберите изображение JPEG, PNG, WebP или GIF.'
  }
  return file.size > 10 * 1024 ** 2 ? 'Обложка альбома должна быть не больше 10 МиБ.' : ''
}

export async function saveAlbumCover(albumId, file, csrfToken) {
  const error = validateAlbumCover(file)
  if (error) throw new Error(error)
  const body = new FormData()
  body.append('cover', file)
  let response
  try {
    response = await fetch(`${endpoint}/${encodeURIComponent(albumId)}/cover`, {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'X-CSRF-Token': csrfToken },
      body,
    })
  } catch {
    throw new Error('Не удалось связаться с сервером. Повторите загрузку обложки.')
  }
  if (!response.ok) {
    const problem = await response.json().catch(() => null)
    throw new Error(messages[problem?.code] ?? `Не удалось загрузить обложку альбома (HTTP ${response.status}).`)
  }
}
