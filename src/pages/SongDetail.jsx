import { Select, SelectItem, Button, Link } from '@heroui/react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  ArrowDown,
  ArrowUp,
  Minus,
  Plus,
  BookOpen,
  Printer,
  Download,
  Copy,
  Pencil,
  Video,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
} from 'lucide-react'
import usePublic from '../api/usePublic.js'
import { getVersionOriginals, getDocumentSource, displaySongDocument } from '../api/songCovers.js'
import ApiState from '../components/ApiState.jsx'
import SongRelations from '../components/SongRelations.jsx'
import AudioScrubber from '../components/AudioScrubber.jsx'
import { pauseOtherAudio } from '../components/audioPlayback.js'
import ArtistPhoto from '../components/ArtistPhoto.jsx'
import FittedLyricSection from '../components/FittedLyricSection.jsx'
import useAuth from '../api/useAuth.js'
import Velaris from '../components/ui/velaris.tsx'
import { GrainGradient } from '@paper-design/shaders-react'
import { isHttpVideoUrl, normalizeVideoUrls } from '../api/drafts.js'

const ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

function chordPrefix(text, position) {
  return Array.from(segmenter.segment(text), ({ segment }) => segment).slice(0, position).join('')
}

function transposeChord(chord, steps) {
  if (steps % 12 === 0) return chord
  return chord.split('/').map((part) => transposeNote(part, steps)).join('/')
}

