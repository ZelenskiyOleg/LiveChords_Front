import { Dropdown, DropdownItem, DropdownMenu, DropdownTrigger, Select, SelectItem, Button, Image, Input, Link, Listbox, ListboxItem, Modal, ModalBody, ModalContent, ModalHeader } from '@heroui/react'
import { useCallback, useRef, useState } from 'react'
import usePublic from '../api/usePublic.js'
import { useSongPlaybackEvents } from '../api/useSongEvents.js'
import { catalogPath, getPublic } from '../api/public.js'
import { lastPage } from '../api/catalogPages.js'
import { changeRelation, loadOriginalSongPage, nextRelationOffset, relationTarget, relationsPath, RELATION_LIMIT } from '../api/songRelations.js'
import ApiState from './ApiState.jsx'
import CatalogPagination from './CatalogPagination.jsx'
import PageNumbers from './PageNumbers.jsx'
import ArtistPhoto from './ArtistPhoto.jsx'
import AudioScrubber from './AudioScrubber.jsx'
import { MoreHorizontal, Pause, Pencil, Play, Trash2 } from 'lucide-react'
import { pauseOtherAudio } from './audioPlayback.js'
import { getMusicServiceLinks } from '../api/musicLinks.js'

const labels = { cover: 'Кавер', translation: 'Перевод' }

