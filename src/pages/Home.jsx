import { Button, Input, Link, Skeleton } from "@heroui/react"
import { useNavigate } from "react-router-dom"
import usePublic from "../api/usePublic.js"
import { catalogPath } from "../api/public.js"
import ApiState from "../components/ApiState.jsx"
import MusicItem from "../components/MusicItem.jsx"
import { Search } from "lucide-react"

const songLimit = 16

function CatalogSkeleton() {
  return <>
    <span className="sr-only" role="status">Загрузка песен…</span>
    <div className="music-grid" aria-hidden="true">
      {Array.from({ length: songLimit }, (_, index) => (
        <div key={index} className="music-item">
          <Skeleton className="home-skeleton-image music-cover" />
          <div className="music-body home-skeleton-body">
            <Skeleton className="home-skeleton-title" />
            <Skeleton className="home-skeleton-caption" />
          </div>
        </div>
      ))}
    </div>
  </>
}

export default function Home() {
  const navigate = useNavigate()
  const songs = usePublic(catalogPath("songs", { limit: songLimit }))
  const items = songs.data?.items ?? []
  return <main className="page-container library-home">
    <form className="home-catalog-search" role="search" onSubmit={(event) => {
      event.preventDefault()
      const query = new FormData(event.currentTarget).get('q').trim()
      if (query) navigate(`/search?q=${encodeURIComponent(query)}`)
    }}>
      <Input type="search" name="q" aria-label="Поиск песен и исполнителей"
        placeholder="Поиск песен и исполнителей" isRequired
        classNames={{ base: 'home-search-field', inputWrapper: 'catalog-search-frame' }} />
      <Button type="submit" variant="light" isIconOnly aria-label="Найти"><Search aria-hidden="true" strokeWidth={1.5} /></Button>
    </form>
    <section className="home-catalog" aria-labelledby="catalog-title">
      <div className="home-catalog-heading"><h1 id="catalog-title">Песни каталога</h1><Link href="/musics">Все песни</Link></div>
      {songs.loading ? <CatalogSkeleton /> : <>
        <ApiState state={songs} empty={Boolean(songs.data) && !items.length} />
        <div className="music-grid">{items.map((song) => <MusicItem key={song.id} song={song} />)}</div>
      </>}
    </section>
  </main>
}
