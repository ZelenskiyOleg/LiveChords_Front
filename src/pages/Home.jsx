import { Link, Skeleton } from "@heroui/react"
import usePublic from "../api/usePublic.js"
import { useEffect } from "react"
import ApiState from "../components/ApiState.jsx"
import MusicItem from "../components/MusicItem.jsx"
import { ArrowRight, ArtistCard } from "../components/library.jsx"
import HeroBand from "../components/HeroBand.jsx"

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

export default function Home() {
  const home = usePublic('/api/home')
  const items = home.data?.songs ?? []
  const artistItems = home.data?.artists ?? []
  const { retry } = home
  const nextRefreshAt = home.data?.nextRefreshAt
  useEffect(() => {
    if (!nextRefreshAt) return
    const delay = nextRefreshAt - Date.now()
    const timer = setTimeout(retry, delay < 0 ? 60000 : delay + 50)
    return () => clearTimeout(timer)
  }, [nextRefreshAt, retry])

  return <main className="page-container library-home">
    <HeroBand />
    <section className="home-catalog" aria-labelledby="catalog-title">
      <div className="home-catalog-heading"><h2 id="catalog-title"><Link href="/musics">Популярные песни</Link></h2><Link href="/musics">Все песни <ArrowRight /></Link></div>
      {home.loading ? <CatalogSkeleton /> : <>
        <ApiState state={home} empty={Boolean(home.data) && !items.length} emptyText="В подборке пока нет песен." />
        <div className="music-grid">{items.map((song) => <MusicItem key={song.id} song={song} />)}</div>
      </>}
    </section>
    <section className="home-catalog" aria-labelledby="popular-artists-title">
      <div className="home-catalog-heading"><h2 id="popular-artists-title"><Link href="/artists">Популярные артисты</Link></h2><Link href="/artists">Все артисты <ArrowRight /></Link></div>
      {home.loading ? <CatalogSkeleton artists /> : <>
        {home.data && !artistItems.length && <p role="status">В подборке пока нет групп.</p>}
        <div className="home-artists-grid">{artistItems.map((artist) => <ArtistCard compact key={artist.id} artist={artist} />)}</div>
      </>}
    </section>
  </main>
}
