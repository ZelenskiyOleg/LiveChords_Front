import { Select, SelectItem, Button, Input, Link } from '@heroui/react'
import { useRef, useState } from 'react'
import usePublic from '../api/usePublic.js'
import { catalogPath } from '../api/public.js'
import { changeRelation, nextRelationOffset, relationTarget, relationsPath } from '../api/songRelations.js'
import ApiState, { Pagination } from './ApiState.jsx'
import { SongRow } from './library.jsx'
import ArtistPhoto from './ArtistPhoto.jsx'
import AudioScrubber from './AudioScrubber.jsx'
import { Pause, Play } from 'lucide-react'
import { pauseOtherAudio } from './audioPlayback.js'
import { getMusicServiceLinks } from '../api/musicLinks.js'

const labels = { cover: 'Кавер', translation: 'Перевод' }

export default function SongRelations({ songId, session, onChange }) {
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [type, setType] = useState('cover')
  const [selected, setSelected] = useState(null)

  async function mutate(method, target) {
    if (lock.current || !session?.canPrepare || !session.csrfToken) return
    lock.current = true
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await changeRelation(method, ...target, session.csrfToken)
      setRevision(value => value + 1)
      onChange?.()
      setMessage(method === 'PUT' ? 'Связь добавлена.' : 'Связь удалена.')
      if (method === 'PUT') setSelected(null)
    } catch (cause) {
      setError(cause.message)
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  const canEdit = Boolean(session?.canPrepare && session.csrfToken)
  return <section aria-label="Связанные песни">
    <RelationList key={`originals-${revision}`} songId={songId} direction="originals" canEdit={canEdit} busy={busy} onDelete={target => mutate('DELETE', target)} />
    <RelationList key={`versions-${revision}`} songId={songId} direction="versions" canEdit={canEdit} busy={busy} onDelete={target => mutate('DELETE', target)} />
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
    {canEdit && <form onSubmit={event => { event.preventDefault(); if (selected) mutate('PUT', [songId, type, selected.id]) }}>
      <fieldset disabled={busy}>
        <legend>Добавить оригинал этой песни</legend>
        <p>Текущая песня будет связана с выбранным оригиналом как кавер или перевод.</p>
        <label>Тип связи <Select aria-label="Тип связи" selectedKeys={[type]} onChange={event => setType(event.target.value)}>
          <SelectItem key="cover">Кавер</SelectItem><SelectItem key="translation">Перевод</SelectItem>
        </Select></label>
        <OriginalSearch selected={selected} onSelect={setSelected} busy={busy} />
        <Button data-ui-plain type="submit" className="editor-outline-button" isDisabled={!selected || busy}>{busy ? 'Сохранение…' : 'Добавить связь'}</Button>
      </fieldset>
    </form>}
  </section>
}

function RelationList({ songId, direction, canEdit, busy, onDelete }) {
  const [offset, setOffset] = useState(0)
  const state = usePublic(relationsPath(songId, offset))
  const items = state.data?.[direction]
  const groups = direction === 'originals'
    ? [{ label: 'Оригинал', items: items ?? [] }]
    : [
      { label: 'Альтернативные версии', items: items?.filter(item => item.type === 'cover') ?? [] },
      { label: 'Переводы', items: items?.filter(item => item.type === 'translation') ?? [] },
    ]
  return <div>
    <ApiState state={state} />
    {groups.filter(group => group.items.length > 0).map(group => <section key={group.label} aria-label={group.label}>
      <h3>{group.label}</h3>
      <div className="catalog-list song-relations-list">{group.items.map(item => <div key={`${item.type}-${item.songId}`}>
        <RelationSong item={item} />
        {canEdit && <Button data-ui-plain type="button" className="editor-outline-button" isDisabled={busy} aria-label={`Удалить связь: ${labels[item.type]} — ${item.title}`} onClick={() => onDelete(relationTarget(songId, direction, item))}>Удалить связь</Button>}
      </div>)}</div>
    </section>)}
    {(offset > 0 || (items && nextRelationOffset(items, offset) !== null)) && <Pagination offset={offset} nextOffset={items ? nextRelationOffset(items, offset) : null} onChange={setOffset} loading={state.loading || busy} />}
  </div>
}

function RelationSong({ item }) {
  const song = usePublic(`/api/songs/${encodeURIComponent(item.songId)}`)
  const artist = usePublic(item.artistId ? `/api/artists/${encodeURIComponent(item.artistId)}` : null)
  return <>
    <RelationSongRow item={item} audioUrl={song.data?.audioUrl} durationSeconds={song.data?.audioDurationSeconds} serviceLinks={getMusicServiceLinks(song.data ?? {})} photoUrl={artist.data?.mainPhotoUrls?.[0]} />
    {song.error && <ApiState state={song} />}
  </>
}

export function RelationSongRow({ item, audioUrl, durationSeconds, photoUrl, serviceLinks = [] }) {
  return <div className="song-relation-row">
    <Link className="song-row" href={`/song/${encodeURIComponent(item.songId)}`}>
      <ArtistPhoto src={photoUrl} className="song-relation-avatar" />
      <span className="song-row-text"><b>{item.title}</b>{item.artistName && <small>{item.artistName}</small>}</span>
    </Link>
    {audioUrl && <RelationAudio key={audioUrl} src={audioUrl} title={item.title} durationSeconds={durationSeconds} />}
    {serviceLinks.length > 0 && <nav className="song-relation-services" aria-label={`Слушать «${item.title}» на сервисах`}>
      {serviceLinks.map(link => <Link key={link.key} href={link.url} target="_blank" rel="noopener noreferrer" aria-label={`Открыть «${item.title}» — ${link.label} (новая вкладка)`}>{link.label}</Link>)}
    </nav>}
  </div>
}

function RelationAudio({ src, title, durationSeconds }) {
  const audioRef = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const effectiveDuration = duration || (Number.isFinite(durationSeconds) ? durationSeconds : 0)
  const [error, setError] = useState(false)

  async function toggleAudio() {
    const audio = audioRef.current
    if (!audio) return
    if (!audio.paused) { audio.pause(); return }
    setError(false)
    try { await audio.play() } catch { setError(true) }
  }

  const formatTime = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
  return <div className="song-relation-audio">
    <audio ref={audioRef} hidden preload="none" src={src} aria-label={`Аудиозапись: ${title}`}
      onPlay={event => { pauseOtherAudio(event.currentTarget); setPlaying(true) }}
      onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
      onTimeUpdate={event => setCurrentTime(event.currentTarget.currentTime)}
      onDurationChange={event => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
      onError={() => setError(true)} onCanPlay={() => setError(false)} />
    <div className="song-audio-controls" role="group" aria-label={`Аудиоплеер: ${title}`}>
      <Button data-ui-plain type="button" onClick={toggleAudio} aria-label={playing ? 'Приостановить аудио' : 'Воспроизвести аудио'}>
        {playing ? <Pause size={16} /> : <Play size={16} />}
      </Button>
      <AudioScrubber src={src} currentTime={currentTime} duration={effectiveDuration} onSeek={time => {
        if (audioRef.current) audioRef.current.currentTime = time
        setCurrentTime(time)
      }} />
      <span>{formatTime(currentTime)} / {formatTime(effectiveDuration)}</span>
    </div>
    {error && <p role="alert">Не удалось воспроизвести аудиозапись.</p>}
  </div>
}

export function OriginalSearch({ selected, onSelect, busy }) {
  const [query, setQuery] = useState('')
  const [offset, setOffset] = useState(0)
  const q = query.trim()
  const state = usePublic(q ? catalogPath('songs', { q, offset }) : null, 300)
  return <div>
    <div className="editor-metadata" style={{ display: 'block' }}><label>Поиск опубликованной песни-оригинала <Input classNames={{ inputWrapper: "ui-field-frame" }} placeholder="Введите название песни или исполнителя" type="search" value={query} onChange={event => { setQuery(event.target.value); setOffset(0) }} /></label></div>
    {selected && <p role="status">Выбран оригинал: {selected.title}{selected.artistName ? ` — ${selected.artistName}` : ''}</p>}
    {q && <>
      <ApiState state={state} empty={Boolean(state.data) && !state.data.items.length} emptyText="Песни не найдены." />
      <div className="catalog-list">{state.data?.items.map(song => <div key={song.id}>
        <SongRow song={song} compact />
        <Button data-ui-plain type="button" className="editor-outline-button" isDisabled={busy} aria-pressed={selected?.id === song.id} onClick={() => onSelect(song)}>Выбрать «{song.title}»</Button>
      </div>)}</div>
      <Pagination offset={offset} nextOffset={state.data?.nextOffset} onChange={setOffset} loading={state.loading || busy} />
    </>}
  </div>
}
