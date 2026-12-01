export function catalogPath(resource, { q = '', limit = 24, offset = 0 } = {}) {
  return `/api/${resource}?${new URLSearchParams({ q, limit, offset })}`
}

export async function getPublic(path, signal) {
  let response
  try {
    response = await fetch(path, { signal, headers: { Accept: 'application/json' } })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Не удалось связаться с сервером. Проверьте подключение и повторите попытку.')
  }
  if (!response.ok) {
    const error = new Error(response.status === 404 ? 'Запись не найдена.' : `Не удалось загрузить данные (HTTP ${response.status}).`)
    error.status = response.status
    throw error
  }
  try {
    return await response.json()
  } catch {
    throw new Error('Сервер вернул некорректный ответ.')
  }
}
