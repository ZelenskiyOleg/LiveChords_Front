import { Image, Link, Skeleton } from "@heroui/react"
import usePublic from "../api/usePublic.js"
import { catalogPath } from "../api/public.js"
import ApiState from "../components/ApiState.jsx"
import MusicItem from "../components/MusicItem.jsx"
import { ArtistCard } from "../components/library.jsx"
import "../styles/album-detail.css"

const songLimit = 9
const artistLimit = 12

function CatalogSkeleton({ artists = false }) {
  return <>
    <span className="sr-only" role="status">{artists ? 'Загрузка артистов…' : 'Загрузка песен…'}</span>
    <div className={artists ? 'home-artists-grid' : 'music-grid'} aria-hidden="true">
      {Array.from({ length: artists ? artistLimit : songLimit }, (_, index) => (
        <div key={index} className={artists ? 'artist-card' : 'music-item'}>
          <Skeleton className={artists ? 'home-skeleton-image artist-list-photo' : 'home-skeleton-image music-cover'} />
          <div className={artists ? 'artist-card-text' : 'music-body home-skeleton-body'}>
            <Skeleton className="home-skeleton-title" />
            <Skeleton className="home-skeleton-caption" />
          </div>
        </div>
      ))}
    </div>
  </>
}

export function RecentSongs({ items = [] }) {
  if (!items.length) return null
  return <section className="home-catalog" aria-labelledby="new-songs-title">
    <div className="home-catalog-heading"><h2 id="new-songs-title"><Link href="/musics">Новые песни</Link></h2><Link href="/musics">Все песни</Link></div>
    <div className="music-grid">{items.map(song => <MusicItem key={song.id} song={song} />)}</div>
  </section>
}

export default function Home() {
  const recent = usePublic(`/api/songs/recent?limit=${songLimit}&offset=0`)
  const songs = usePublic(catalogPath("songs", { limit: songLimit }))
  const items = songs.data?.items ?? []
  const artists = usePublic(catalogPath("artists", { limit: artistLimit }))
  const artistItems = artists.data?.items ?? []
  const albums = usePublic(catalogPath("albums", { limit: artistLimit }))
  const albumItems = albums.data?.items ?? []
  return <main className="page-container library-home">
    <section className="home-catalog" aria-labelledby="catalog-title">
      <div className="home-catalog-heading"><h1 id="catalog-title"><Link href="/musics">Популярные песни</Link></h1><Link href="/musics">Все песни</Link></div>
      {songs.loading ? <CatalogSkeleton /> : <>
        <ApiState state={songs} empty={Boolean(songs.data) && !items.length} />
        <div className="music-grid">{items.map((song) => <MusicItem key={song.id} song={song} />)}</div>
      </>}
    </section>
    <section className="home-catalog" aria-labelledby="popular-artists-title">
      <div className="home-catalog-heading"><h2 id="popular-artists-title"><Link href="/artists">Популярные артисты</Link></h2><Link href="/artists">Все артисты</Link></div>
      {artists.loading ? <CatalogSkeleton artists /> : <>
        <ApiState state={artists} empty={Boolean(artists.data) && !artistItems.length} emptyText="Исполнители пока не добавлены." />
        <div className="home-artists-grid">{artistItems.map((artist) => <ArtistCard key={artist.id} artist={artist} />)}</div>
      </>}
    </section>
    <section className="home-catalog" aria-labelledby="albums-title">
      <div className="home-catalog-heading"><h2 id="albums-title">Альбомы</h2></div>
      <ApiState state={albums} empty={Boolean(albums.data) && !albumItems.length} emptyText="Пока нет данных об альбомах." />
      <div className="home-artists-grid">
        {albumItems.map(album => (
          <Link className="album-card" key={album.id} href={`/album/${album.id}`}>
            {album.coverUrl && <Image removeWrapper className="album-card-cover" src={album.coverUrl} alt="" loading="lazy" />}
            <span className="artist-card-text"><b>{album.title}</b><small>{album.artistName}</small></span>
          </Link>
        ))}
      </div>
    </section>
    <RecentSongs items={recent.data?.items ?? []} />
  </main>
}
