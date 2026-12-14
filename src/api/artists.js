/**
 * Ответ GET /api/artists (items), GET /api/artists/{id} и POST /api/artists.
 * @typedef {Object} ArtistSummary
 * @property {string} id
 * @property {string} name
 * @property {number} songCount
 * @property {string[]} mainPhotoUrls
 * @property {string[]} backgroundPhotoUrls
 */
const endpoint = '/api/artists'

export function artistPhotoUrl(path, apiBase = endpoint) {
  if (!path) return ''
  // Пути /api/... разрешаются от origin API, без повторного добавления /api.
  const base = new URL(apiBase, globalThis.location?.origin ?? 'http://localhost')
  const url = new URL(path, base)
  if (!['http:', 'https:'].includes(url.protocol)) return ''
  return /^https?:\/\//i.test(apiBase) || /^(https?:)?\/\//i.test(path) ? url.href : `${url.pathname}${url.search}`
}

export function validateArtistPhotos(mainPhotos, backgroundPhotos, retainedCount = 0) {
  const files = [...mainPhotos, ...backgroundPhotos]
  if (files.length + retainedCount > 20) return 'Можно выбрать не более 20 фотографий в обеих группах.'
  for (const file of files) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return `«${file.name}»: выберите JPEG, PNG или WebP.`
    if (file.size > 10 * 1024 ** 2) return `«${file.name}»: размер файла превышает 10 МиБ.`
  }
  if (files.reduce((size, file) => size + file.size, 0) > 50 * 1024 ** 2) return 'Суммарный размер фотографий не должен превышать 50 МиБ.'
  return ''
}

/** @returns {Promise<ArtistSummary>} */
export const createArtist = (values, csrfToken) => saveArtist(values, csrfToken)

/** @returns {Promise<ArtistSummary>} */
export const updateArtist = (id, values, csrfToken) => saveArtist(values, csrfToken, id)

export async function deleteArtist(id, deleteSongs, csrfToken) {
  const response = await fetch(`${endpoint}/${encodeURIComponent(id)}?deleteSongs=${deleteSongs}`, {
    method: 'DELETE',
    credentials: 'same-origin',
    headers: { Accept: 'application/json', 'X-CSRF-Token': csrfToken },
  })
  if (response.status === 204) return
  const problem = await response.json().catch(() => null)
  if (['admin_step_up_required', 'step_up_required'].includes(problem?.code)) {
    throw new Error('Для удаления требуется подтверждение входа в аккаунт.')
  }
  const messages = {
    401: 'Войдите в Live ID, чтобы удалить исполнителя.',
    403: 'Удалить исполнителя может только суперадминистратор.',
    404: 'Исполнитель уже удалён или недоступен.',
  }
  throw new Error(messages[response.status] ?? `Не удалось удалить исполнителя (HTTP ${response.status}).`)
}

async function saveArtist({ name, mainPhotos = [], backgroundPhotos = [], retainedMainPhotoIds = [], retainedBackgroundPhotoIds = [] }, csrfToken, id) {
  const trimmed = name.trim()
  if (!trimmed || Array.from(trimmed).length > 200) throw new Error('Введите имя длиной от 1 до 200 символов.')
  const formData = new FormData()
  formData.append('name', trimmed)
  mainPhotos.forEach(file => formData.append('mainPhotos', file))
  backgroundPhotos.forEach(file => formData.append('backgroundPhotos', file))
  if (id) {
    formData.append('retainedMainPhotoIds', JSON.stringify(retainedMainPhotoIds))
    formData.append('retainedBackgroundPhotoIds', JSON.stringify(retainedBackgroundPhotoIds))
  }
  let response
  try {
    response = await fetch(id ? `${endpoint}/${encodeURIComponent(id)}` : endpoint, {
      method: id ? 'PUT' : 'POST',
      credentials: 'same-origin',
      headers: { Accept: 'application/json', 'X-CSRF-Token': csrfToken },
      body: formData,
    })
  } catch {
    throw new Error('Не удалось связаться с сервером. Результат запроса неизвестен; проверьте каталог перед повторной отправкой.')
  }
  if (response.status !== (id ? 200 : 201)) {
    let problem
    try { problem = await response.json() } catch { problem = null }
    const messages = {
      artist_exists: 'Исполнитель с таким именем уже есть в каталоге.',
      invalid_artist_name: 'Введите имя длиной от 1 до 200 символов.',
      unauthenticated: 'Войдите в Live ID, чтобы сохранить исполнителя.',
      forbidden: id ? 'Редактировать исполнителя может только суперадминистратор.' : 'Для добавления исполнителя нужно право подготовки материалов.',
      invalid_artist_photos: 'Проверьте фотографии: допустимые форматы, количество и сохранённые изображения.',
      artist_photos_too_large: 'Суммарный размер новых и сохранённых фотографий превышает 50 МиБ.',
      media_storage_unavailable: 'Хранилище фотографий временно недоступно. Изменения не сохранены.',
      live_account_unavailable: 'Сервис авторизации временно недоступен.',
      admin_step_up_required: 'Для этой операции требуется подтверждение входа в аккаунт.',
      step_up_required: 'Для этой операции требуется подтверждение входа в аккаунт.',
    }
    const statuses = {
      400: 'Некорректный запрос. Проверьте имя и выбранные фотографии.',
      401: messages.unauthenticated,
      403: messages.forbidden,
      404: 'Исполнитель не найден. Возможно, карточка больше недоступна.',
      413: 'Превышен допустимый размер загрузки: до 10 МиБ на файл и 50 МиБ суммарно.',
      422: 'Проверьте имя и фотографии: JPEG, PNG или WebP, не более 20 файлов.',
      503: messages.live_account_unavailable,
    }
    const error = new Error(messages[problem?.code] ?? statuses[response.status] ?? `Не удалось сохранить исполнителя (HTTP ${response.status}). Проверьте каталог перед повторной отправкой.`)
    error.code = problem?.code
    error.status = response.status
    throw error
  }
  try { return await response.json() } catch { throw new Error('Сервер вернул некорректный ответ. Проверьте каталог перед повторной отправкой.') }
}
