import { useMemo, useState } from 'react'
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
  Share2,
  Video,
} from 'lucide-react'
import usePublic from '../api/usePublic.js'
import ApiState from '../components/ApiState.jsx'
import useAuth from '../api/useAuth.js'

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
  const sections = useMemo(
    () => song ? song.document.performanceOrder.map((appearance) => ({
      ...song.document.sections.find((section) => section.id === appearance.sectionId),
      appearanceId: appearance.id,
    })) : [],
    [song],
  )

  const [steps, setSteps] = useState(0)
  const [fontSize, setFontSize] = useState(18)
  const [showText, setShowText] = useState(true)
  const [showChords, setShowChords] = useState(true)
  const [reading, setReading] = useState(false)
  const [instrument, setInstrument] = useState('Гитара')

  const key = useMemo(() => (song ? song.musicalKey ? transposeChord(song.musicalKey, steps) : 'Не указана' : ''), [song, steps])
  const chords = useMemo(
    () => (song ? [...new Set(song.document.sections.flatMap((section) => section.lines.flatMap((line) => line.chords.map((chord) => transposeChord(chord.symbol, steps)))))] : []),
    [song, steps],
  )

  if (!song) return <main className="page-container legal-page"><ApiState state={state} /><Link to="/musics">Вернуться в каталог</Link></main>

  const effectiveSize = reading ? fontSize + 4 : fontSize

  return (
    <main className="page-container song-page">
      <div className="song-breadcrumb">
        <Link to="/musics">Песни</Link>
        <span>/</span>
        <span>{song.title}</span>
      </div>

      <section className="song-overview">
        {song.coverUrl && <img className="song-cover-image" src={song.coverUrl} alt={`Обложка песни «${song.title}»`} />}
        <div className="song-overview-text">
          <span className="eyebrow">ПЕСНЯ</span>
          <p className="media-notice" role="status">
            Аудиозапись пока не добавлена
          </p>
          <h1>{song.title}</h1>
          {session?.isSuperAdmin && <Link to={`/editor?songId=${song.id}`}>Редактировать песню</Link>}
          {song.artistId ? <Link to={`/artist/${song.artistId}`}>{song.artistName ?? 'Исполнитель'}</Link> : <span>{song.artistName ?? 'Исполнитель не указан'}</span>}
          <p>
            {song.languageName}
          </p>
        </div>
      </section>

      <div className="song-meta-grid">
        <div className="video-card">
          <div className="video-placeholder">
            <Video size={22} />
            {song.youtubeUrl && /^https?:\/\//i.test(song.youtubeUrl) ? <a href={song.youtubeUrl} target="_blank" rel="noreferrer">Видео к песне</a> : <span>Видео к песне пока не добавлено</span>}
          </div>
        </div>

        <div className="metadata">
          <h2>О песне</h2>
          <dl>
            <div>
              <dt>Язык</dt>
              <dd>{song.languageName}</dd>
            </div>
            <div>
              <dt>Тональность</dt>
              <dd>{key}</dd>
            </div>
            <div>
              <dt>Темп</dt>
              <dd>{song.bpm == null ? 'Не указан' : `${song.bpm} BPM`}</dd>
            </div>
            <div>
              <dt>Размер</dt>
              <dd>{song.timeSignature ?? 'Не указан'}</dd>
            </div>
          </dl>
        </div>
      </div>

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
        <button className={reading ? 'toolbar-selected' : ''} onClick={() => setReading(!reading)}>
          <BookOpen size={14} />
          <span className="reading-label">Чтение</span>
        </button>
      </div>

      <div className="song-structure">
        <span>СТРУКТУРА</span>
        {sections.map((section, index) => (
          <a key={section.appearanceId} href={`#section-${index}`}>
            {section.label}
          </a>
        ))}
      </div>

      <div className="lyrics-layout">
        <div className="lyrics-column" style={{ overflowX: 'auto' }}>
          {!sections.length && <p>Текст песни пока не добавлен.</p>}
          {sections.map((section, index) => (
            <section id={`section-${index}`} key={section.appearanceId} className="lyric-section">
              <span className="section-label">{section.label}</span>
              {section.lines.map((line, lineNumber) => (
                <div className="lyric-line" key={lineNumber} style={{ fontSize: `${effectiveSize}px`, width: 'max-content', minWidth: '100%' }}>
                  {showChords && (
                    <span className="chord-line" style={{ position: 'relative', display: 'block', minHeight: '1.5em', fontFamily: 'monospace', fontSize: 'inherit' }}>
                      {line.chords.map((chord, chordIndex) => (
                        <span key={chordIndex} style={{ position: 'absolute', left: 0, marginRight: 0, whiteSpace: 'pre' }}>
                          <span aria-hidden="true" style={{ visibility: 'hidden', fontWeight: 400 }}>{chordPrefix(line.text, chord.position)}</span>
                          {transposeChord(chord.symbol, steps)}
                        </span>
                      ))}
                    </span>
                  )}
                  {showText && <span style={{ whiteSpace: 'pre', fontFamily: 'monospace', fontSize: 'inherit' }}>{line.text}</span>}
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
                        `[${section.label}]\n` +
                        section.lines.map((line) => `${line.chords.map((chord) => transposeChord(chord.symbol, steps)).join(' ')}\n${line.text}`).join('\n'),
                    )
                    .join('\n\n'),
                )
              }
            >
              <Copy size={16} />
              Копировать
            </button>
            <Link to="/feedback">
              <Share2 size={16} />
              Предложить исправление
            </Link>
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
    </main>
  )
}
