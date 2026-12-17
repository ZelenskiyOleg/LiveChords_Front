import SongFeedback from '../components/SongFeedback.jsx'
import { Select, SelectItem, Button, Link, Image, Spinner, Popover, PopoverTrigger, PopoverContent, Slider, Tooltip, Dropdown, DropdownTrigger, DropdownMenu, DropdownItem } from '@heroui/react'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  RotateCcw,
  AudioLines,
  SlidersVertical,
  Eye,
  BookOpen,
  FileMusic,
  Info,
  Printer,
  Share2,
  ThumbsUp,
  Star,
  Copy,
  Columns2,
  MoreHorizontal,
  Pencil,
  Video,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
} from 'lucide-react'
import usePublic from '../api/usePublic.js'
import { beginLogin } from '../api/auth.js'
import { getSongFavorite, setSongFavorite } from '../api/favorites.js'
import { useSongView } from '../api/useSongEvents.js'
import { SHARP_ROOTS, nearestKeyShift, transposeChord } from '../api/chordNotation.js'
import { getMusicServiceLinks } from '../api/musicLinks.js'
import { informationRows } from '../api/songInformation.js'
import { getVersionOriginals, getDocumentSource, displaySongDocument } from '../api/songCovers.js'
import ApiState from '../components/ApiState.jsx'
import SongRelations from '../components/SongRelations.jsx'
import GuitarChordDiagram from '../components/GuitarChordDiagram.jsx'
import PianoChordDiagram from '../components/PianoChordDiagram.jsx'
import { canUseMultitracks } from '../api/multitracks.js'
import Multitracks from '../components/Multitracks.jsx'
import AudioScrubber from '../components/AudioScrubber.jsx'
import TiltedCard from '../components/TiltedCard.jsx'
import { SongPlaybackConsumer } from '../components/SongPlayback.jsx'
import ArtistPhoto from '../components/ArtistPhoto.jsx'
import Velaris from '../components/ui/velaris.tsx'
import { ShaderBackground } from '../components/ui/halftone-vibe.tsx'
import { pauseOtherAudio } from '../components/audioPlayback.js'
import { isHttpVideoUrl, normalizeVideoUrls } from '../api/drafts.js'


const LISTEN_LABELS = {
  yandexMusic: 'Слушать на Я.Музыке',
  appleMusic: 'Слушать в Apple Music',
  spotify: 'Слушать в Spotify',
  vkMusic: 'Слушать в VK Музыке',
  youtube: 'Слушать на YouTube',
}

function VolumeSlider({ value, onChange }) {
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    if (!dragging) return
    const stop = () => setDragging(false)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    window.addEventListener('blur', stop)
    return () => {
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      window.removeEventListener('blur', stop)
    }
  }, [dragging])

  return <div className="song-volume-wrap" onPointerDownCapture={() => setDragging(true)}>
    <Slider className="song-volume" classNames={{ thumb: 'song-volume-thumb' }} aria-label="Громкость" size="sm"
      minValue={0} maxValue={100} step={1} value={value} onChange={onChange}
      getValueText={current => `${current}%`} />
    {dragging && <span className="song-volume-value" aria-hidden="true">{value}%</span>}
  </div>
}

const CONTENT_TABS = [
  { id: 'lyrics', label: 'Слова', Icon: FileMusic },
  { id: 'translations', label: 'Треки', Icon: AudioLines },
  { id: 'guides', label: 'Гайды', Icon: BookOpen },
  { id: 'media', label: 'Информация', Icon: Info },
]

function SongContentTab({ tab, selected, onSelect, onKeyDown }) {
  const { id, label, Icon } = tab
  const [tooltipOpen, setTooltipOpen] = useState(false)
  const hoverTimer = useRef(null)

  useEffect(() => () => clearTimeout(hoverTimer.current), [])

  function closeTooltip() {
    clearTimeout(hoverTimer.current)
    setTooltipOpen(false)
  }

  return (
    <Tooltip content={label} delay={400} closeDelay={0} placement="top" trigger="focus"
      isOpen={tooltipOpen} onOpenChange={open => open ? setTooltipOpen(true) : closeTooltip()}>
      <Button
        variant="light" isIconOnly disableRipple
        type="button" role="tab" id={`song-tab-${id}`} aria-label={label}
        aria-controls={`song-panel-${id}`} aria-selected={selected}
        tabIndex={selected ? 0 : -1}
        onPointerEnter={event => {
          if (event.pointerType !== 'mouse') return
          clearTimeout(hoverTimer.current)
          hoverTimer.current = setTimeout(() => setTooltipOpen(true), 400)
        }}
        onPointerLeave={event => {
          if (event.pointerType === 'mouse') closeTooltip()
        }}
        onPress={() => { closeTooltip(); onSelect(id) }}
        onKeyDown={onKeyDown}
      >
        <Icon size={24} strokeWidth={1.75} aria-hidden="true" />
      </Button>
    </Tooltip>
  )
}

const DEFAULT_VELARIS_COLORS = ['#324c70', '#246b75', '#33644f', '#172838']

function SongHeroShader({ colors }) {
  const [halftone] = useState(() => Math.random() < 0.5)
  return halftone
    ? <ShaderBackground className="song-hero-velaris" colors={colors} />
    : <Velaris className="song-hero-velaris" height="100%" colors={colors ?? DEFAULT_VELARIS_COLORS} bg="#101b26" speed={1.25} grain={0.15} />
}

