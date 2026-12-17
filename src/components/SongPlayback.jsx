import { Button, Card, CardBody, CardHeader, Image, Link, Slider } from '@heroui/react'
import { ChevronDown, Music2, Pause, Play } from 'lucide-react'
import { createContext, useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useMatch } from 'react-router-dom'
import { getPublic } from '../api/public.js'
import useAuth from '../api/useAuth.js'
import { createSongEvent } from '../api/songEvents.js'
import { useSongPlaybackEvents } from '../api/useSongEvents.js'
import { pauseOtherAudio } from './audioPlayback.js'
import { nextCatalogSong } from './nextCatalogSong.js'
import VolumeSlider from './VolumeSlider.jsx'

const SongPlaybackContext = createContext(null)

const CatalogPlaybackContext = createContext(null)

export function CatalogPlaybackConsumer({ children }) {
  return <CatalogPlaybackContext.Consumer>{children}</CatalogPlaybackContext.Consumer>
}

export function SongPlaybackConsumer({ children }) {
  return <SongPlaybackContext.Consumer>{children}</SongPlaybackContext.Consumer>
}

export default function SongPlayback({ children }) {
  const { session, loading: authLoading } = useAuth()
  const [track, setTrack] = useState(null)
  const [preparedTrack, setPreparedTrack] = useState(null)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(100)
  const [error, setError] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [loadingId, setLoadingId] = useState(null)
  const [notice, setNotice] = useState('')
  const pending = useRef(null)
  const queue = useRef(null)
  const audioRef = useRef(null)
  const originVisitId = useRef(null)
  const auth = useRef({ loading: true, session: null, pending: [] })
  const songRoute = useMatch('/song/:id')

  const sendEvent = useCallback(event => {
    const currentSession = auth.current.session
    void event(currentSession, () => {
      const session = auth.current.session
      return session?.profileId === currentSession?.profileId && session?.csrfToken === currentSession?.csrfToken
    })
  }, [])

  const reportEvent = useCallback((songId, fields) => {
    const event = createSongEvent(songId, fields)
    if (auth.current.loading) auth.current.pending.push(event)
    else sendEvent(event)
  }, [sendEvent])

  useLayoutEffect(() => {
    auth.current.loading = authLoading
    auth.current.session = session
    if (!authLoading) auth.current.pending.splice(0).forEach(sendEvent)
  }, [authLoading, session, sendEvent])

  useLayoutEffect(() => () => pending.current?.abort(), [])

  useLayoutEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume / 100
  }, [track, volume])

  const toggle = useCallback(async (nextTrack, visitId) => {
    pending.current?.abort()
    pending.current = null
    setLoadingId(null)
    setNotice('')
    const switching = !sameTrack(track, nextTrack)
    if (switching) {
      audioRef.current?.pause()
      // Подключаем новый источник и запускаем его в рамках нажатия пользователя.
      flushSync(() => {
        setExpanded(false)
        setTrack(nextTrack)
        setPlaying(false)
        setCurrentTime(0)
        setDuration(0)
        setError(false)
      })
    }

    const audio = audioRef.current
    if (switching && Number.isFinite(audio.duration)) setDuration(audio.duration)
    if (!audio.paused) {
      audio.pause()
      return
    }

    originVisitId.current = visitId
    setError(false)
    if (audio.error) audio.load()
    try {
      await audio.play()
    } catch (cause) {
      if (audioRef.current === audio && cause.name !== 'AbortError') setError(true)
    }
  }, [track])

  const toggleSong = useCallback(async (song, songs) => {
    pending.current?.abort()
    queue.current = { songs: songs ? [...songs] : [song] }
    setNotice('')
    if (track?.id === song.id) {
      setExpanded(false)
      return toggle(track)
    }

    const request = new AbortController()
    pending.current = request
    setLoadingId(song.id)
    try {
      // Some catalog endpoints omit the audio fields from their summaries.
      const detail = song.audioUrl === undefined
        ? await getPublic('/api/songs/' + encodeURIComponent(song.publicId ?? song.id), request.signal)
        : song
      if (request.signal.aborted) return
      if (!detail.audioUrl) {
        setNotice('У песни «' + song.title + '» нет аудиозаписи.')
        return
      }
      return toggle({
        id: song.id, publicId: song.publicId, title: song.title, coverUrl: song.coverUrl,
        src: detail.audioUrl, durationSeconds: detail.audioDurationSeconds,
      })
    } catch {
      if (!request.signal.aborted) setNotice('Не удалось загрузить запись «' + song.title + '». Попробуйте ещё раз.')
    } finally {
      if (pending.current === request) {
        pending.current = null
        setLoadingId(null)
      }
    }
  }, [track, toggle])

  const toggleDetail = useCallback((nextTrack, visitId) => {
    queue.current = null
    return toggle(nextTrack, visitId)
  }, [toggle])

  async function playNext() {
    const list = queue.current?.songs
    if (!list) return
    const request = new AbortController()
    pending.current?.abort()
    pending.current = request
    try {
      const next = await nextCatalogSong(list, track?.id, (song, signal) => {
        setLoadingId(song.id)
        return getPublic('/api/songs/' + encodeURIComponent(song.publicId ?? song.id), signal)
      }, request.signal)
      if (next && !request.signal.aborted) {
        const { song, detail } = next
        return toggle({
          id: song.id, publicId: song.publicId, title: song.title, coverUrl: song.coverUrl,
          src: detail.audioUrl, durationSeconds: detail.audioDurationSeconds,
        })
      }
    } catch {
      if (!request.signal.aborted) setNotice('Не удалось загрузить следующую песню. Попробуйте ещё раз.')
    } finally {
      if (pending.current === request) {
        pending.current = null
        setLoadingId(null)
      }
    }
  }

  // Catalog cards do not need to re-render on every audio time update.
  const catalogPlayback = useMemo(() => ({
    activeId: track?.id, playing, loadingId, toggleSong,
  }), [track, playing, loadingId, toggleSong])

  function seek(time) {
    const audio = audioRef.current
    if (!audio || !Number.isFinite(audio.duration)) return
    audio.currentTime = time
    setCurrentTime(audio.currentTime)
  }

  function syncPlaying({ currentTarget: audio }) {
    const active = !audio.paused && !audio.ended
    if (active) pauseOtherAudio(audio)
    setPlaying(active)
  }

  return (
    <SongPlaybackContext.Provider value={{ session, authLoading, reportEvent, track, playing, currentTime, duration, volume, setVolume, error, toggle: toggleDetail, seek, setPreparedTrack }}>
      <CatalogPlaybackContext.Provider value={catalogPlayback}>
        {children}
      </CatalogPlaybackContext.Provider>
      {notice && <div role="status" className="catalog-playback-notice">
        {notice}
        <Button isIconOnly size="sm" variant="light" aria-label="Закрыть" onPress={() => setNotice('')}>×</Button>
      </div>}
      {[track, sameTrack(track, preparedTrack) ? null : preparedTrack].map(candidate => {
        if (!candidate) return null
        const active = candidate === track
        const events = active ? {
          onPlay: syncPlaying,
          onPause: syncPlaying,
          onEnded: event => { syncPlaying(event); void playNext() },
          onTimeUpdate: ({ currentTarget: audio }) => setCurrentTime(audio.currentTime),
          onDurationChange: ({ currentTarget: audio }) => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0),
          onError: () => { setError(true); setPlaying(false) },
          onCanPlay: () => setError(false),
        } : {}
        return <PlaybackAudio key={JSON.stringify([candidate.id, candidate.src])} track={candidate}
          reportEvent={reportEvent} getVisitId={() => originVisitId.current} audioRef={active ? audioRef : null} {...events} />
      })}
      {track && songRoute?.params.id !== track.id && songRoute?.params.id !== String(track.publicId ?? track.id) && (
        <MiniPlayer expanded={expanded} setExpanded={setExpanded} key={track.src} track={track} playing={playing} currentTime={currentTime}
          duration={duration} volume={volume} setVolume={setVolume} error={error} onToggle={() => toggle(track)} onSeek={seek} />
      )}
    </SongPlaybackContext.Provider>
  )
}

