import { Avatar, Button, Card, Link } from '@heroui/react'
import { Pause } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CatalogPlaybackConsumer } from './SongPlayback.jsx'
import ArtistPhoto from './ArtistPhoto.jsx'
import { getPublic } from '../api/public.js'

export function SectionHeading({ title, to = '/musics', linkLabel = 'Все' }) {
  return (
    <div className="section-heading">
      <h2>{title}</h2>
      <Link href={to}>
        {linkLabel} <ArrowRight />
      </Link>
    </div>
  )
}

export function ArrowRight({ size = 15 }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  )
}

export function PlayIcon({ size = 14, filled = false }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />
    </svg>
  )
}

function SongPlayButton({ song, songs }) {
  const [checked, setChecked] = useState(null)
  const songId = song.publicId ?? song.id
  const unknown = song.audioUrl === undefined && song.hasAudio == null

  useEffect(() => {
    if (!unknown) return
    const request = new AbortController()
    getPublic('/api/songs/' + encodeURIComponent(songId), request.signal)
      .then(detail => setChecked({ songId, hasAudio: Boolean(detail.audioUrl) }))
      .catch(() => {})
    return () => request.abort()
  }, [songId, unknown])

  if (song.hasAudio === false || song.audioUrl === null ||
      !(song.audioUrl || song.hasAudio === true || (unknown && checked?.songId === songId && checked.hasAudio))) return null
  return <CatalogPlaybackConsumer>{player => {
    if (!player) return null
    const active = player.activeId === song.id
    const playing = active && player.playing
    const loading = player.loadingId === song.id
    const label = loading ? 'Загрузка' : playing ? 'Пауза' : 'Воспроизвести'
    return (
      <Button type="button" isIconOnly variant="light" radius="full" className="catalog-play"
        data-current={active} aria-label={label + ' — ' + song.title} isLoading={loading}
        onPress={() => player.toggleSong(song, songs)}>
        {playing ? <Pause size={18} fill="currentColor" aria-hidden="true" /> : <PlayIcon size={18} filled />}
      </Button>
    )
  }}</CatalogPlaybackConsumer>
}

export function SongCard({ song, songs, preview = false }) {
  const Wrapper = preview ? 'div' : Link
  return <div className="catalog-tile">
    <Wrapper className="song-card" href={preview ? undefined : `/song/${song.publicId ?? song.id}`}>
      <div className="cover-wrap" aria-hidden="true">
        {song.coverUrl && <img src={song.coverUrl} alt="" loading="lazy" />}
      </div>
      <b>{song.title}</b>
      <small>{song.artistName ?? "Исполнитель не указан"}</small>
    </Wrapper>
    {!preview && <SongPlayButton song={song} songs={songs} />}
  </div>
}

export function SongRow({ song, songs, compact = false }) {
  return <div className={compact ? "song-row song-row-compact" : "song-row"}>
    {song.coverUrl && <img className="song-thumb" src={song.coverUrl} alt="" loading="lazy" />}
    <span className="song-row-text">
      <Link className="catalog-song-link" href={`/song/${song.publicId ?? song.id}`}>
        <b>{song.title}</b>
      </Link>
      <small>{song.artistName ?? "Исполнитель не указан"}</small>
    </span>
    <span className="song-row-trailing">
      <small>{song.musicalKey ?? "—"}</small>
      <SongPlayButton song={song} songs={songs} />
    </span>
  </div>
}

export function CatalogViewSwitch({ view, onChange }) {
  return (
    <div className="catalog-tools">
      <div className="view-switch" role="group" aria-label="Вид списка песен">
        <Button data-ui-plain type="button" className={view === 'list' ? 'active' : ''} aria-pressed={view === 'list'} onPress={() => onChange('list')}>
          Список
        </Button>
        <Button data-ui-plain type="button" className={view === 'grid' ? 'active' : ''} aria-pressed={view === 'grid'} onPress={() => onChange('grid')}>
          Сетка
        </Button>
      </div>
    </div>
  )
}

const songPlural = new Intl.PluralRules('ru')
const songForms = { one: 'песня', few: 'песни', many: 'песен', other: 'песен' }

export function ArtistCard({ artist, compact = false }) {
  const photo = artist.mainPhotoUrls?.[0]
  const count = artist.songCount ?? 0
  const noun = compact ? songForms[songPlural.select(count)] : 'песен'
  const path = `/artist/${artist.id}`
  const content = <>
    {compact && !photo
      ? <Avatar className="artist-list-photo artist-initials" aria-hidden="true" name={artist.name}
          getInitials={name => Array.from(name.trim()).slice(0, 2).join('').toUpperCase()} />
      : <ArtistPhoto src={photo} className="artist-list-photo" />}
    <span className="artist-card-text"><b>{artist.name}</b><small>{count} {noun}</small></span>
  </>

  return <Card shadow="none" className="home-artist-tile">
    <Link className="artist-card" href={path}>{content}</Link>
  </Card>
}