function AnimatedLoading() {
  return <Spinner className="song-cover-loading" color="white" label="Загрузка обложки" />
}

function SongCover({ src, title, views, playbackButton }) {
  const [loading, setLoading] = useState(true)

  return (
    <TiltedCard
      containerHeight="100%"
      containerWidth="100%"
      imageHeight="100%"
      imageWidth="100%"
      radius={12}
      rotateAmplitude={8}
      scaleOnHover={1.025}
      glare={0.25}
      showTooltip={false}
      gyroscope={false}
      intro={false}
    >
      {loading && <AnimatedLoading />}
      <Image
        removeWrapper
        disableSkeleton
        className="song-cover-image"
        src={src}
        alt={`Обложка песни «${title}»`}
        onLoad={() => setLoading(false)}
        onError={() => setLoading(false)}
      />
      <div className="song-cover-controls">
        {views != null && (
          <span className="song-cover-views">
            <Eye size={18} aria-hidden="true" />
            <span className="sr-only">Просмотры </span>{views}
          </span>
        )}
        {playbackButton}
      </div>
    </TiltedCard>
  )
}

function ChordPopover({ symbol, notation }) {
  const [openMode, setOpenMode] = useState(null)
  const closeTimer = useRef(null)

  useEffect(() => () => clearTimeout(closeTimer.current), [])

  function handlePointerEnter(event) {
    if (event.pointerType !== 'mouse') return
    clearTimeout(closeTimer.current)
    setOpenMode(mode => mode ?? 'hover')
  }

  function handlePointerLeave(event) {
    if (event.pointerType !== 'mouse') return
    clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => {
      setOpenMode(mode => mode === 'hover' ? null : mode)
    }, 140)
  }

  return (
    <Popover placement="bottom" offset={6} classNames={{ content: 'song-chord-popover' }}
      isOpen={openMode !== null} onOpenChange={open => setOpenMode(open ? 'press' : null)}>
      <PopoverTrigger>
        <Button data-ui-plain type="button" variant="light" className="lyric-chord-trigger"
          aria-label={`Аппликатуры для ${symbol}`}
          onPointerEnter={handlePointerEnter} onPointerLeave={handlePointerLeave}>
          {symbol}
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={`Аппликатуры для ${symbol}`}
        onPointerEnter={handlePointerEnter} onPointerLeave={handlePointerLeave}>
        <div className="song-chord-diagrams">
          <section aria-label="Гитара">
            <h3>Гитара</h3>
            <GuitarChordDiagram chord={symbol} fallback={<p>Аппликатура пока не добавлена.</p>} />
          </section>
          <section aria-label="Фортепиано">
            <h3>Фортепиано</h3>
            <PianoChordDiagram chord={symbol} notation={notation} fallback={<p>Аппликатура пока не добавлена.</p>} />
          </section>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export default function SongDetail() {
  const { id } = useParams()
  return <SongPlaybackConsumer>
    {playback => <Song key={id} id={id} playback={playback} />}
  </SongPlaybackConsumer>
}

function SongReaction({ songId, reaction, label, activeTitle, Icon }) {
  const storageKey = `livechords.song-reaction.${songId}.${reaction}`
  const [pressed, setPressed] = useState(() => {
    try { return window.localStorage.getItem(storageKey) === '1' } catch { return false }
  })

  function toggle() {
    const next = !pressed
    setPressed(next)
    try {
      if (next) window.localStorage.setItem(storageKey, '1')
      else window.localStorage.removeItem(storageKey)
    } catch { /* Состояние доступно в пределах открытой страницы. */ }
  }

  return (
    <Button variant="bordered" radius="full" isIconOnly type="button" className="song-overview-action"
      aria-label={label} aria-pressed={pressed} title={pressed ? activeTitle : label} onPress={toggle}>
      <Icon size={20} aria-hidden="true" fill={pressed ? 'currentColor' : 'none'} />
    </Button>
  )
}

function FavoriteButton({ songId, publicId, session, authLoading }) {
  const [isFavorite, setIsFavorite] = useState(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!session) return
    let active = true
    getSongFavorite(songId).then(value => {
      if (active) setIsFavorite(value)
    }).catch(cause => {
      if (active) setError(cause)
    })
    return () => { active = false }
  }, [session, songId, loadAttempt])

  const needsLogin = !session || error?.status === 401 || error?.status === 403
  const loading = authLoading || saving || (session && isFavorite === null && !error)
  const title = needsLogin ? 'Войти, чтобы добавить в избранное'
    : isFavorite === null && error ? 'Повторить проверку избранного'
    : isFavorite ? 'Убрать из избранного' : 'Добавить в избранное'

  async function toggleFavorite() {
    if (needsLogin) {
      beginLogin(`/song/${encodeURIComponent(publicId ?? songId)}`)
      return
    }
    setError(null)
    if (isFavorite === null) {
      setLoadAttempt(attempt => attempt + 1)
      return
    }
    setSaving(true)
    const next = !isFavorite
    try {
      await setSongFavorite(songId, next, session)
      setIsFavorite(next)
    } catch (cause) {
      setError(cause)
    } finally {
      setSaving(false)
    }
  }

  return <>
    <Button variant="bordered" radius="full" isIconOnly type="button" className="song-overview-action"
      aria-label={needsLogin || isFavorite === null ? title : 'Избранное'}
      aria-pressed={needsLogin ? undefined : isFavorite ?? undefined} title={title}
      isLoading={Boolean(loading)} isDisabled={Boolean(loading)} onPress={toggleFavorite}>
      <Star size={20} aria-hidden="true" fill={isFavorite && !needsLogin ? 'currentColor' : 'none'} />
    </Button>
    {error && <span className="basis-full" role="alert">
      {error.status === 401 ? 'Сессия истекла. Войдите снова.'
        : error.status === 404 ? 'Песня недоступна для добавления в избранное.' : error.message}
    </span>}
  </>
}

