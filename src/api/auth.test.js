import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { getSession } from './auth.js'
import useAuth from './useAuth.js'

test('При серверном рендеринге сессия ожидает загрузки без запроса', t => {
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 401 }))
  function State() {
    const { loading, error, session } = useAuth()
    assert.equal(loading, true)
    assert.equal(error, '')
    assert.equal(session, null)
    return null
  }
  renderToStaticMarkup(createElement(State))
  assert.equal(request.mock.callCount(), 0)
})

test('Загрузка сессии отличает гостя от временного отказа и допускает повтор', async t => {
  const replies = [
    new Response(null, { status: 401 }),
    new Response(null, { status: 503 }),
    Response.json({ displayName: 'Тест' }),
  ]
  t.mock.method(globalThis, 'fetch', async () => replies.shift())
  assert.equal(await getSession(), null)
  await assert.rejects(getSession(), /временно недоступен/)
  assert.deepEqual(await getSession(), { displayName: 'Тест' })
})

test('Отмена загрузки сессии не превращается в ошибку сети', async t => {
  const controller = new AbortController()
  controller.abort()
  t.mock.method(globalThis, 'fetch', async (_, { signal }) => signal.throwIfAborted())
  await assert.rejects(getSession(controller.signal), { name: 'AbortError' })
})
