import { Link, useNavigate } from "react-router-dom"
import usePublic from "../api/usePublic.js"
import { catalogPath } from "../api/public.js"
import ApiState from "../components/ApiState.jsx"
import MusicItem from "../components/MusicItem.jsx"
import { Search } from "lucide-react"

export default function Home() {
  const navigate = useNavigate()
  const songs = usePublic(catalogPath("songs", { limit: 16 }))
  const items = songs.data?.items ?? []
  return <main className="page-container library-home">
    <form className="home-catalog-search" role="search" onSubmit={(event) => {
      event.preventDefault()
      const query = new FormData(event.currentTarget).get('q').trim()
      if (query) navigate(`/search?q=${encodeURIComponent(query)}`)
    }}>
      <input type="search" name="q" placeholder="Поиск песен и исполнителей" aria-label="Поиск песен и исполнителей" required />
      <button type="submit" aria-label="Найти"><Search aria-hidden="true" strokeWidth={1.5} /></button>
    </form>
    <section className="home-catalog" aria-labelledby="catalog-title">
      <div className="home-catalog-heading"><h1 id="catalog-title">Песни каталога</h1><Link to="/musics">Все песни</Link></div>
      <ApiState state={songs} empty={Boolean(songs.data) && !items.length} />
      <div className="music-grid">{items.map((song) => <MusicItem key={song.id} song={song} />)}</div>
    </section>
  </main>
}