function MiniPlayer({ expanded, setExpanded, track, playing, currentTime, duration, volume, setVolume, error, onToggle, onSeek }) {
  const detailsId = useId()
  const formatTime = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

  return (
    <div className="site-song-player-space">
      <Card as="section" isBlurred shadow="sm" className="site-song-player" aria-label="Мини-плеер">
        <CardHeader className="site-song-player-header">
          <Button type="button" variant="flat" isIconOnly onPress={onToggle}
            aria-label={playing ? 'Приостановить аудио' : 'Воспроизвести аудио'}>
            {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
          </Button>
          <Button type="button" variant="light" className="site-song-player-expand"
            aria-expanded={expanded} aria-controls={detailsId}
            onPress={() => setExpanded(value => !value)}>
            <span className="site-song-player-cover" aria-hidden="true">
              {track.coverUrl ? <Image removeWrapper radius="none" src={track.coverUrl} alt="" /> : <Music2 size={18} />}
            </span>
            <span className="site-song-player-title">{track.title}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </Button>
        </CardHeader>
        <CardBody id={detailsId} hidden={!expanded} className="site-song-player-details">
          <Slider size="sm" aria-label="Позиция воспроизведения" minValue={0} maxValue={duration || 1}
            step={0.1} value={Math.min(currentTime, duration)} isDisabled={!duration} onChange={onSeek} />
          <div className="site-song-player-times"><span>{formatTime(currentTime)}</span><span>{formatTime(duration)}</span></div>
          <div className="site-song-player-bottom">
            <Link href={`/song/${encodeURIComponent(track.publicId ?? track.id)}`} underline="hover" size="sm">Открыть песню</Link>
            <VolumeSlider value={volume} onChange={setVolume} />
          </div>
        </CardBody>
        {error && <p className="site-song-player-error" role="alert">Не удалось воспроизвести аудиозапись.</p>}
      </Card>
    </div>
  )
}

function sameTrack(left, right) {
  return left && right && left.id === right.id && left.src === right.src
}

function PlaybackAudio({ track, reportEvent, getVisitId, audioRef, ...events }) {
  useSongPlaybackEvents({ songId: track.id, durationSeconds: track.durationSeconds, audioRef, reportEvent, getVisitId })
  return <audio ref={audioRef} hidden preload={track.preload ? 'auto' : 'none'} src={track.src} {...events} />
}
