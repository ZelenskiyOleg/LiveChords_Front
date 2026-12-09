import { request } from './drafts.js'

const VIEW_DURATION_MS = 5000
const PLAY_DURATION_MS = 30000
const RETRY_DELAY_MS = 350
let guestQueue = Promise.resolve()

const sendEvent = (id, body, session) => request(`/api/songs/${encodeURIComponent(id)}/events`, {
  method: 'POST',
  body,
  csrfToken: session?.csrfToken,
})

export function createSongEvent(songId, fields, send = sendEvent) {
  const body = { ...fields, eventId: crypto.randomUUID() }
  let started = false

  return async (session, isCurrentSession = () => true) => {
    if (started) return false
    started = true

    async function deliver() {
      let retriedCookie = false
      let retriedTemporaryError = false
      while (isCurrentSession()) {
        try {
          await send(songId, body, session)
          return true
        } catch (error) {
          if (!session && !retriedCookie && error.status === 428 && error.code === 'song_event_guest_cookie_required') {
            retriedCookie = true
            continue
          }
          if (retriedTemporaryError || !(error.network || error.status === 429 || error.status === 503)) return false
          retriedTemporaryError = true
          await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS))
        }
      }
      return false
    }

    if (session) return deliver()
    const result = guestQueue.then(deliver)
    guestQueue = result.catch(() => {})
    return result
  }
}

export function watchSongView(report, page = document) {
  let timer
  function stop() {
    clearTimeout(timer)
    page.removeEventListener('visibilitychange', restart)
  }

  function restart() {
    clearTimeout(timer)
    if (page.visibilityState !== 'visible') return
    timer = setTimeout(() => {
      if (page.visibilityState !== 'visible') return
      stop()
      report(VIEW_DURATION_MS)
    }, VIEW_DURATION_MS)
  }

  page.addEventListener('visibilitychange', restart)
  restart()
  return stop
}

export function createPlaybackTracker(durationSeconds, report, clock = () => performance.now()) {
  const threshold = durationSeconds > 0 && durationSeconds < 30
    ? Math.ceil(durationSeconds * 800)
    : PLAY_DURATION_MS
  let playbackId
  let elapsed = 0
  let last
  let running = false
  let qualified = false

  function emit(type, fields) {
    report({ type, playbackId, ...fields })
  }

  function checkpoint(audio, now = clock()) {
    last = { at: now, position: audio.currentTime, rate: audio.playbackRate }
  }

  function durationMs() {
    // Компенсируем погрешность при вычитании вещественных позиций аудио.
    return Math.floor(elapsed + 0.000001)
  }

  function tick(audio) {
    if (!running || audio.seeking) return
    const now = clock()
    if (last && last.rate > 0) {
      const wall = Math.max(0, now - last.at)
      const media = Math.max(0, audio.currentTime - last.position) * 1000 / last.rate
      elapsed += Math.min(wall, media)
    }
    checkpoint(audio, now)
    if (!qualified && durationMs() >= threshold) {
      qualified = true
      emit('play', { durationMs: durationMs() })
    }
  }

  return {
    playing(audio) {
      if (!playbackId) {
        playbackId = crypto.randomUUID()
        elapsed = 0
        qualified = false
        emit('playback_started')
      }
      running = true
      checkpoint(audio)
    },
    tick,
    pause(audio) {
      tick(audio)
      running = false
    },
    seeking() { last = undefined },
    seeked(audio) { checkpoint(audio) },
    end(audio, completed) {
      if (!playbackId) return
      tick(audio)
      running = false
      emit('playback_ended', { durationMs: durationMs(), completed })
      playbackId = undefined
    },
  }
}
