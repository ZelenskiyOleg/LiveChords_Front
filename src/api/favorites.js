import { getSession } from './auth.js'
import { request } from './drafts.js'

export const favoritesPageSize = 30

export function getFavorites(offset = 0, limit = favoritesPageSize) {
  return request(`/api/me/favorites?limit=${limit}&offset=${offset}`, {
    fallback: 'Не удалось загрузить избранное',
  })
}

function songFavoritePath(songId) {
  return `/api/me/favorites/${encodeURIComponent(songId)}`
}

export async function getSongFavorite(songId) {
  const { isFavorite } = await request(songFavoritePath(songId), {
    fallback: 'Не удалось проверить избранное',
  })
  return isFavorite
}

export async function setSongFavorite(songId, isFavorite, { csrfToken, profileId }) {
  const save = token => request(songFavoritePath(songId), {
    method: isFavorite ? 'PUT' : 'DELETE',
    csrfToken: token,
    fallback: 'Не удалось обновить избранное',
  })

  try {
    return await save(csrfToken)
  } catch (error) {
    if (error.status !== 403) throw error
  }

  const session = await getSession()
  if (!session) {
    throw Object.assign(new Error('Сессия истекла. Войдите снова.'), { status: 401 })
  }
  if (profileId && session.profileId === profileId && session.csrfToken && session.csrfToken !== csrfToken) {
    try {
      return await save(session.csrfToken)
    } catch (error) {
      if (error.status !== 403) throw error
    }
  }
  throw Object.assign(new Error('Не удалось подтвердить сессию для изменения избранного. Войдите снова.'), { status: 403 })
}