export default function SongRelations({ song, artistPhotoUrl, session, eventContext, onChange }) {
  const songId = song.id
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [type, setType] = useState('cover')
  const [selected, setSelected] = useState(null)
  const [formOpen, setFormOpen] = useState(false)

  async function mutate(method, target) {
    if (lock.current || !session?.canPrepare || !session.csrfToken) return
    if (method === 'DELETE' && !session.isSuperAdmin) return
    lock.current = true
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await changeRelation(method, ...target, session.csrfToken)
      setRevision(value => value + 1)
      onChange?.()
      setMessage(method === 'PUT' ? 'Связь добавлена.' : 'Связь удалена.')
      if (method === 'PUT') {
        setSelected(null)
        setFormOpen(false)
      }
    } catch (cause) {
      setError(cause.message)
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  const canEdit = Boolean(session?.canPrepare && session.csrfToken)
  return <section aria-label="Связанные песни">
    <RelationList key={`originals-${revision}`} songId={songId} direction="originals" currentOriginal={!song.isCover && !song.isTranslation ? song : null} artistPhotoUrl={artistPhotoUrl} session={session} eventContext={eventContext} busy={busy} onDelete={target => mutate('DELETE', target)} />
    <RelationList key={`versions-${revision}`} songId={songId} direction="versions" session={session} eventContext={eventContext} busy={busy} onDelete={target => mutate('DELETE', target)} />
    {message && <p role="status">{message}</p>}
    {!formOpen && error && <p role="alert">{error}</p>}
    {canEdit && <>
      <Button variant="light" size="sm" isIconOnly aria-label="Добавить оригинал этой песни"
        onPress={() => { setError(''); setFormOpen(true) }}>
        <Pencil size={16} aria-hidden="true" />
      </Button>
      <Modal isOpen={formOpen} onClose={() => setFormOpen(false)}
        isDismissable={!busy} isKeyboardDismissDisabled={busy} hideCloseButton={busy} scrollBehavior="inside">
        <ModalContent>
          <ModalHeader>Добавить оригинал этой песни</ModalHeader>
          <ModalBody>
            <form onSubmit={event => { event.preventDefault(); if (selected) mutate('PUT', [songId, type, selected.id]) }}>
              <fieldset disabled={busy} className="song-relation-form">
                <Select label="Тип связи" isDisabled={busy} selectedKeys={[type]} onChange={event => { if (event.target.value) setType(event.target.value) }}>
                  <SelectItem key="cover">Кавер</SelectItem><SelectItem key="translation">Перевод</SelectItem>
                </Select>
                <OriginalSearch selected={selected} onSelect={setSelected} busy={busy} />
                {error && <p role="alert">{error}</p>}
                <Button type="submit" color="primary" isLoading={busy} isDisabled={!selected || busy}>Добавить связь</Button>
              </fieldset>
            </form>
          </ModalBody>
        </ModalContent>
      </Modal>
    </>}
  </section>
}

function RelationList({ songId, direction, currentOriginal, artistPhotoUrl, session, eventContext, busy, onDelete }) {
  const [offset, setOffset] = useState(0)
  const state = usePublic(relationsPath(songId, offset))
  const items = state.data?.[direction]
  // A full relation page may itself be the last one.
  const countPages = useCallback(signal => lastPage(1, async number => {
    const data = await getPublic(relationsPath(songId, (number - 1) * RELATION_LIMIT), signal)
    return data[direction].length > 0
  }), [songId, direction])
  const originalItem = currentOriginal && {
    songId,
    title: currentOriginal.title,
    artistName: currentOriginal.artistName,
  }
  const groups = direction === 'originals'
    ? [{ label: 'Оригинал', items: items ?? [] }]
    : [
      { label: 'Альтернативные версии', items: items?.filter(item => item.type === 'cover') ?? [] },
      { label: 'Переводы', items: items?.filter(item => item.type === 'translation') ?? [] },
    ]
  return <div>
    <ApiState state={state} />
    {groups.filter(group => originalItem || group.items.length > 0).map(group => <section key={group.label} aria-label={group.label}>
      <h3>{group.label}</h3>
      <div className="catalog-list song-relations-list">
        {originalItem && <div>
          <RelationSongRow
            item={originalItem}
            audioUrl={currentOriginal.audioUrl}
            durationSeconds={currentOriginal.audioDurationSeconds}
            serviceLinks={getMusicServiceLinks(currentOriginal)}
            photoUrl={artistPhotoUrl}
            session={session}
            eventContext={eventContext}
          />
        </div>}
        {group.items.map(item => <div key={`${item.type}-${item.songId}`}>
        <RelationSong item={item} session={session} eventContext={eventContext} busy={busy} onDelete={() => onDelete(relationTarget(songId, direction, item))} />
      </div>)}</div>
    </section>)}
    <PageNumbers label={direction === 'originals' ? 'Страницы оригиналов' : 'Страницы версий и переводов'}
      page={offset / RELATION_LIMIT + 1} hasNext={items && nextRelationOffset(items, offset) !== null}
      loadTotal={countPages} disabled={state.loading || busy} onChange={value => setOffset((value - 1) * RELATION_LIMIT)} />
  </div>
}

function RelationSong({ item, session, eventContext, busy, onDelete }) {
  const song = usePublic(`/api/songs/${encodeURIComponent(item.songId)}`)
  const artist = usePublic(item.artistId ? `/api/artists/${encodeURIComponent(item.artistId)}` : null)
  return <>
    <RelationSongRow item={item} session={session} eventContext={eventContext} busy={busy} onDelete={onDelete} audioUrl={song.data?.audioUrl} durationSeconds={song.data?.audioDurationSeconds} serviceLinks={getMusicServiceLinks(song.data ?? {})} photoUrl={artist.data?.mainPhotoUrls?.[0]} />
    {song.error && <ApiState state={song} />}
  </>
}

export function RelationSongRow({ item, audioUrl, durationSeconds, photoUrl, serviceLinks = [], session, eventContext, busy, onDelete }) {
  return <div className="song-relation-row">
    <Link className="song-row" href={`/song/${encodeURIComponent(item.publicId ?? item.songId)}`}>
      <ArtistPhoto src={photoUrl} className="song-relation-avatar" />
      <span className="song-row-text"><b>{item.title}</b>{item.artistName && <small>{item.artistName}</small>}</span>
    </Link>
    {serviceLinks.length > 0 && <nav className="song-relation-services" aria-label={`Слушать «${item.title}» на сервисах`}>
      {serviceLinks.map(link => <Link className={`song-service-icon song-service-icon--${link.key}`} key={link.key} href={link.url} target="_blank" rel="noopener noreferrer" title={link.label} aria-label={`Открыть «${item.title}» — ${link.label} (новая вкладка)`}>
        <svg width="22" height="22" aria-hidden="true"><use href={`/music-services.svg?v=2#${link.key}`} /></svg>
      </Link>)}
    </nav>}
    {audioUrl && <RelationAudio key={audioUrl} songId={item.songId} eventContext={eventContext} src={audioUrl} title={item.title} durationSeconds={durationSeconds} />}
    {session?.isSuperAdmin && session.canPrepare && session.csrfToken && onDelete && <RelationMenu item={item} busy={busy} onDelete={onDelete} />}
  </div>
}

function RelationMenu({ item, busy, onDelete }) {
  return <Dropdown placement="bottom-end" classNames={{ content: 'song-relation-menu-panel' }}>
    <DropdownTrigger>
      <Button data-ui-plain isIconOnly isDisabled={busy} className="song-relation-menu-trigger" aria-label={`Действия с версией «${item.title}»`}>
        <MoreHorizontal size={20} aria-hidden="true" />
      </Button>
    </DropdownTrigger>
    <DropdownMenu aria-label="Действия со связью" onAction={onDelete}>
      <DropdownItem key="delete" startContent={<Trash2 size={16} aria-hidden="true" />}
        aria-label={`Удалить связь: ${labels[item.type]} — ${item.title}`}>Удалить связь</DropdownItem>
    </DropdownMenu>
  </Dropdown>
}

// A neutral preview until the selected track has been decoded.
const trackPreview = [
  .18, .32, .25, .48, .41, .58, .36, .44, .68, .55, .72, .62, .39, .31, .46, .28,
  .34, .57, .51, .76, .64, .83, .72, .49, .63, .56, .42, .33, .24, .38, .52, .45,
  .61, .74, .55, .69, .81, .65, .71, .47, .58, .39, .46, .27, .33, .21, .26, .14,
]

function RelationAudio({ src, title, durationSeconds, songId, eventContext }) {
  const audioRef = useRef(null)
  useSongPlaybackEvents({
    songId, durationSeconds, audioRef,
    reportEvent: eventContext?.reportEvent,
    getVisitId: () => eventContext?.visitId,
  })
  const [started, setStarted] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const effectiveDuration = duration || (Number.isFinite(durationSeconds) ? durationSeconds : 0)
  const [error, setError] = useState(false)

  async function toggleAudio() {
    const audio = audioRef.current
    if (!audio) return
    if (!audio.paused) { audio.pause(); return }
    setStarted(true)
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
      <AudioScrubber src={started ? src : null} previewPeaks={trackPreview} currentTime={currentTime} duration={effectiveDuration} onSeek={time => {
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
  const state = usePublic(q ? catalogPath('songs', { q, offset }) : null, 300, loadOriginalSongPage)
  const songs = state.data?.items ?? []
  return <div className="original-song-search">
    <Input
      aria-label="Поиск опубликованной песни-оригинала"
      placeholder="Введите название песни или исполнителя"
      variant="bordered"
      type="search"
      value={query}
      isDisabled={busy}
      onValueChange={value => { setQuery(value); setOffset(0) }}
    />
    {q && <>
      <ApiState state={state} empty={Boolean(state.data) && !songs.length} emptyText="Песни не найдены." />
      {songs.length > 0 && <Listbox
        aria-label="Найденные песни"
        className="original-song-results"
        variant="flat"
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={selected && songs.some(song => song.id === selected.id) ? [selected.id] : []}
        disabledKeys={busy ? songs.map(song => song.id) : []}
        items={songs}
        onSelectionChange={keys => {
          const song = songs.find(item => keys.has(item.id))
          if (song) onSelect(song)
        }}
      >
        {song => {
          const title = song.artistName ? `${song.title} — ${song.artistName}` : song.title
          return <ListboxItem
            key={song.id}
            textValue={title}
            startContent={song.coverUrl && <Image
              src={song.coverUrl}
              alt=""
              width={32}
              height={32}
              className="original-song-cover"
              radius="sm"
            />}
          >
            <span className="original-song-result-title" title={title}>{title}</span>
          </ListboxItem>
        }}
      </Listbox>}
      <CatalogPagination resource="songs" q={q} offset={offset} nextOffset={state.data?.nextOffset} onChange={setOffset} loading={state.loading || busy} />
    </>}
    {selected && <p role="status">Выбран оригинал: {selected.title}{selected.artistName ? ` — ${selected.artistName}` : ''}</p>}
  </div>
}
