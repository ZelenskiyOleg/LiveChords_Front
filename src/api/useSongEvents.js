import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPlaybackTracker, watchSongView } from './songEvents.js'
import { goal } from './metrika.js'

export function useSongView(songId, ready, reportEvent) {
  const [visitId] = useState(() => crypto.randomUUID())
  const reported = useRef(false)

  useEffect(() => {
    if (!ready || reported.current) return
    return watchSongView(durationMs => {
      reported.current = true
      reportEvent(songId, { type: 'view', source: 'song_page', visitId, durationMs })
    })
  }, [songId, ready, reportEvent, visitId])

  return visitId
}

export function useSongPlaybackEvents({ songId, durationSeconds, audioRef, reportEvent, getVisitId }) {
  const latest = useRef(null)
  useLayoutEffect(() => {
    latest.current = { durationSeconds, reportEvent, getVisitId }
  }, [durationSeconds, reportEvent, getVisitId])

  useLayoutEffect(() => {
    const audio = audioRef?.current
    if (!audio) return

    let visitId
    const tracker = createPlaybackTracker(latest.current.durationSeconds, event => {
      if (event.type === 'playback_started') {
        visitId = latest.current.getVisitId?.()
        goal('lc_audio_start')
      }
      latest.current.reportEvent?.(songId, {
        ...event,
        source: visitId ? 'song_page' : 'other',
        ...(visitId ? { visitId } : {}),
      })
    })
    const handlers = {
      playing: () => tracker.playing(audio),
      timeupdate: () => tracker.tick(audio),
      pause: () => tracker.pause(audio),
      waiting: () => tracker.pause(audio),
      seeking: () => tracker.seeking(),
      seeked: () => tracker.seeked(audio),
      ratechange: () => tracker.seeked(audio),
      ended: () => tracker.end(audio, true),
      error: () => tracker.pause(audio),
    }

    for (const [name, handler] of Object.entries(handlers)) audio.addEventListener(name, handler)
    return () => {
      for (const [name, handler] of Object.entries(handlers)) audio.removeEventListener(name, handler)
      tracker.end(audio, audio.ended)
    }
  }, [songId, audioRef])
}