function transposeNote(chord, steps) {
  const match = chord.match(/^([A-G])(#|b)?(.*)$/)
  if (!match) return chord
  const [, letter, accidental, suffix] = match
  const base = ROOTS.indexOf(letter + (accidental === '#' ? '#' : ''))
  const flat = accidental === 'b' ? (ROOTS.indexOf(letter) + 11) % 12 : base
  const index = (((accidental === 'b' ? flat : base) + steps) % 12 + 12) % 12
  return ROOTS[index] + suffix
}

export default function SongDetail() {
  const { id } = useParams()
  return <Song key={id} id={id} />
}

function Song({ id }) {
  const { session } = useAuth()
  const state = usePublic(`/api/songs/${encodeURIComponent(id)}`)
  const song = state.data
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
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(preference.matches)
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [])
  const velarisColors = useMemo(() => {
    const colors = Object.values(heroPalette).map(value => {
      const channels = value.match(/\d+/g)
      return channels ? `#${channels.map(channel => Number(channel).toString(16).padStart(2, '0')).join('')}` : '#1a2420'
    })
    return colors.length ? [...colors, colors[0]] : ['#324c70', '#246b75', '#33644f', '#172838']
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
  const [fontSize, setFontSize] = useState(18)
  const [showText, setShowText] = useState(true)
  const [showChords, setShowChords] = useState(true)
  const [reading, setReading] = useState(false)
  const [showStructure, setShowStructure] = useState(false)
  const [contentTab, setContentTab] = useState('lyrics')
  const contentTabsRef = useRef(null)
  useLayoutEffect(() => {
    const tabs = contentTabsRef.current
    if (!tabs) return
    const updateIndicator = () => {
      const selected = tabs.querySelector('[aria-selected="true"]')
      if (!selected) return
      tabs.style.setProperty('--tab-left', `${selected.offsetLeft}px`)
      tabs.style.setProperty('--tab-width', selected.offsetWidth)
    }
    updateIndicator()
    const observer = new ResizeObserver(updateIndicator)
    observer.observe(tabs)
    tabs.querySelectorAll('button').forEach(button => observer.observe(button))
    return () => observer.disconnect()
  }, [contentTab, song?.id])
  const [instrument, setInstrument] = useState('Гитара')
  const [audioError, setAudioError] = useState(false)
  const [showAudio, setShowAudio] = useState(false)
  const [audioPlaying, setAudioPlaying] = useState(false)
  const audioRef = useRef(null)
  const [audioTime, setAudioTime] = useState(0)
  const [audioDuration, setAudioDuration] = useState(0)

  async function toggleAudio() {
    setShowAudio(true)
    const audio = audioRef.current
    if (!audio) return
    if (!audio.paused) {
      audio.pause()
      return
    }
    setAudioError(false)
    try {
      await audio.play()
    } catch {
      setAudioError(true)
    }
  }

  const key = useMemo(() => (song ? song.musicalKey ? transposeChord(song.musicalKey, steps) : 'Не указана' : ''), [song, steps])
  const chords = songDocument ? [...new Set(songDocument.sections.flatMap((section) => section.lines.flatMap((line) => line.chords.map((chord) => transposeChord(chord.symbol, steps)))))] : []

  if (!song) return <main className="page-container legal-page"><ApiState state={state} /><Link href="/musics">Вернуться в каталог</Link></main>

  const effectiveSize = reading ? fontSize + 4 : fontSize

  return (
    <main className="song-page">
      <div className="song-page-shader" aria-hidden="true">
        <GrainGradient width="100%" height="100%" colors={velarisColors} colorBack="#ffffff" shape="ripple" softness={0.75} intensity={0.35} noise={0.18} speed={reducedMotion ? 0 : 0.2} maxPixelCount={1000000} />
      </div>
      <div className="song-hero" style={{ ...heroLayout, ...heroPalette }}>
        {song.coverUrl && <img className="song-overview-backdrop" crossOrigin="anonymous" onLoad={extractCoverColors} src={song.coverUrl} alt="" aria-hidden="true" />}
        <Velaris className="song-hero-velaris" height="100%" colors={velarisColors} bg="#101b26" speed={2} grain={0.15} />
        <div className="page-container song-hero-inner">
          <div className={`song-hero-layout${videoUrls.length ? ' has-video' : ''}`}>
          <section className={`song-overview${song.coverUrl ? ' has-cover' : ''}`}>
            {(song.coverUrl || song.audioUrl) && (
              <div className="song-cover-player">
                {song.coverUrl && <img className="song-cover-image" src={song.coverUrl} alt={`Обложка песни «${song.title}»`} />}
                {song.audioUrl && (
                  <Button data-ui-plain type="button" className="song-cover-play" aria-label={audioPlaying ? 'Приостановить аудио' : 'Воспроизвести аудио'} aria-expanded={showAudio} aria-controls="song-audio-player" onClick={toggleAudio}>
                    {audioPlaying ? <Pause size={22} /> : <Play size={22} />}
                  </Button>
                )}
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
              ) : <span>{song.artistName ?? 'Исполнитель не указан'}</span>}
              {song.audioUrl && <Button data-ui-plain type="button" className="song-mobile-play" aria-label={audioPlaying ? 'Приостановить аудио' : 'Воспроизвести аудио'} aria-expanded={showAudio} aria-controls="song-audio-player" onClick={toggleAudio}>
                {audioPlaying ? <Pause size={28} /> : <Play size={28} fill="currentColor" />}
              </Button>}
              <dl className="song-overview-facts">
                <div><dt>Тональность</dt><dd>{key}</dd></div>
                <div><dt>Темп</dt><dd>{song.bpm == null ? 'Не указан' : `${song.bpm} BPM`}</dd></div>
                <div><dt>Длительность</dt><dd>{song.audioDurationSeconds == null ? 'Не указана' : formatDuration(song.audioDurationSeconds)}</dd></div>
                <div><dt>Размер</dt><dd>{song.timeSignature ?? 'Не указан'}</dd></div>
              </dl>
              {song.audioUrl && (
                <div id="song-audio-player" className={`song-audio-panel${showAudio ? ' is-open' : ''}`} aria-hidden={!showAudio} inert={!showAudio}>
                  <div className="song-audio-clip">
                  <audio ref={audioRef} className="song-audio" hidden preload="none" onTimeUpdate={(event) => setAudioTime(event.currentTarget.currentTime)} onDurationChange={(event) => setAudioDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)} src={song.audioUrl} onPlay={event => { pauseOtherAudio(event.currentTarget); setAudioPlaying(true) }} onPause={() => setAudioPlaying(false)} onEnded={() => setAudioPlaying(false)} onError={() => setAudioError(true)} onCanPlay={() => setAudioError(false)} />
                  <div className="song-audio-controls" role="group" aria-label="Аудиоплеер">
                    <Button data-ui-plain type="button" onClick={toggleAudio} aria-label={audioPlaying ? 'Приостановить аудио' : 'Воспроизвести аудио'}>
                      {audioPlaying ? <Pause size={16} /> : <Play size={16} />}
                    </Button>
                    {showAudio && <AudioScrubber src={song.audioUrl} currentTime={audioTime} duration={audioDuration} onSeek={(time) => {
                      if (audioRef.current) audioRef.current.currentTime = time
                      setAudioTime(time)
                    }} />}
                    <span>{formatDuration(audioTime)} / {formatDuration(audioDuration)}</span>
                  </div>
                  {audioError && <p role="alert">Не удалось воспроизвести аудиозапись.</p>}
                  </div>
                </div>
              )}

            </div>
          </section>
          {videoUrls.length > 0 && (
            <div className="song-hero-video" role="region" aria-roledescription="карусель" aria-label="Видео песни">
              {videoUrls.slice(currentVideoIndex, currentVideoIndex + 1).map((url) => {
                const index = currentVideoIndex
                const youtubeId = getYoutubeId(url)
                const title = `Видео к песне «${song.title}» — ${index + 1}`
                if (youtubeId) return (
                  <div className="song-video-preview" key={url}>
                    {activeVideo === url ? (
                      <iframe src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0`} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
                    ) : (
                      <Button data-ui-plain type="button" className="song-video-launch" aria-label={`Воспроизвести: ${title}`} onClick={() => { audioRef.current?.pause(); setActiveVideo(url) }}>
                        <img src={`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`} alt="" loading="lazy" />
                        <span className="song-video-play"><Play size={26} fill="currentColor" /></span>
                      </Button>
                    )}
                  </div>
                )
                if (/\.(mp4|webm|ogg)$/i.test(new URL(url).pathname)) return <video key={url} className="song-video-preview" src={url} controls preload="metadata" aria-label={title} onPlay={() => audioRef.current?.pause()} />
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
          </div>
        </div>
      </div>

      <div className="page-container song-content">
        <div ref={contentTabsRef} className="song-content-tabs" role="tablist" aria-label="Содержание песни">
          {[['lyrics', 'Слова'], ['translations', 'Переводы'], ['guides', 'Гайды']].map(([value, label]) => (
            <Button data-ui-plain key={value} type="button" role="tab" id={`song-tab-${value}`} aria-controls={`song-panel-${value}`} aria-selected={contentTab === value} tabIndex={contentTab === value ? 0 : -1} onClick={() => setContentTab(value)} onKeyDown={(event) => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
              event.preventDefault()
              const tabs = ['lyrics', 'translations', 'guides']
              const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs.at(-1) : tabs[(tabs.indexOf(value) + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length]
              setContentTab(next)
              document.getElementById(`song-tab-${next}`)?.focus()
            }}>{label}</Button>
          ))}
        </div>
        <div role="tabpanel" id="song-panel-lyrics" aria-labelledby="song-tab-lyrics" hidden={contentTab !== 'lyrics'}>
        <div className="music-toolbar" aria-label="Настройки отображения песни">
          <div className="transpose-control">
            <Button data-ui-plain aria-label="Транспонировать ниже" onClick={() => setSteps(steps - 1)}>
              <ArrowDown size={14} />
            </Button>
            <span>{key}</span>
            <Button data-ui-plain aria-label="Транспонировать выше" onClick={() => setSteps(steps + 1)}>
              <ArrowUp size={14} />
            </Button>
            <Button data-ui-plain className="toolbar-reset" onClick={() => setSteps(0)}>
              Сброс
            </Button>
          </div>

          <span className="toolbar-divider" />

          <Button data-ui-plain aria-label="Уменьшить текст" onClick={() => setFontSize(Math.max(12, fontSize - 1))}>
            <Minus size={14} />
          </Button>
          <span className="font-value">{effectiveSize}</span>
          <Button data-ui-plain aria-label="Увеличить текст" onClick={() => setFontSize(Math.min(28, fontSize + 1))}>
            <Plus size={14} />
          </Button>

          <span className="toolbar-divider" />

          <Button data-ui-plain className={showText ? 'toolbar-selected' : ''} onClick={() => setShowText(!showText)}>
            Текст
          </Button>
          <Button data-ui-plain className={showChords ? 'toolbar-selected' : ''} onClick={() => setShowChords(!showChords)}>
            Аккорды
          </Button>
          <Button data-ui-plain className={reading ? 'toolbar-selected' : ''} aria-pressed={reading} onClick={() => setReading(!reading)}>
            <BookOpen size={14} />
            <span className="reading-label">Чтение</span>
          </Button>
          <Button data-ui-plain type="button" className={showStructure ? 'toolbar-selected' : ''} aria-expanded={showStructure} aria-controls="song-structure-panel" onClick={() => setShowStructure(value => !value)}>
            Структура
          </Button>
          <section className="song-toolbar-actions" aria-label="Инструменты песни">
            <div className="action-buttons">
              <Button data-ui-plain type="button" onClick={() => window.print()}>
                <Printer size={16} />
                Печать
              </Button>
              <Button data-ui-plain type="button" onClick={() => window.print()}>
                <Download size={16} />
                Сохранить как PDF
              </Button>
              <Button data-ui-plain
                type="button"
                onClick={() =>
                  navigator.clipboard?.writeText(
                    sections
                      .map(
                        (section) =>
                          `[${section.label}${section.repeatCount > 1 ? ` x${section.repeatCount}` : ''}]\n` +
                          section.lines.map((line) => `${line.chords.map((chord) => transposeChord(chord.symbol, steps)).join(' ')}\n${line.text}`).join('\n'),
                      )
                      .join('\n\n'),
                  )
                }
                isDisabled={!songDocument}
              >
                <Copy size={16} />
                Копировать
              </Button>
              {session?.canPrepare && (
                <Link className="song-edit-action" href={`/editor?songId=${song.id}${source.requiresSource && originalId ? `&sourceId=${encodeURIComponent(originalId)}` : ''}`}>
                  <Pencil size={16} />
                  Редактировать песню
                </Link>
              )}
            </div>

          </section>
        </div>



        <div id="song-structure-panel" className={`song-structure-panel${showStructure ? ' is-open' : ''}`} aria-hidden={!showStructure} inert={!showStructure}>
          <div className="song-structure-clip">
        <div className="song-structure">
          <span>СТРУКТУРА</span>
          {sections.map((section, index) => (
            <Link key={section.appearanceId} href={`#section-${index}`}>
              {section.label}{section.repeatCount > 1 && ` x${section.repeatCount}`}
            </Link>
          ))}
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
          <div className="lyrics-column">
            {songDocument && !sections.length && <p>Текст песни пока не добавлен.</p>}
            {sections.map((section, index) => (
              <FittedLyricSection fontSize={effectiveSize} id={`section-${index}`} key={section.appearanceId} className={`lyric-section${section.lines.some(line => line.chords.length) ? '' : ' lyric-section-text-only'}`}>
                <span className="section-label">{section.label}{section.repeatCount > 1 && ` x${section.repeatCount}`}</span>
                {section.lines.map((line, lineNumber) => (
                  <div className="lyric-line" key={lineNumber} style={{ fontSize: `${effectiveSize}px`, width: 'max-content', minWidth: '100%' }}>
                    {showChords && section.lines.some(item => item.chords.length) && (
                      <span className="chord-line" style={{ position: 'relative', display: line.text.trim() ? 'block' : 'flex', gap: '0.67em', minHeight: '1.5em', fontFamily: 'var(--font-family)', fontSize: 'inherit' }}>
                        {line.chords.map((chord, chordIndex) => (
                          <span key={chordIndex} style={{ position: line.text.trim() ? 'absolute' : 'relative', left: 0, marginRight: 0, whiteSpace: 'pre' }}>
                            {line.text.trim() && <span aria-hidden="true" style={{ visibility: 'hidden', fontWeight: 400 }}>{chordPrefix(line.text, chord.position)}</span>}
                            {transposeChord(chord.symbol, steps)}
                          </span>
                        ))}
                      </span>
                    )}
                    {showText && (line.text.trim() || !line.chords.length) && <span style={{ whiteSpace: 'pre', fontFamily: 'var(--font-family)', fontSize: 'inherit' }}>{line.text}</span>}
                  </div>
                ))}
              </FittedLyricSection>
            ))}
          </div>

        </div>
        </div>
        <div role="tabpanel" id="song-panel-translations" aria-labelledby="song-tab-translations" hidden={contentTab !== 'translations'}>
          <SongRelations songId={song.id} session={session} onChange={() => { setCoverLinks({ data: null, error: null, loading: true }); setRelationRevision(value => value + 1); state.retry(); originalState.retry() }} />
        </div>
        <div role="tabpanel" id="song-panel-guides" aria-labelledby="song-tab-guides" hidden={contentTab !== 'guides'}>
            <div className="chord-diagrams">
              <h3>Аккорды</h3>
              <div className="instrument-tabs">
                {['Гитара', 'Укулеле', 'Фортепиано'].map((tab) => (
                  <Button data-ui-plain
                    key={tab}
                    className={instrument === tab ? 'active' : ''}
                    onClick={() => setInstrument(tab)}
                  >
                    {tab}
                  </Button>
                ))}
              </div>
              <div className="diagram-strip">
                {chords.map((chord) => (
                  <div className="chord-diagram" key={chord}>
                    <div className="diagram-lines">
                      <i />
                      <i />
                      <i />
                      <i />
                      <i />
                    </div>
                    <b>{chord}</b>
                  </div>
                ))}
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