function Song({ id, playback }) {
  const { session, authLoading, reportEvent, setPreparedTrack } = playback
  const state = usePublic(`/api/songs/${encodeURIComponent(id)}`)
  const song = state.data
  const { id: songId, publicId, audioUrl, audioDurationSeconds, coverUrl, title, isCover, isTranslation } = song ?? {}
  const visitId = useSongView(songId, Boolean(song), reportEvent)
  const audioTrack = useMemo(() => audioUrl ? {
    id: songId, publicId, title, coverUrl, src: audioUrl, durationSeconds: audioDurationSeconds, preload: !isCover && !isTranslation,
  } : null, [songId, publicId, title, coverUrl, audioUrl, audioDurationSeconds, isCover, isTranslation])
  useEffect(() => {
    if (!audioTrack?.preload) return
    setPreparedTrack(audioTrack)
    return () => setPreparedTrack(current => current === audioTrack ? null : current)
  }, [audioTrack, setPreparedTrack])
  const [relationRevision, setRelationRevision] = useState(0)
  const [coverLinks, setCoverLinks] = useState({ data: null, error: null, loading: true })
  const [chosenOriginal, setChosenOriginal] = useState('')
  useEffect(() => {
    if (!song?.id) return
    const controller = new AbortController()
    async function load() {
      await Promise.resolve()
      if (controller.signal.aborted) return
      setCoverLinks({ data: null, error: null, loading: true })
      try {
        const data = await getVersionOriginals(song.id, controller.signal)
        if (!controller.signal.aborted) setCoverLinks({ data, error: null, loading: false })
      } catch (error) {
        if (!controller.signal.aborted) setCoverLinks({ data: null, error, loading: false })
      }
    }
    load()
    return () => controller.abort()
  }, [song?.id, relationRevision])
  const source = getDocumentSource(song, coverLinks.data, chosenOriginal)
  const originals = source.originals
  const originalId = source.selected?.songId
  const originalState = usePublic(originalId ? `/api/songs/${encodeURIComponent(originalId)}` : null)
  const songDocument = displaySongDocument(song, source, originalState.data)
  const structureText = songDocument?.structureText

  const videoUrls = [...new Set(normalizeVideoUrls([...(song?.videoUrls ?? []), song?.youtubeUrl]).filter(isHttpVideoUrl))]
  const [activeVideo, setActiveVideo] = useState(null)
  const [videoIndex, setVideoIndex] = useState(0)
  const currentVideoIndex = videoUrls.length ? videoIndex % videoUrls.length : 0
  function changeVideo(direction) {
    setActiveVideo(null)
    setVideoIndex((currentVideoIndex + direction + videoUrls.length) % videoUrls.length)
  }
  const artistState = usePublic(song?.artistId ? `/api/artists/${encodeURIComponent(song.artistId)}` : null)
  const sections = songDocument ? songDocument.performanceOrder.reduce((groups, appearance) => {
      const previous = groups.at(-1)
      if (previous?.id === appearance.sectionId) {
        previous.repeatCount += 1
      } else {
        groups.push({
          ...songDocument.sections.find((section) => section.id === appearance.sectionId),
          appearanceId: appearance.id,
          repeatCount: 1,
        })
      }
      return groups
    }, []) : []

  const [heroPalette, setHeroPalette] = useState({})
  const coverColors = useMemo(() => {
    const colors = Object.values(heroPalette).map(value => {
      const channels = value.match(/\d+/g)
      return channels ? `#${channels.map(channel => Number(channel).toString(16).padStart(2, '0')).join('')}` : '#1a2420'
    })
    return colors.length ? [...colors, colors[0]] : undefined
  }, [heroPalette])
  const [heroLayout] = useState(() => ({
    '--hero-x': `${15 + Math.random() * 55}%`,
    '--hero-y': `${15 + Math.random() * 60}%`,
    '--hero-angle': `${Math.floor(Math.random() * 360)}deg`,
  }))

  function extractCoverColors(event) {
    try {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 48
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return
      ctx.drawImage(event.currentTarget, 0, 0, 48, 48)
      const pixels = ctx.getImageData(0, 0, 48, 48).data
      const buckets = new Map()
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] < 128) continue
        const rgb = [pixels[i], pixels[i + 1], pixels[i + 2]]
        if (Math.max(...rgb) < 30 || Math.min(...rgb) > 225) continue
        const bucket = rgb.map(value => Math.floor(value / 48)).join(',')
        const entry = buckets.get(bucket) || { rgb, count: 0 }
        entry.count += 1
        buckets.set(bucket, entry)
      }
      const colors = [...buckets.values()].sort((a, b) => b.count - a.count).slice(0, 12)
      if (!colors.length) return
      // Случайные оттенки выбираются только из палитры текущей обложки.
      for (let i = colors.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[colors[i], colors[j]] = [colors[j], colors[i]]
      }
      const selected = colors.slice(0, 3)
      const palette = {}
      for (let i = 0; i < 3; i += 1) {
        const rgb = selected[i % selected.length].rgb
        const average = rgb.reduce((sum, value) => sum + value, 0) / 3
        palette[`--hero-color-${i + 1}`] = `rgb(${rgb.map(value => Math.round(Math.max(0, Math.min(255, average + (value - average) * 1.8)))).join(' ')})`
      }
      setHeroPalette(palette)
    } catch {
      // Для обложки без доступа к пикселям остаётся размытое изображение.
    }
  }

  const [steps, setSteps] = useState(0)
  const [capo, setCapo] = useState(0)
  const [notation, setNotation] = useState('sharp')
  const [fontSize, setFontSize] = useState(18)
  const [showText, setShowText] = useState(true)
  const [showChords, setShowChords] = useState(true)
  const reduceMotion = useReducedMotion()
  const lyricFade = {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: reduceMotion ? 0 : 0.18 },
  }
  const [shareStatus, setShareStatus] = useState('')
  const [reading, setReading] = useState(false)
  const [singleColumn, setSingleColumn] = useState(false)
  const [showStructure, setShowStructure] = useState(false)
  const [selectedTab, setContentTab] = useState('lyrics')
  const allowed = canUseMultitracks(session, authLoading)
  const tabs = allowed ? CONTENT_TABS.toSpliced(2, 0, {
    id: 'multitracks', label: 'Мультитреки', Icon: SlidersVertical,
  }) : CONTENT_TABS
  const [params] = useSearchParams()
  const creating = allowed && params.get('multitrack') === 'new'
  const contentTab = creating ? 'multitracks' : !allowed && selectedTab === 'multitracks' ? 'lyrics' : selectedTab
  if (selectedTab !== contentTab) setContentTab(contentTab)
  const [instrument, setInstrument] = useState('Гитара')
  const activeTrack = playback.track
  const showAudio = Boolean(audioTrack && activeTrack && activeTrack.id === songId && activeTrack.src === audioTrack.src)
  const audioPlaying = showAudio && playback.playing

  function selectContentTab(tab) {
    setContentTab(tab)
    if (tab !== 'media') setActiveVideo(null)
  }

  function navigateContentTabs(event, index) {
    const count = tabs.length
    const indices = { ArrowLeft: (index + count - 1) % count, ArrowRight: (index + 1) % count, Home: 0, End: count - 1 }
    if (!Object.hasOwn(indices, event.key)) return
    event.preventDefault()
    const { id } = tabs[indices[event.key]]
    selectContentTab(id)
    document.getElementById(`song-tab-${id}`)?.focus()
  }

  async function shareSong() {
    setShareStatus('')
    const url = new URL(window.location.href)
    if (publicId) url.pathname = `/song/${publicId}`
    url.hash = ''
    if (navigator.share) {
      try {
        await navigator.share({ title: song.title, url: url.href })
        return
      } catch (error) {
        if (error.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url.href)
    } catch {
      setShareStatus(`Ссылка на песню: ${url.href}`)
    }
  }

  function toggleAudio() {
    return playback.toggle(audioTrack, visitId)
  }

  const chordSteps = steps - capo
  const chords = songDocument ? [...new Set(songDocument.sections.flatMap((section) => section.lines.flatMap((line) => line.chords.map((chord) => transposeChord(chord.symbol, chordSteps, notation)))))] : []

  if (!song) return <main className="page-container legal-page"><ApiState state={state} /><Link href="/musics">Вернуться в каталог</Link></main>

  const views = song.statistics?.viewCount?.toLocaleString('ru-RU')
  const overviewFacts = [
    ['Тональность', song.musicalKey?.trim() ? transposeChord(song.musicalKey, steps, notation) : null],
    ['Темп', song.bpm == null ? null : `${song.bpm} BPM`],
    ['Размер', song.timeSignature?.trim()],
    ['Длительность', song.audioDurationSeconds == null ? null : formatDuration(song.audioDurationSeconds)],
    ['Просмотры', song.coverUrl ? null : views],
  ].filter(([, value]) => value != null && value !== '')

  const readingSizeOffset = reading ? 4 : 0
  const effectiveSize = fontSize + readingSizeOffset

  const musicServiceLinks = getMusicServiceLinks(song)
  const playbackButton = song.audioUrl && (
    <Button variant="bordered" radius="full" isIconOnly type="button" className="song-overview-action" aria-label={audioPlaying ? 'Приостановить аудио' : 'Воспроизвести аудио'} aria-expanded={showAudio} aria-controls="song-audio-player" onClick={toggleAudio}>
      {audioPlaying ? <Pause size={28} /> : <Play size={28} fill="currentColor" />}
    </Button>
  )

  return (
    <main className="song-page">
      <SongFeedback key={song.id} song={song} session={session} loading={authLoading} />
      <div className="song-hero" style={{ ...heroLayout, ...heroPalette }}>
        {song.coverUrl && <img className="song-overview-backdrop" crossOrigin="anonymous" onLoad={extractCoverColors} src={song.coverUrl} alt="" aria-hidden="true" />}
        <SongHeroShader key={id} colors={coverColors} />
        <div className="page-container song-hero-inner">
          <div className="song-hero-layout">
          <section className={`song-overview${song.coverUrl ? ' has-cover' : ''}`}>
            {song.coverUrl && (
              <div className="song-cover-player">
                <SongCover key={song.coverUrl} src={song.coverUrl} title={song.title} views={views} playbackButton={playbackButton} />
              </div>
            )}
            <div className="song-overview-text">
              <h1>{song.title}</h1>
              {(song.isCover || song.isTranslation) && <p>{[song.isCover && 'Кавер', song.isTranslation && 'Перевод'].filter(Boolean).join(' · ')}</p>}
              {song.artistId ? (
                <Link className="song-artist" href={`/artist/${song.artistId}`}>
                  <ArtistPhoto src={artistState.data?.mainPhotoUrls?.[0]} className="song-artist-avatar" />
                  <span>{song.artistName ?? 'Исполнитель'}</span>
                </Link>
              ) : <span className="song-artist">{song.artistName ?? 'Исполнитель не указан'}</span>}
              <div className="song-overview-actions" role="group" aria-label="Действия с песней">
                {!song.coverUrl && playbackButton}
                <SongReaction songId={songId} reaction="like" label="Поставить лайк" activeTitle="Убрать лайк" Icon={ThumbsUp} />
                <FavoriteButton key={session?.profileId ?? 'guest'} songId={songId} publicId={publicId} session={session} authLoading={authLoading} />
                {musicServiceLinks.length > 0 && (
                  <Dropdown placement="bottom-start">
                    <DropdownTrigger>
                      <Button variant="bordered" radius="full" isIconOnly className="song-overview-action" aria-label="Слушать на музыкальных сервисах">
                        <MoreHorizontal size={22} aria-hidden="true" />
                      </Button>
                    </DropdownTrigger>
                    <DropdownMenu aria-label="Музыкальные сервисы">
                      {musicServiceLinks.map(({ key, url }) => (
                        <DropdownItem key={key} href={url} target="_blank" rel="noopener noreferrer">
                          {LISTEN_LABELS[key]}
                        </DropdownItem>
                      ))}
                    </DropdownMenu>
                  </Dropdown>
                )}
              </div>
              {overviewFacts.length > 0 && (
                <dl className="song-overview-facts">
                  {overviewFacts.map(([label, value]) => (
                    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                  ))}
                </dl>
              )}
              {song.audioUrl && (
                <div id="song-audio-player" className={`song-audio-panel${showAudio ? ' is-open' : ''}`} aria-hidden={!showAudio} inert={!showAudio}>
                  <div className="song-audio-clip">
                  <div className="song-audio-controls" role="group" aria-label="Аудиоплеер">
                    <AudioScrubber key={song.audioUrl} src={song.audioUrl}
                      currentTime={showAudio ? playback.currentTime : 0}
                      duration={showAudio ? playback.duration : 0} onSeek={playback.seek} />
                    {showAudio && <VolumeSlider value={playback.volume} onChange={playback.setVolume} />}
                    <span>{formatDuration(showAudio ? playback.currentTime : 0)} / {formatDuration(showAudio ? playback.duration : 0)}</span>
                  </div>
                  {showAudio && playback.error && <p role="alert">Не удалось воспроизвести аудиозапись.</p>}
                  </div>
                </div>
              )}

            </div>
          </section>
          </div>
        </div>
      </div>

      <div className="page-container song-content">
        <div className="song-content-tabs" role="tablist" aria-label="Содержание песни">
          {tabs.map((tab, index) => (
            <SongContentTab key={tab.id} tab={tab} selected={contentTab === tab.id}
              onSelect={selectContentTab} onKeyDown={event => navigateContentTabs(event, index)} />
          ))}
        </div>
        <div role="tabpanel" id="song-panel-lyrics" aria-labelledby="song-tab-lyrics" hidden={contentTab !== 'lyrics'}>
        <div className="music-toolbar" aria-label="Настройки отображения песни">
          <div className="toolbar-key-field">
            <div className="toolbar-key-group">
              <Select
                aria-label="Тональность"
                className="toolbar-select toolbar-key-select"
                size="sm"
                radius="sm"
                classNames={{
                  selectorIcon: 'toolbar-key-chevron',
                  value: 'toolbar-key-value',
                  trigger: 'toolbar-key-trigger',
                  popoverContent: 'toolbar-key-popover',
                }}
                selectorIcon={<ChevronDown size={14} aria-hidden="true" />}
                listboxProps={{ hideSelectedIcon: true, classNames: { list: 'toolbar-key-options' } }}
                isDisabled={!song.musicalKey}
                placeholder="—"
                selectedKeys={song.musicalKey ? [String((steps + 12) % 12)] : []}
                onChange={(event) => {
                  const value = event.target.value
                  if (value !== '') setSteps(current => nearestKeyShift(current, Number(value)))
                }}
              >
                {SHARP_ROOTS.map((_, offset) => (
                  <SelectItem key={String(offset)}>{transposeChord(song.musicalKey ?? '', offset, notation)}</SelectItem>
                ))}
              </Select>
              <div className="toolbar-key-shift" role="group" aria-label="Транспонирование">
                <Button isIconOnly size="sm" radius="sm" variant="light" aria-label="На полтона ниже"
                  isDisabled={steps <= -12} onPress={() => setSteps(value => Math.max(-12, value - 1))}>−</Button>
                <output aria-label="Сдвиг в полутонах">{steps > 0 ? '+' : ''}{steps}</output>
                <Button isIconOnly size="sm" radius="sm" variant="light" aria-label="На полтона выше"
                  isDisabled={steps >= 12} onPress={() => setSteps(value => Math.min(12, value + 1))}>+</Button>
              </div>
              <Button isIconOnly size="sm" radius="sm" variant="light" aria-label="Вернуть исходную тональность"
                isDisabled={steps === 0} onPress={() => setSteps(0)}>
                <RotateCcw size={16} aria-hidden="true" />
              </Button>
            </div>
          </div>

          <Popover placement="bottom">
            <PopoverTrigger>
              <Button variant="light" size="sm" radius="sm" className="toolbar-size-trigger" endContent={<ChevronDown size={14} aria-hidden="true" />} aria-label={`Размер текста: ${effectiveSize}`}>
                {effectiveSize}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="toolbar-size-popover">
              <Slider
                label="Размер текста"
                size="sm"
                minValue={12 + readingSizeOffset}
                maxValue={28 + readingSizeOffset}
                step={1}
                value={effectiveSize}
                onChange={(size) => setFontSize(size - readingSizeOffset)}
              />
            </PopoverContent>
          </Popover>

          <Select
            aria-label={capo ? `Каподастр, лад ${capo}` : 'Каподастр выключен'}
            className="toolbar-capo-select"
            size="sm"
            radius="sm"
            classNames={{ popoverContent: 'toolbar-capo-popover' }}
            listboxProps={{ hideSelectedIcon: true }}
            selectedKeys={[String(capo)]}
            renderValue={() => capo ? `Capo ${capo}` : 'Capo'}
            onChange={event => {
              if (event.target.value !== '') setCapo(Number(event.target.value))
            }}
          >
            {Array.from({ length: 12 }, (_, fret) => (
              <SelectItem key={String(fret)} startContent={<Check className="toolbar-capo-check" size={16} aria-hidden="true" />}>
                {fret ? `+${fret}` : 'No Capo'}
              </SelectItem>
            ))}
          </Select>

          <Tooltip content="♭ / ♯">
            <Button type="button" variant="flat" radius="full" size="sm" isIconOnly className="toolbar-notation"
              aria-label="Показывать бемоли" aria-pressed={notation === 'flat'}
              onPress={() => setNotation(value => value === 'sharp' ? 'flat' : 'sharp')}>
              <span aria-hidden="true">{notation === 'flat' ? '♭' : '♯'}</span>
            </Button>
          </Tooltip>

          <span className="toolbar-divider" />

          <Button variant={showText ? 'flat' : 'light'} size="sm" radius="sm" aria-pressed={showText} onClick={() => setShowText(!showText)}>
            Текст
          </Button>
          <Button variant={showChords ? 'flat' : 'light'} size="sm" radius="sm" aria-pressed={showChords} onClick={() => setShowChords(!showChords)}>
            Аккорды
          </Button>
          <Button variant={reading ? 'flat' : 'light'} size="sm" radius="sm" aria-label="Чтение" aria-pressed={reading} onClick={() => setReading(!reading)}>
            <BookOpen size={14} />
            <span className="reading-label">Чтение</span>
          </Button>
          <Button variant={showStructure ? 'flat' : 'light'} size="sm" radius="sm" type="button" aria-expanded={showStructure} aria-controls="song-structure-panel" onClick={() => setShowStructure(value => !value)}>
            Структура
          </Button>
          <section className="song-toolbar-actions" aria-label="Инструменты песни">
            <div className="action-buttons">
              <Button variant={singleColumn ? 'flat' : 'light'} size="sm" radius="sm" isIconOnly className="song-columns-action"
                aria-label="Один столбец" title={singleColumn ? 'Показать в двух столбцах' : 'Показать в одном столбце'}
                aria-pressed={singleColumn} aria-controls="song-lyrics-columns" type="button"
                onPress={() => setSingleColumn(value => !value)}>
                <Columns2 size={16} aria-hidden="true" />
              </Button>
              <Button variant="light" size="sm" radius="sm" isIconOnly className="song-share-action"
                aria-label="Поделиться" title="Поделиться" type="button" onPress={shareSong}>
                <Share2 size={16} aria-hidden="true" />
              </Button>
              <Button variant="light" size="sm" radius="sm" isIconOnly aria-label="Печать" type="button" onClick={() => window.print()}>
                <Printer size={16} aria-hidden="true" />
              </Button>
              <Button variant="light" size="sm" radius="sm" isIconOnly aria-label="Копировать"
                type="button"
                onClick={() =>
                  navigator.clipboard?.writeText(
                    sections
                      .map(
                        (section) =>
                          `[${section.label}${section.repeatCount > 1 ? ` x${section.repeatCount}` : ''}]\n` +
                          section.lines.map((line) => `${line.chords.map((chord) => transposeChord(chord.symbol, chordSteps, notation)).join(' ')}\n${line.text}`).join('\n'),
                      )
                      .join('\n\n'),
                  )
                }
                isDisabled={!songDocument}
              >
                <Copy size={16} aria-hidden="true" />
              </Button>
              {session?.canPrepare && (
                <Link className="song-edit-action" aria-label="Редактировать песню" href={`/editor?songId=${song.id}${source.requiresSource && originalId ? `&sourceId=${encodeURIComponent(originalId)}` : ''}`}>
                  <Pencil size={16} aria-hidden="true" />
                </Link>
              )}
            </div>

          </section>
        </div>
        <div role="status" className={shareStatus ? 'song-share-status' : 'sr-only'}>{shareStatus}</div>



        <div id="song-structure-panel" className={`song-structure-panel${showStructure ? ' is-open' : ''}`} aria-hidden={!showStructure} inert={!showStructure}>
          <div className="song-structure-clip">
        <div className="song-structure">
          <span>СТРУКТУРА</span>
          {sections.map((section, index) => (
            <Link key={section.appearanceId} href={`#section-${index}`}>
              {section.label}{section.repeatCount > 1 && ` x${section.repeatCount}`}
            </Link>
          ))}
          {structureText?.trim() && (
            <p style={{ width: '100%', margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{structureText}</p>
          )}
        </div>
          </div>
        </div>

            {source.requiresSource && <ApiState state={{ ...coverLinks, retry: () => setRelationRevision(value => value + 1) }} />}
            {source.missingTypes.map(type => <p role="status" key={type}>{type === 'cover' ? 'Оригинал кавера недоступен.' : 'Оригинал перевода недоступен.'} Опубликованный источник не найден; сохранённая копия документа не отображается.</p>)}
            {originals.length > 0 && <div>
              {originals.length > 1 && <label>Оригинал для отображения <Select aria-label="Оригинал для отображения" selectedKeys={[`${source.selected.type}:${originalId}`]} onChange={event => setChosenOriginal(event.target.value)}>{originals.map(item => <SelectItem key={`${item.type}:${item.songId}`}>{item.type === 'cover' ? 'Кавер' : 'Перевод'} — {item.title}{item.artistName ? ` — ${item.artistName}` : ''}</SelectItem>)}</Select></label>}
              {originalState.error?.status === 404 ? <p role="status">Выбранный оригинал недоступен. <Button data-ui-plain type="button" onClick={originalState.retry}>Повторить</Button></p> : <ApiState state={originalState} />}
            </div>}
        <div className={`lyrics-layout${reading ? ' lyrics-layout-reading' : ''}`}>
          <div id="song-lyrics-columns" className={`lyrics-column${singleColumn ? ' lyrics-column-single' : ''}`} style={{ fontSize: `${effectiveSize}px` }}>
            {songDocument && !sections.length && <p>Текст песни пока не добавлен.</p>}
            {sections.map((section, index) => (
              <section id={`section-${index}`} key={section.appearanceId} className={`lyric-section${section.lines.some(line => line.chords.length) ? '' : ' lyric-section-text-only'}`}>
                <span className="section-label">{section.label}{section.repeatCount > 1 && ` x${section.repeatCount}`}</span>
                {section.lines.map((line, lineNumber) => {
                  const hasLyrics = Boolean(line.text.trim())
                  const lineChords = showChords ? line.chords : []

                  return (
                    <div className="lyric-line" key={lineNumber}>
                      <AnimatePresence initial={false}>
                        {lineChords.length > 0 && (
                          <motion.span key="chords" {...lyricFade} className="chord-line">
                            {lineChords.map(({ symbol }, index) => (
                              <Fragment key={index}>
                                {index > 0 && '  '}
                                <ChordPopover symbol={transposeChord(symbol, chordSteps, notation)} notation={notation} />
                              </Fragment>
                            ))}
                          </motion.span>
                        )}
                        {showText && (hasLyrics || !line.chords.length) && (
                          <motion.span key="text" {...lyricFade} className="lyric-text">{line.text}</motion.span>
                        )}
                      </AnimatePresence>
                    </div>
                  )
                })}
              </section>
            ))}
          </div>

        </div>
        </div>
        <div role="tabpanel" id="song-panel-translations" aria-labelledby="song-tab-translations" hidden={contentTab !== 'translations'}>
          <SongRelations song={song} eventContext={{ visitId, reportEvent }} artistPhotoUrl={artistState.data?.mainPhotoUrls?.[0]} session={session} onChange={() => { setCoverLinks({ data: null, error: null, loading: true }); setRelationRevision(value => value + 1); state.retry(); originalState.retry() }} />
        </div>
        {allowed && <div role="tabpanel" id="song-panel-multitracks" aria-labelledby="song-tab-multitracks" hidden={contentTab !== 'multitracks'}>
          {contentTab === 'multitracks' && <Multitracks key={JSON.stringify([session.profileId, songId])} song={song} session={session} />}
        </div>}
        <div role="tabpanel" id="song-panel-media" aria-labelledby="song-tab-media" hidden={contentTab !== 'media'}>
          {contentTab === 'media' && <div className="song-info-layout">
          <section className="song-info-videos" aria-labelledby="song-videos-title">
          <h2 id="song-videos-title">Видео</h2>
          {videoUrls.length > 0 && (
            <div className="song-media-video" role="region" aria-roledescription="карусель" aria-label="Видео песни">
              {videoUrls.slice(currentVideoIndex, currentVideoIndex + 1).map((url) => {
                const index = currentVideoIndex
                const youtubeId = getYoutubeId(url)
                const title = `Видео к песне «${song.title}» — ${index + 1}`
                if (youtubeId) return (
                  <Fragment key={url}>
                    <div className="song-video-preview">
                      {activeVideo === url ? (
                        <iframe src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&playsinline=1&rel=0`} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
                      ) : (
                        <Button data-ui-plain type="button" className="song-video-launch" aria-label={`Воспроизвести: ${title}`} onClick={event => { pauseOtherAudio(event.currentTarget); setActiveVideo(url) }}>
                          <img src={`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`} alt="" loading="lazy" />
                          <span className="song-video-play"><Play size={26} fill="currentColor" /></span>
                        </Button>
                      )}
                    </div>
                    {activeVideo === url && (
                      <Link className="self-start" href={`https://www.youtube.com/watch?v=${youtubeId}`} target="_blank" rel="noopener noreferrer">
                        Открыть на YouTube
                      </Link>
                    )}
                  </Fragment>
                )
                if (/\.(mp4|webm|ogg)$/i.test(new URL(url).pathname)) return <video key={url} className="song-video-preview" src={url} controls preload="metadata" aria-label={title} onPlay={event => pauseOtherAudio(event.currentTarget)} />
                return <Link className="song-video-preview song-video-external" key={url} href={url} target="_blank" rel="noopener noreferrer" aria-label={`Открыть видео ${index + 1} в новой вкладке`}><Video size={36} aria-hidden="true" /></Link>
              })}
              {videoUrls.length > 1 && <div className="song-video-controls">
                <Button data-ui-plain type="button" aria-label="Предыдущее видео" onClick={() => changeVideo(-1)}><ChevronLeft size={18} aria-hidden="true" /></Button>
                <div className="song-video-dots" role="group" aria-label="Выбрать видео">
                  {videoUrls.map((url, index) => <Button data-ui-plain key={url} type="button" aria-label={`Видео ${index + 1}`} aria-pressed={index === currentVideoIndex} onClick={() => { setActiveVideo(null); setVideoIndex(index) }} />)}
                </div>
                <Button data-ui-plain type="button" aria-label="Следующее видео" onClick={() => changeVideo(1)}><ChevronRight size={18} aria-hidden="true" /></Button>
              </div>}
            </div>
          )}
          {!videoUrls.length && <p className="song-translations-empty">Видео пока не добавлены.</p>}
          </section>
          <section className="song-info-details" aria-labelledby="song-info-title">
            <h2 id="song-info-title">Сведения о песне</h2>
            <dl className="song-info-list">
              {informationRows(song).slice(0, 7).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
            <dl className="song-info-list song-info-activity">
              {informationRows(song).slice(7).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
            {song.albums?.length > 0 && <section aria-label="Альбомы песни">
              <h3>Альбомы</h3>
              <div className="song-album-cards">
                {song.albums.map(album => (
                  <Link className="album-card" key={album.id} href={`/album/${album.id}`}>
                    {album.coverUrl && <Image removeWrapper className="album-card-cover" src={album.coverUrl} alt="" loading="lazy" />}
                    <span>{album.title}</span>
                  </Link>
                ))}
              </div>
            </section>}
          </section>
          </div>}
        </div>
        <div role="tabpanel" id="song-panel-guides" aria-labelledby="song-tab-guides" hidden={contentTab !== 'guides'}>
            <div className="chord-diagrams">
              <h3>Аппликатуры</h3>
              <div className="instrument-tabs" role="group" aria-label="Инструмент">
                {['Гитара', 'Фортепиано'].map((tab) => (
                  <Button
                    key={tab}
                    variant={instrument === tab ? 'flat' : 'light'}
                    size="sm"
                    radius="sm"
                    aria-pressed={instrument === tab}
                    onClick={() => setInstrument(tab)}
                  >
                    {tab}
                  </Button>
                ))}
              </div>
              <div key={instrument} className={`instrument-content ${instrument === 'Гитара' ? 'guitar-chords' : 'piano-chords'}`}>
                {contentTab === 'guides' && chords.map((chord) => instrument === 'Гитара'
                  ? <GuitarChordDiagram key={chord} chord={chord} />
                  : <PianoChordDiagram key={chord} chord={chord} notation={notation} />)}
              </div>
            </div>
        </div>



      </div>
    </main>
  )
}

function formatDuration(seconds) {
  const total = Math.floor(seconds)
  const s = total % 60
  const m = Math.floor(total / 60) % 60
  const h = Math.floor(total / 3600)
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}

function getYoutubeId(value) {
  try {
    const url = new URL(value)
    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    let id
    if (host === 'youtu.be') id = url.pathname.split('/')[1]
    else if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) {
      id = url.pathname === '/watch' ? url.searchParams.get('v') : /^\/(embed|shorts|live)\//.test(url.pathname) ? url.pathname.split('/')[2] : null
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id || '') ? id : null
  } catch { return null }
}
