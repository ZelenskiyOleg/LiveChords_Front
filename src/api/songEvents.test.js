import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPlaybackTracker, createSongEvent, watchSongView } from './songEvents.js'

const songId = 'c91cd44c-cd22-439e-acf8-0ee8cbb0711a'
const visitId = 'af0d84b3-c65d-414a-a2c7-317aa7329244'
const view = { type: 'view', source: 'song_page', visitId, durationMs: 5000 }

test('Просмотр требует пяти секунд подряд и засчитывается один раз', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const page = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  let views = 0
  const stop = watchSongView(() => views++, page)
  const setVisibility = value => {
    page.visibilityState = value
    page.dispatchEvent(new Event('visibilitychange'))
  }
  t.mock.timers.tick(4900)
  setVisibility('hidden')
  t.mock.timers.tick(6000)
  setVisibility('visible')
  t.mock.timers.tick(4900)
  assert.equal(views, 0)
  t.mock.timers.tick(100)
  assert.equal(views, 1)
  setVisibility('hidden')
  setVisibility('visible')
  t.mock.timers.tick(5000)
  assert.equal(views, 1)
  stop()
})

test('Буферизация, пауза и перемотка не добавляют время, повторный запуск создаёт новый сеанс', () => {
  let now = 0
  const events = []
  const tracker = createPlaybackTracker(100, event => events.push(event), () => now)
  const audio = { currentTime: 0, playbackRate: 1, seeking: false }
  const advance = (ms, seconds) => {
    now += ms
    audio.currentTime += seconds
    tracker.tick(audio)
  }

  tracker.playing(audio)
  advance(10000, 10)
  tracker.pause(audio)
  advance(90000, 0)
  tracker.playing(audio)
  tracker.seeking()
  advance(100, 70)
  tracker.seeked(audio)
  tracker.pause(audio)
  advance(15000, 0)
  tracker.playing(audio)
  advance(19000, 19)
  assert.deepEqual(events.map(event => event.type), ['playback_started'])
  advance(1000, 1)
  tracker.end(audio, true)
  assert.deepEqual(events.map(event => event.type), ['playback_started', 'play', 'playback_ended'])
  assert.ok(events.every(event => event.playbackId === events[0].playbackId))
  assert.equal(events[1].durationMs, 30000)
  assert.deepEqual(events[2], { type: 'playback_ended', playbackId: events[0].playbackId, durationMs: 30000, completed: true })
  tracker.playing(audio)
  assert.notEqual(events[3].playbackId, events[0].playbackId)
  tracker.end(audio, false)
  tracker.end(audio, false)
  assert.deepEqual(events.slice(4), [{ type: 'playback_ended', playbackId: events[3].playbackId, durationMs: 0, completed: false }])
})

test('Короткий трек использует 80% длительности API с округлением вверх', () => {
  let now = 0
  const events = []
  const tracker = createPlaybackTracker(10.0001, event => events.push(event), () => now)
  const audio = { currentTime: 0, duration: 60, playbackRate: 1 }
  tracker.playing(audio)
  now = 8000
  audio.currentTime = 8
  tracker.tick(audio)
  assert.equal(events.length, 1)
  now = 8001
  audio.currentTime = 8.001
  tracker.tick(audio)
  assert.equal(events[1]?.type, 'play')
  assert.equal(events[1]?.durationMs, 8001)
})

test('Перемотка в конец не засчитывает короткий трек', () => {
  const events = []
  let now = 0
  const tracker = createPlaybackTracker(0.1, event => events.push(event), () => now)
  const audio = { currentTime: 0, playbackRate: 1 }
  tracker.playing(audio)
  tracker.seeking()
  now = 100
  audio.currentTime = 0.1
  tracker.seeked(audio)
  tracker.end(audio, true)
  assert.deepEqual(events.map(event => event.type), ['playback_started', 'playback_ended'])
  assert.equal(events[1].durationMs, 0)
})

test('Гостевые запросы ждут получения cookie и повторяют то же тело только один раз', async () => {
  const bodies = []
  let acceptCookie
  const cookieResponse = new Promise(resolve => { acceptCookie = resolve })
  const send = async (id, body) => {
    bodies.push(body)
    if (bodies.length <= 2) {
      await cookieResponse
      throw Object.assign(new Error(), { status: 428, code: 'song_event_guest_cookie_required' })
    }
  }
  const first = createSongEvent(songId, view, send)
  const second = createSongEvent(songId, { ...view, visitId: crypto.randomUUID() }, send)
  const results = [first(null), first(null), second(null)]
  await Promise.resolve()
  assert.equal(bodies.length, 1)
  acceptCookie()
  assert.deepEqual(await Promise.all(results), [false, false, true])
  assert.deepEqual(bodies[0], bodies[1])
  assert.notEqual(bodies[0].eventId, bodies[2].eventId)
})

test('Сетевые ошибки, 429 и 503 повторяются с задержкой и прежним телом', async () => {
  for (const problem of [{ network: true }, { status: 429 }, { status: 503 }]) {
    const calls = []
    const event = createSongEvent(songId, view, async (id, body) => {
      calls.push(body)
      if (calls.length === 1) throw Object.assign(new Error(), problem)
    })
    const before = performance.now()
    assert.equal(await event({ profileId: 'p', csrfToken: 'csrf' }), true)
    assert.ok(performance.now() - before >= 100)
    assert.deepEqual(calls, [calls[0], calls[0]])
  }
})

test('Ошибки HTTP 401, 403, 404, 409, 422 и 428 с другим кодом не повторяются', async () => {
  for (const status of [401, 403, 404, 409, 422, 428]) {
    let calls = 0
    const event = createSongEvent(songId, view, async () => {
      calls++
      throw Object.assign(new Error(), { status, code: 'other' })
    })
    assert.equal(await event(null), false)
    assert.equal(calls, 1)
  }
})

test('POST отправляет JSON, cookie и CSRF; 204 имеет пустое тело', async t => {
  const request = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, `/api/songs/${songId}/events`)
    assert.equal(options.method, 'POST')
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.headers['Content-Type'], 'application/json')
    assert.equal(options.headers['X-CSRF-Token'], 'csrf')
    const { eventId, ...body } = JSON.parse(options.body)
    assert.match(eventId, /^[0-9a-f-]{36}$/)
    assert.deepEqual(body, view)
    return new Response(null, { status: 204 })
  })
  assert.equal(await createSongEvent(songId, view)({ profileId: 'p', csrfToken: 'csrf' }), true)
  assert.equal(request.mock.callCount(), 1)
})
