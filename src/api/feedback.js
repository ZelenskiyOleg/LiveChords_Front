import { request } from './drafts.js'

const settingsPath = '/api/admin/feedback/settings'

export function submitFeedback(body, csrfToken) {
  return request('/api/feedback', { method: 'POST', body, csrfToken, fallback: 'Не удалось отправить обращение.' })
}

export function getFeedbackRecipient() {
  return request(settingsPath, { fallback: 'Не удалось загрузить адрес получателя.' })
}

export function saveFeedbackRecipient(email, csrfToken) {
  return request(settingsPath, { method: 'PUT', body: { email }, csrfToken, fallback: 'Не удалось сохранить адрес получателя.' })
}

export function listFeedback(status, offset, limit) {
  const params = new URLSearchParams({ offset, limit })
  if (status) params.set('status', status)
  return request(`/api/feedback?${params}`, { fallback: 'Не удалось загрузить обращения.' })
}

export function changeFeedbackStatus(id, status, csrfToken) {
  return request(`/api/feedback/${id}/status`, {
    method: 'PATCH', body: { status }, csrfToken, fallback: 'Не удалось изменить статус.',
  })
}
