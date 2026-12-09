import { validateAlbumCover } from './albums.js'
/**
 * Поле контракта NewSong из /api/openapi.json.
 * @typedef {Object} SongVideoFields
 * @property {string[] | null} [videoUrls] Полная замена массива; [] удаляет все ссылки.
 */
/**
 * Дополнение NewSong: при PUT пропуск/null сохраняет значение, false задаётся явно.
 * @typedef {Object} NewSongFlags
 * @property {boolean | null} [isCover]
 * @property {boolean | null} [isTranslation]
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

export function getSongVideoUrls(song) {
  return [...new Set(normalizeVideoUrls([...normalizeVideoUrls(song.videoUrls), song.youtubeUrl]))]
}

function errorMessage(code, status, fallback) {
  const messages = {
    unauthenticated: 'Войдите в Live ID, чтобы управлять песнями.',
    forbidden: 'Недостаточно прав для этой операции.',
    admin_step_up_required: 'Для этой операции сервер требует подтверждение входа.',
    step_up_required: 'Для этой операции сервер требует подтверждение входа.',
    live_account_unavailable: 'Live ID временно недоступен.',
    stale_version: 'Песня изменена в другом окне. Обновите редактор перед сохранением.',
    draft_version_conflict: 'Песня изменена в другом окне. Обновите редактор перед сохранением.',
    conflict: 'Песня изменена в другом окне. Изменения не перезаписаны; требуется загрузить актуальную версию.',
    invalid_song: 'Проверьте название, язык и содержание песни.',
    cover_relations_exist: 'Нельзя снять признак кавера: у песни есть связи с оригиналами, в том числе недоступными. Сначала удалите связи кавера.',
    translation_relations_exist: 'Нельзя снять признак перевода: у песни есть связи с оригиналами, в том числе недоступными. Сначала удалите связи перевода.',
    empty_performance: 'Заполните структуру композиции или добавьте секцию с текстом или аккордами в порядок исполнения.',
    invalid_song_metadata: 'Укажите название, язык и положительный темп, если он задан.',
    artist_id_required: 'Выберите исполнителя из каталога.',
    ambiguous_artist: 'Найдено несколько исполнителей с таким именем. Выберите нужного в списке.',
    audio_too_large: 'Аудиофайл превышает ограничение 50 МиБ.',
    invalid_audio: 'Не удалось обработать аудио. Загрузите MP3, WAV (PCM) или OGG (Vorbis).',
    duplicate_audio: 'Такая аудиозапись уже загружена.',
  }
  return messages[code] ?? `${fallback} (HTTP ${status}).`
}

export async function request(path, { method = 'GET', csrfToken, body, idempotencyKey, fallback = 'Не удалось сохранить песню', importArchive = false, previewArchive = false } = {}) {
  let response
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
        ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      ...(body ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}),
    })
  } catch {
    if (importArchive) throw new Error('Связь с сервером прервалась. Сервер мог продолжить обработку и сохранить песни. Проверьте каталог; повтор идентичного исходного ZIP использует журнал импорта.')
    throw Object.assign(new Error('Не удалось связаться с сервером. Проверьте подключение и повторите попытку.'), { network: true })
  }
  if (!response.ok) {
    let problem
    try { problem = await response.json() } catch { problem = null }
    const importMessages = {
      400: 'Некорректный запрос импорта.',
      401: 'Для импорта требуется авторизация.',
      403: 'Недостаточно прав для импорта песен.',
      413: 'Размер загрузки превышает 50 МиБ.',
      422: 'Архив или данные не прошли проверку.',
      500: 'Серверная ошибка импорта. Часть песен могла сохраниться; проверьте каталог.',
      503: 'Сервис импорта временно недоступен. Проверьте каталог перед повтором.',
    }
    const message = previewArchive && problem?.status === 'import_in_progress'
      ? 'Другой архив ещё обрабатывается. Дождитесь завершения и повторите действие.'
      : importArchive
      ? response.status === 409 && (problem?.status === 'import_in_progress' || problem?.code === 'import_in_progress')
        ? 'Другой импорт ещё выполняется. Дождитесь его завершения.'
        : importMessages[response.status] ?? errorMessage(problem?.code, response.status, fallback)
      : errorMessage(problem?.code, response.status, fallback)
    const error = new Error(message)
    error.code = problem?.code
    error.status = response.status
    error.problemStatus = problem?.status
    throw error
  }
  if (response.status === 204) return null
  try { return await response.json() } catch { throw new Error(importArchive ? 'Не удалось прочитать отчёт. Сервер мог сохранить песни; проверьте каталог перед повтором.' : 'Сервер вернул некорректный ответ.') }
}

export function validateImportArchive(file) {
  if (!file) return 'Выберите ZIP-файл.'
  if (!/\.zip$/i.test(file.name)) return 'Выберите файл с расширением ZIP.'
  if (file.size > 50 * 1024 ** 2) return 'Размер ZIP не должен превышать 50 МиБ.'
  return ''
}

export async function importSongs(file, csrfToken) {
  const validation = validateImportArchive(file)
  if (validation) throw new Error(validation)
  if (!csrfToken) throw new Error('Для импорта требуется действующая сессия с CSRF-токеном.')
  const body = new FormData()
  body.append('archive', file)
  const result = await request('/api/moderation/imports', { method: 'POST', csrfToken, body, importArchive: true, fallback: 'Не удалось импортировать песни' })
  if (!result || !['completed', 'partial', 'failed', 'requires_review'].includes(result.status) || typeof result.importId !== 'string' || !Number.isInteger(result.total) || !Array.isArray(result.songs) || !Array.isArray(result.warnings) || !Array.isArray(result.errors)) {
    throw new Error('Сервер вернул некорректный отчёт импорта. Песни могли сохраниться; проверьте каталог.')
  }
  return result
}

export function createImportSubmission(send = importSongs) {
  let sending = false
  return async (...args) => {
    if (sending) throw new Error('Импорт уже выполняется.')
    sending = true
    try { return await send(...args) } finally { sending = false }
  }
}

/** @param {SongVideoFields & Record<string, unknown>} proposal */
export async function savePublishedSong(id, proposal, coverFile, audioFile, csrfToken, isNew, newAlbum) {
  if (newAlbum && !isNew) throw new Error('Создать альбом можно только при публикации новой песни.')
  if (newAlbum?.cover) {
    const error = validateAlbumCover(newAlbum.cover)
    if (error) throw new Error(error)
  }
  const form = new FormData()
  const song = Array.isArray(proposal.videoUrls) ? { ...proposal, youtubeUrl: null } : proposal
  form.append('song', new Blob([JSON.stringify(song)], { type: 'application/json' }))
  if (newAlbum) {
    form.append('album', JSON.stringify(newAlbum.album))
    if (newAlbum.cover) form.append('albumCover', newAlbum.cover)
  }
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
    throw Object.assign(new Error('Не удалось связаться с сервером. Проверьте подключение и повторите попытку.'), { network: true })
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

function checkImportPreview(result) {
  if (!result?.report || !/^[a-f0-9]{64}$/.test(result.report.importId) || !Array.isArray(result.tracks) || !result.tracks.length || !Array.isArray(result.report.warnings) || result.tracks.some(track => !Number.isInteger(track.index) || !track.song?.document?.sections || !track.song.languageId)) {
    throw new Error('Сервер вернул некорректные данные для редактора.')
  }
  return result
}

export async function previewImport(file, csrfToken) {
  const validation = validateImportArchive(file)
  if (validation) throw new Error(validation)
  if (!csrfToken) throw new Error('Для подготовки архива требуется действующая сессия.')
  const body = new FormData()
  body.append('archive', file)
  return checkImportPreview(await request('/api/moderation/import-previews', { method: 'POST', csrfToken, body, previewArchive: true, fallback: 'Не удалось подготовить архив' }))
}

export async function loadImportPreview(importId) {
  if (!/^[a-f0-9]{64}$/.test(importId)) throw new Error('Некорректный идентификатор импорта.')
  return checkImportPreview(await request(`/api/moderation/import-previews/${importId}`, { previewArchive: true, fallback: 'Не удалось загрузить данные архива' }))
}

export async function loadImportAttachment(url, name) {
  if (!url?.startsWith('/api/moderation/import-previews/')) throw new Error('Некорректная ссылка на вложение архива.')
  const response = await fetch(url, { credentials: 'same-origin' })
  if (!response.ok) throw new Error(`Не удалось загрузить вложение архива (HTTP ${response.status}). Повторите открытие редактора.`)
  return new File([await response.blob()], name, { type: response.headers.get('Content-Type') || 'application/octet-stream' })
}

export async function resolveImportArtist(name, csrfToken) {
  return request('/api/moderation/import-previews/artist', { method: 'POST', csrfToken, body: { name }, previewArchive: true, fallback: 'Не удалось определить исполнителя' })
}

// Версии черновика и песни не взаимозаменяемы.
export const openMetadataDraft = (id, csrfToken) => request(`/api/moderation/songs/${encodeURIComponent(id)}/draft`, { method: 'POST', csrfToken })
export const saveMetadataDraft = (id, body, csrfToken) => request(`/api/moderation/drafts/${encodeURIComponent(id)}`, { method: 'PUT', body, csrfToken })
export const getMetadataDraft = id => request(`/api/moderation/drafts/${encodeURIComponent(id)}`)
export const resetMetadataDraft = (id, version, csrfToken) => request(`/api/moderation/drafts/${encodeURIComponent(id)}/reset`, { method: 'POST', body: { version }, csrfToken })
export const submitMetadataDraft = (id, body, csrfToken, idempotencyKey) => request(`/api/moderation/drafts/${encodeURIComponent(id)}/submissions`, { method: 'POST', body, csrfToken, idempotencyKey })
export const compareMetadataSubmission = id => request(`/api/moderation/submissions/${encodeURIComponent(id)}/comparison`)
export const approveMetadataSubmission = (id, body, csrfToken, idempotencyKey) => request(`/api/moderation/submissions/${encodeURIComponent(id)}/approve-correction`, { method: 'POST', body, csrfToken, idempotencyKey })
