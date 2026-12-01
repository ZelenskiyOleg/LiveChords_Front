/**
 * Поле контракта NewSong из /api/openapi.json.
 * @typedef {Object} SongVideoFields
 * @property {string[] | null} [videoUrls] Полная замена массива; [] удаляет все ссылки.
 */
export function isHttpVideoUrl(value) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value.trim())) return false
  try {
    const url = new URL(value.trim())
    return (url.protocol === 'https:' || url.protocol === 'http:') && Boolean(url.hostname)
  } catch { return false }
}

export function normalizeVideoUrls(value) {
  return Array.isArray(value) ? value.filter((url) => typeof url === 'string').map((url) => url.trim()).filter(Boolean) : []
}

function errorMessage(code, status, fallback) {
  const messages = {
    unauthenticated: 'Войдите в Live ID, чтобы управлять песнями.',
    forbidden: 'Создавать, редактировать и удалять песни может только супер админ.',
    admin_step_up_required: 'Для этой операции сервер требует подтверждение входа.',
    step_up_required: 'Для этой операции сервер требует подтверждение входа.',
    live_account_unavailable: 'Live ID временно недоступен.',
    stale_version: 'Песня изменена в другом окне. Обновите редактор перед сохранением.',
    draft_version_conflict: 'Песня изменена в другом окне. Обновите редактор перед сохранением.',
    conflict: 'Песня изменена в другом окне. Изменения не перезаписаны; требуется загрузить актуальную версию.',
    invalid_song: 'Проверьте название, язык и содержание песни.',
    empty_performance: 'Добавьте текст или аккорды и включите секцию в структуру композиции.',
    invalid_song_metadata: 'Укажите название, язык и положительный темп, если он задан.',
    artist_id_required: 'Выберите исполнителя из каталога.',
    audio_too_large: 'Аудиофайл превышает ограничение 50 МиБ.',
    invalid_audio: 'Не удалось обработать аудио. Загрузите MP3, WAV (PCM) или OGG (Vorbis).',
    duplicate_audio: 'Такая аудиозапись уже загружена.',
  }
  return messages[code] ?? `${fallback} (HTTP ${status}).`
}

async function request(path, { method = 'GET', csrfToken, body, fallback = 'Не удалось сохранить песню' } = {}) {
  let response
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
  } catch {
    throw new Error('Не удалось связаться с сервером. Проверьте подключение и повторите попытку.')
  }
  if (!response.ok) {
    let problem
    try { problem = await response.json() } catch { problem = null }
    const error = new Error(errorMessage(problem?.code, response.status, fallback))
    error.code = problem?.code
    error.status = response.status
    throw error
  }
  if (response.status === 204) return null
  try { return await response.json() } catch { throw new Error('Сервер вернул некорректный ответ.') }
}

/** @param {SongVideoFields & Record<string, unknown>} proposal */
export async function savePublishedSong(id, proposal, coverFile, audioFile, csrfToken, isNew) {
  const form = new FormData()
  form.append('song', new Blob([JSON.stringify(proposal)], { type: 'application/json' }))
  if (coverFile) form.append('cover', coverFile)
  if (audioFile) form.append('audio', audioFile)
  let response
  try {
    response = await fetch(isNew ? '/api/songs' : `/api/songs/${encodeURIComponent(id)}`, {
      method: isNew ? 'POST' : 'PUT',
      credentials: 'same-origin',
      headers: { Accept: 'text/plain, application/json', 'X-CSRF-Token': csrfToken },
      body: form,
    })
  } catch {
    throw new Error('Не удалось связаться с сервером. Проверьте подключение и повторите попытку.')
  }
  if (!response.ok) {
    let problem
    try { problem = await response.json() } catch { problem = null }
    const error = new Error(errorMessage(problem?.code, response.status, 'Не удалось сохранить песню'))
    error.code = problem?.code
    error.status = response.status
    throw error
  }
  const songId = (await response.text()).trim().replace(/^"|"$/g, '')
  if (!songId) throw new Error('Сервер не вернул идентификатор песни.')
  return { id: songId }
}

export const deletePublishedSong = (id, csrfToken) => request(`/api/moderation/songs/${encodeURIComponent(id)}`, {
  method: 'DELETE', csrfToken, fallback: 'Не удалось удалить песню',
})
