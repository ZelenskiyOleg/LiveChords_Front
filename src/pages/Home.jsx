import { Link } from "react-router-dom"
import usePublic from "../api/usePublic.js"
import { catalogPath } from "../api/public.js"
import ApiState from "../components/ApiState.jsx"
import FeaturedSlider from "../components/FeaturedSlider.jsx"
import HeroBand from "../components/HeroBand.jsx"
import MusicItem from "../components/MusicItem.jsx"
import { ArtistsCountList, LoginForm } from "../components/SideBlocks.jsx"
import useAuth from "../api/useAuth.js"
import { ArrowRight } from "../components/library.jsx"

export default function Home() {
  const songs = usePublic(catalogPath("songs", { limit: 16 }))
  const artists = usePublic(catalogPath("artists", { limit: 10 }))
  const { session, loading: authLoading } = useAuth()
  const items = songs.data?.items ?? []
  return <main className="page-container library-home">
    <HeroBand stats="Публичный каталог" />
    <div className="home-columns"><div className="home-main">
      <ApiState state={songs} empty={Boolean(songs.data) && !items.length} />
      <FeaturedSlider songs={items.slice(0, 5)} />
      <section className="home-block" aria-labelledby="catalog-title"><div className="block-title"><h2 id="catalog-title">Песни <span>каталога</span></h2><Link className="block-link" to="/musics">Все <ArrowRight /></Link></div>
      <div className="music-grid">{items.map((song) => <MusicItem key={song.id} song={song} />)}</div></section>
    </div><aside className="home-side" aria-label="Дополнительные разделы">
      {authLoading ? (
        <section className="side-block" role="status">Проверяем аккаунт…</section>
      ) : session ? (
        <>
          <ApiState state={artists} empty={Boolean(artists.data) && !artists.data.items.length} emptyText="Исполнители пока не добавлены." />
          {artists.data && <ArtistsCountList artists={artists.data.items} />}
        </>
      ) : <LoginForm />}
    </aside></div>
  </main>
}
