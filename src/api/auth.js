export async function getSession(signal) {
  let response
  try {
    response = await fetch('/api/auth/session', {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
      signal,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Не удалось связаться с сервером. Проверьте подключение и повторите попытку.')
  }

  if (response.status === 401) return null
  if (!response.ok) {
    throw new Error(response.status === 503
      ? 'Сервис авторизации временно недоступен.'
      : `Не удалось проверить аккаунт (HTTP ${response.status}).`)
  }

  try {
    return await response.json()
  } catch {
    throw new Error('Сервер вернул некорректный ответ.')
  }
}

export function beginLogin(returnTo = '/account') {
  const safeReturnTo = returnTo.startsWith('/') && !returnTo.startsWith('//')
    ? returnTo
    : '/account'
  window.location.assign(`/api/auth/login?returnTo=${encodeURIComponent(safeReturnTo)}`)
}

export async function beginAdminStepUp(csrfToken, returnTo = '/artists') {
  let response
  try {
    response = await fetch(`/api/auth/mfa?returnTo=${encodeURIComponent(returnTo)}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'X-CSRF-Token': csrfToken,
      },
    })
  } catch {
    throw new Error('Не удалось связаться с Live ID. Повторите попытку.')
  }

  if (!response.ok) {
    throw new Error(response.status === 503
      ? 'Live ID временно недоступен.'
      : 'Не удалось подтвердить административный доступ.')
  }

  let authorization
  try {
    authorization = await response.json()
  } catch {
    throw new Error('Live ID вернул некорректный ответ.')
  }
  if (!authorization.url) throw new Error('Live ID не вернул адрес подтверждения.')
  window.location.assign(authorization.url)
}

export async function endSession(csrfToken) {
  let response
  try {
    response = await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'X-CSRF-Token': csrfToken,
      },
    })
  } catch {
    throw new Error('Не удалось связаться с сервером. Повторите попытку.')
  }

  if (response.status === 401) return null
  if (!response.ok) {
    throw new Error(response.status === 503
      ? 'Сервис авторизации временно недоступен.'
      : `Не удалось выйти из аккаунта (HTTP ${response.status}).`)
  }
  return response.headers.get('X-LiveChords-Logout-URL')
}
