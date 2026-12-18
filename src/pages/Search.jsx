import { useState } from "react"
import usePublic from "../api/usePublic.js"
import { catalogPath } from "../api/public.js"
import ApiState, { Pagination } from "../components/ApiState.jsx"
import { useSearchParams } from "react-router-dom"
import { SongRow, ArtistCard } from "../components/library.jsx"
export default function Search() {
  const [params] = useSearchParams()
  const q = (params.get("q") ?? "").trim()
  return <Results key={q} q={q} />
}
function Results({ q }) {
  const [songOffset, setSongOffset] = useState(0)
  const [artistOffset, setArtistOffset] = useState(0)
  const songs = usePublic(q ? catalogPath("songs", { q, offset: songOffset }) : null)
  const artists = usePublic(q ? catalogPath("artists", { q, offset: artistOffset }) : null)
  return <main className="page-container catalog-page"><div className="page-title-row"><div><h1>Результаты поиска</h1><p>{q ? `По запросу «${q}»` : "Введите название песни, исполнителя или строку из текста в поиске."}</p></div></div>
    {q && <><h2>Исполнители</h2><ApiState state={artists} empty={Boolean(artists.data) && !artists.data.items.length} emptyText="Исполнители не найдены." /><div className="artist-catalog">{artists.data?.items.map((artist) => <ArtistCard key={artist.id} artist={artist} />)}</div>
    {artists.data && <Pagination offset={artistOffset} nextOffset={artists.data.nextOffset} onChange={setArtistOffset} loading={artists.loading} />}
    <h2>Песни</h2><ApiState state={songs} empty={Boolean(songs.data) && !songs.data.items.length} emptyText="Песни не найдены." /><div className="catalog-list">{songs.data?.items.map((song) => <SongRow key={song.id} song={song} songs={songs.data.items} />)}</div>
    {songs.data && <Pagination offset={songOffset} nextOffset={songs.data.nextOffset} onChange={setSongOffset} loading={songs.loading} />}</>}
  </main>
}
