import { useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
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
  Play,
  Pause,
} from 'lucide-react'
import usePublic from '../api/usePublic.js'
import ApiState from '../components/ApiState.jsx'
import AudioScrubber from '../components/AudioScrubber.jsx'
import useAuth from '../api/useAuth.js'
import Velaris from '../components/ui/velaris.tsx'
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
  const videoUrls = [...new Set(normalizeVideoUrls([...(song?.videoUrls ?? []), song?.youtubeUrl]).filter(isHttpVideoUrl))]
  const [activeVideo, setActiveVideo] = useState(null)
  const artistState = usePublic(song?.artistId ? `/api/artists/${encodeURIComponent(song.artistId)}` : null)
  const [artistImageFailed, setArtistImageFailed] = useState(false)
  const sections = useMemo(
    () => song ? song.document.performanceOrder.reduce((groups, appearance) => {
      const previous = groups.at(-1)
      if (previous?.id === appearance.sectionId) {
        previous.repeatCount += 1
      } else {
        groups.push({
          ...song.document.sections.find((section) => section.id === appearance.sectionId),
          appearanceId: appearance.id,
          repeatCount: 1,
        })
      }
      return groups
    }, []) : [],
    [song],
  )

  const [heroPalette, setHeroPalette] = useState({})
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
  const chords = useMemo(
    () => (song ? [...new Set(song.document.sections.flatMap((section) => section.lines.flatMap((line) => line.chords.map((chord) => transposeChord(chord.symbol, steps)))))] : []),
    [song, steps],
  )

  if (!song) return <main className="page-container legal-page"><ApiState state={state} /><Link to="/musics">Вернуться в каталог</Link></main>

  const effectiveSize = reading ? fontSize + 4 : fontSize

  return (
    <main className="song-page">
      <div className="song-hero" style={{ ...heroLayout, ...heroPalette }}>
        {song.coverUrl && <img className="song-overview-backdrop" crossOrigin="anonymous" onLoad={extractCoverColors} src={song.coverUrl} alt="" aria-hidden="true" />}
        <Velaris className="song-hero-velaris" height="100%" colors={velarisColors} bg="#101b26" speed={2} grain={0.15} />
        <div className="page-container song-hero-inner">
          <div className="song-breadcrumb">
            <Link to="/musics">Песни</Link>
            <span>/</span>
            <span>{song.title}</span>
          </div>

          <div className={`song-hero-layout${videoUrls.length ? ' has-video' : ''}`}>
          <section className="song-overview">
            {(song.coverUrl || song.audioUrl) && (
              <div className="song-cover-player">
                {song.coverUrl && <img className="song-cover-image" src={song.coverUrl} alt={`Обложка песни «${song.title}»`} />}
                {song.audioUrl && (
                  <button type="button" className="song-cover-play" aria-label={audioPlaying ? 'Приостановить аудио' : 'Воспроизвести аудио'} aria-expanded={showAudio} aria-controls="song-audio-player" onClick={toggleAudio}>
                    {audioPlaying ? <Pause size={22} /> : <Play size={22} />}
                  </button>
                )}
              </div>
            )}
            <div className="song-overview-text">
              <h1>{song.title}</h1>
              {song.artistId ? (
                <Link className="song-artist" to={`/artist/${song.artistId}`}>
                  <span className="song-artist-avatar" aria-hidden="true">
                    {artistState.data?.imageUrl && !artistImageFailed ? (
                      <img src={artistState.data.imageUrl} alt="" onError={() => setArtistImageFailed(true)} />
                    ) : (song.artistName || 'Исполнитель').split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()}
                  </span>
                  <span>{song.artistName ?? 'Исполнитель'}</span>
                </Link>
              ) : <span>{song.artistName ?? 'Исполнитель не указан'}</span>}
              <dl className="song-overview-facts">
                <div><dt>Тональность</dt><dd>{key}</dd></div>
                <div><dt>Темп</dt><dd>{song.bpm == null ? 'Не указан' : `${song.bpm} BPM`}</dd></div>
                <div><dt>Длительность</dt><dd>{song.audioDurationSeconds == null ? 'Не указана' : formatDuration(song.audioDurationSeconds)}</dd></div>
                <div><dt>Размер</dt><dd>{song.timeSignature ?? 'Не указан'}</dd></div>
              </dl>
              {song.audioUrl && (
                <div id="song-audio-player" hidden={!showAudio}>
                  <audio ref={audioRef} className="song-audio" hidden preload="none" onTimeUpdate={(event) => setAudioTime(event.currentTarget.currentTime)} onDurationChange={(event) => setAudioDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)} src={song.audioUrl} onPlay={() => setAudioPlaying(true)} onPause={() => setAudioPlaying(false)} onEnded={() => setAudioPlaying(false)} onError={() => setAudioError(true)} onCanPlay={() => setAudioError(false)} />
                  <div className="song-audio-controls" role="group" aria-label="Аудиоплеер">
                    <button type="button" onClick={toggleAudio} aria-label={audioPlaying ? 'Приостановить аудио' : 'Воспроизвести аудио'}>
                      {audioPlaying ? <Pause size={16} /> : <Play size={16} />}
                    </button>
                    {showAudio && <AudioScrubber src={song.audioUrl} currentTime={audioTime} duration={audioDuration} onSeek={(time) => {
                      if (audioRef.current) audioRef.current.currentTime = time
                      setAudioTime(time)
                    }} />}
                    <span>{formatDuration(audioTime)} / {formatDuration(audioDuration)}</span>
                  </div>
                  {audioError && <p role="alert">Не удалось воспроизвести аудиозапись.</p>}
                </div>
              )}
            </div>
          </section>
          {videoUrls.length > 0 && (
            <div className="song-hero-video">
              {videoUrls.map((url, index) => {
                const youtubeId = getYoutubeId(url)
                const title = `Видео к песне «${song.title}» — ${index + 1}`
                if (youtubeId) return (
                  <div className="song-video-preview" key={url}>
                    {activeVideo === url ? (
                      <iframe src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0`} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
                    ) : (
                      <button type="button" className="song-video-launch" aria-label={`Воспроизвести: ${title}`} onClick={() => { audioRef.current?.pause(); setActiveVideo(url) }}>
                        <img src={`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`} alt="" loading="lazy" />
                        <span className="song-video-play"><Play size={26} fill="currentColor" /></span>
                      </button>
                    )}
                  </div>
                )
                if (/\.(mp4|webm|ogg)$/i.test(new URL(url).pathname)) return <video key={url} className="song-video-preview" src={url} controls preload="metadata" aria-label={title} onPlay={() => audioRef.current?.pause()} />
                return <a className="song-video-external" key={url} href={url} target="_blank" rel="noopener noreferrer"><Video size={20} /> Открыть видео {index + 1}</a>
              })}
            </div>
          )}
          </div>
        </div>
      </div>

      <div className="page-container song-content">
        <div className="song-content-tabs" role="tablist" aria-label="Содержание песни">
          {[['lyrics', 'Слова'], ['translations', 'Переводы']].map(([value, label]) => (
            <button key={value} type="button" role="tab" id={`song-tab-${value}`} aria-controls={`song-panel-${value}`} aria-selected={contentTab === value} tabIndex={contentTab === value ? 0 : -1} onClick={() => setContentTab(value)} onKeyDown={(event) => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
              event.preventDefault()
              const next = event.key === 'Home' ? 'lyrics' : event.key === 'End' ? 'translations' : value === 'lyrics' ? 'translations' : 'lyrics'
              setContentTab(next)
              document.getElementById(`song-tab-${next}`)?.focus()
            }}>{label}</button>
          ))}
        </div>
        <div role="tabpanel" id="song-panel-lyrics" aria-labelledby="song-tab-lyrics" hidden={contentTab !== 'lyrics'}>
        <div className="music-toolbar" aria-label="Настройки отображения песни">
          <div className="transpose-control">
            <button aria-label="Транспонировать ниже" onClick={() => setSteps(steps - 1)}>
              <ArrowDown size={14} />
            </button>
            <span>{key}</span>
            <button aria-label="Транспонировать выше" onClick={() => setSteps(steps + 1)}>
              <ArrowUp size={14} />
            </button>
            <button className="toolbar-reset" onClick={() => setSteps(0)}>
              Сброс
            </button>
          </div>

          <span className="toolbar-divider" />

          <button aria-label="Уменьшить текст" onClick={() => setFontSize(Math.max(12, fontSize - 1))}>
            <Minus size={14} />
          </button>
          <span className="font-value">{effectiveSize}</span>
          <button aria-label="Увеличить текст" onClick={() => setFontSize(Math.min(28, fontSize + 1))}>
            <Plus size={14} />
          </button>

          <span className="toolbar-divider" />

          <button className={showText ? 'toolbar-selected' : ''} onClick={() => setShowText(!showText)}>
            Текст
          </button>
          <button className={showChords ? 'toolbar-selected' : ''} onClick={() => setShowChords(!showChords)}>
            Аккорды
          </button>
          <button className={reading ? 'toolbar-selected' : ''} aria-pressed={reading} onClick={() => setReading(!reading)}>
            <BookOpen size={14} />
            <span className="reading-label">Чтение</span>
          </button>
          <button type="button" className={showStructure ? 'toolbar-selected' : ''} aria-expanded={showStructure} aria-controls="song-structure-panel" onClick={() => setShowStructure(value => !value)}>
            Структура
          </button>
        </div>



        <div id="song-structure-panel" className={`song-structure-panel${showStructure ? ' is-open' : ''}`} aria-hidden={!showStructure} inert={!showStructure}>
          <div className="song-structure-clip">
        <div className="song-structure">
          <span>СТРУКТУРА</span>
          {sections.map((section, index) => (
            <a key={section.appearanceId} href={`#section-${index}`}>
              {section.label}{section.repeatCount > 1 && ` x${section.repeatCount}`}
            </a>
          ))}
        </div>
          </div>
        </div>

        <div className={`lyrics-layout${reading ? ' lyrics-layout-reading' : ''}`}>
          <div className="lyrics-column" style={{ overflowX: 'auto' }}>
            {!sections.length && <p>Текст песни пока не добавлен.</p>}
            {sections.map((section, index) => (
              <section id={`section-${index}`} key={section.appearanceId} className="lyric-section">
                <span className="section-label">{section.label}{section.repeatCount > 1 && ` x${section.repeatCount}`}</span>
                {section.lines.map((line, lineNumber) => (
                  <div className="lyric-line" key={lineNumber} style={{ fontSize: `${effectiveSize}px`, width: 'max-content', minWidth: '100%' }}>
                    {showChords && (
                      <span className="chord-line" style={{ position: 'relative', display: 'block', minHeight: '1.5em', fontFamily: 'var(--font-family)', fontSize: 'inherit' }}>
                        {line.chords.map((chord, chordIndex) => (
                          <span key={chordIndex} style={{ position: 'absolute', left: 0, marginRight: 0, whiteSpace: 'pre' }}>
                            <span aria-hidden="true" style={{ visibility: 'hidden', fontWeight: 400 }}>{chordPrefix(line.text, chord.position)}</span>
                            {transposeChord(chord.symbol, steps)}
                          </span>
                        ))}
                      </span>
                    )}
                    {showText && <span style={{ whiteSpace: 'pre', fontFamily: 'var(--font-family)', fontSize: 'inherit' }}>{line.text}</span>}
                  </div>
                ))}
              </section>
            ))}
          </div>

          <aside className="song-actions">
            <h3>Инструменты</h3>
            <div className="action-buttons">
              <button type="button" onClick={() => window.print()}>
                <Printer size={16} />
                Печать
              </button>
              <button type="button" onClick={() => window.print()}>
                <Download size={16} />
                Сохранить как PDF
              </button>
              <button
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
              >
                <Copy size={16} />
                Копировать
              </button>
              {session?.canPrepare && (
                <Link className="song-edit-action" to={`/editor?songId=${song.id}`}>
                  <Pencil size={16} />
                  Редактировать песню
                </Link>
              )}
            </div>

            <div className="chord-diagrams">
              <h3>Аккорды</h3>
              <div className="instrument-tabs">
                {['Гитара', 'Укулеле', 'Фортепиано'].map((tab) => (
                  <button
                    key={tab}
                    className={instrument === tab ? 'active' : ''}
                    onClick={() => setInstrument(tab)}
                  >
                    {tab}
                  </button>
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
          </aside>
        </div>
        </div>
        <div role="tabpanel" id="song-panel-translations" aria-labelledby="song-tab-translations" hidden={contentTab !== 'translations'}>
          <p className="song-translations-empty">Переводы пока не добавлены.</p>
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
