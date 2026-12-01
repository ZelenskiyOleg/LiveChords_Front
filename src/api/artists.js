export async function createArtist(name, csrfToken) {
  let response
  try {
    response = await fetch('/api/moderation/artists', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({ name }),
    })
  } catch {
    throw new Error('Не удалось связаться с сервером. Повторите попытку.')
  }

  if (!response.ok) {
    let problem
    try {
      problem = await response.json()
    } catch {
      problem = null
    }

    const messages = {
      artist_exists: 'Исполнитель с таким именем уже есть в каталоге.',
      invalid_artist_name: 'Введите имя длиной от 1 до 160 символов.',
      unauthenticated: 'Войдите в Live ID, чтобы добавить исполнителя.',
      forbidden: 'Для добавления исполнителя нужна роль модератора.',
      live_account_unavailable: 'Live ID временно недоступен.',
    }
    const error = new Error(messages[problem?.code]
      ?? `Не удалось создать исполнителя (HTTP ${response.status}).`)
    error.code = problem?.code
    error.status = response.status
    throw error
  }

  try {
    return await response.json()
  } catch {
    throw new Error('Сервер вернул некорректный ответ.')
  }
}
