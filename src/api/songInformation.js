export const METADATA_LABELS = { themes: 'Темы', genres: 'Жанры', label: 'Лейбл', writers: 'Авторы', publishers: 'Издатель', releaseYear: 'Год' }
const arrays = new Set(['themes', 'themeIds', 'genres', 'writers', 'publishers'])
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const metadataKeys = input => Object.keys(METADATA_LABELS).map(key => key === 'themes' && ('themeIds' in input || !('themes' in input)) ? 'themeIds' : key)
const trim = value => value.replace(/^\p{White_Space}+|\p{White_Space}+$/gu, '')
export function normalizeMetadata(input = {}) {
  const text = value => {
    if (typeof value !== 'string') throw new Error('Ожидается текстовое значение.')
    const result = trim(value)
    if (!result || [...result].length > 200 || /[\p{Cc}<>]/u.test(result)) throw new Error('Значение должно содержать 1–200 символов без управляющих символов и угловых скобок.')
    return result
  }
  return Object.fromEntries(metadataKeys(input).map(key => {
    const value = input[key]
    if (arrays.has(key)) {
      if (value !== undefined && (!Array.isArray(value) || value.length > 50)) throw new Error('В списке допускается не более 50 элементов.')
      const values = (value ?? []).map(item => {
        if (key !== 'themeIds') return text(item)
        if (typeof item !== 'string' || !uuid.test(item)) throw new Error('Выберите темы из справочника.')
        return item.toLowerCase()
      })
      return [key, [...new Set(values)]]
    }
    if (key === 'releaseYear') {
      if (value != null && (!Number.isInteger(value) || value < 1 || value > 9999)) throw new Error('Год должен быть целым числом от 1 до 9999.')
      return [key, value ?? null]
    }
    return [key, value == null ? null : text(value)]
  }))
}
export function metadataFields(metadata = {}) {
  return { ...Object.fromEntries(Object.keys(METADATA_LABELS).filter(key => key !== 'themes').map(key => [key, arrays.has(key) ? (metadata[key] ?? []).join('\n') : String(metadata[key] ?? '')])), themeIds: [...(metadata.themeIds ?? [])] }
}
export function metadataFromFields(fields) {
  if (fields.themes?.trim()) throw new Error('Ранее введённые названия тем нужно выбрать из справочника. Старый ввод сохранён.')
  const input = Object.fromEntries(Object.keys(METADATA_LABELS).filter(key => key !== 'themes').map(key => {
    const value = fields[key] ?? ''
    if (arrays.has(key)) return [key, value === '' ? [] : value.split('\n')]
    if (key === 'releaseYear') {
      const year = trim(value)
      if (year && !/^[0-9]+$/.test(year)) throw new Error('Год должен быть целым числом от 1 до 9999.')
      return [key, year ? Number(year) : null]
    }
    return [key, trim(value) === '' ? null : value]
  }))
  return normalizeMetadata({ ...input, themeIds: fields.themeIds ?? [] })
}
export function metadataPatch(original, proposed) {
  const next = normalizeMetadata(proposed)
  const base = normalizeMetadata(original)
  return Object.fromEntries(Object.entries(next).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(base[key])))
}
export function draftPayload(draft, proposed) {
  const proposal = { ...draft.proposal }
  for (const key of ['metadata', 'addedBy', 'addedAt', 'statistics']) delete proposal[key]
  const patch = metadataPatch(draft.proposal.metadata, proposed)
  return { version: draft.version, proposal, resolvedConflicts: [], ...(Object.keys(patch).length ? { metadata: patch } : {}) }
}
export function displayMetadata(value) {
  return Array.isArray(value) ? value.join(', ') || 'Нет данных' : value == null || value === '' ? 'Нет данных' : String(value)
}
export function informationRows(song) {
  const date = song.addedAt ? new Date(song.addedAt) : null
  return [
    ...Object.entries(METADATA_LABELS).map(([key, label]) => [label, displayMetadata(song.metadata?.[key])]),
    ['ID песни', song.id ?? 'Нет данных'],
    ['Добавил', song.addedBy?.displayName || 'Нет данных'],
    ['Дата добавления', date && Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'short' }).format(date) : 'Нет данных'],
    ...[['playCount', 'Прослушивания'], ['viewCount', 'Просмотры']].map(([key, label]) => [label, song.statistics?.[key] == null ? 'Нет данных' : new Intl.NumberFormat('ru-RU').format(song.statistics[key])]),
  ]
}
