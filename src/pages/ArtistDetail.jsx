import { useState } from "react"
import usePublic from "../api/usePublic.js"
import { catalogPath } from "../api/public.js"
import ApiState, { Pagination } from "../components/ApiState.jsx"
import { Link, useParams } from "react-router-dom"
import { SongRow } from "../components/library.jsx"
export default function ArtistDetail() {
  const { id } = useParams()
  return <Artist key={id} id={id} />
}
function Artist({ id }) {
  const [offset, setOffset] = useState(0)
  const state = usePublic(`/api/artists/${encodeURIComponent(id)}`)
  const songs = usePublic(state.data ? catalogPath(`artists/${encodeURIComponent(id)}/songs`, { offset }) : null)
  return <main className="page-container artist-detail"><ApiState state={state} />
    {state.data && <><div className="artist-banner" style={{ backgroundColor: '#324c70' }}><div><h1>{state.data.name}</h1><p>{state.data.songCount} песен в каталоге</p></div></div>
    <section className="library-section"><div className="section-heading"><h2>Песни исполнителя</h2><Link to="/musics">Весь каталог</Link></div>
    <ApiState state={songs} empty={Boolean(songs.data) && !songs.data.items.length} emptyText="Песни исполнителя пока не добавлены." />
    <div className="catalog-list">{songs.data?.items.map((song) => <SongRow key={song.id} song={song} />)}</div>
    {songs.data && <Pagination offset={offset} nextOffset={songs.data.nextOffset} onChange={setOffset} loading={songs.loading} />}</section></>}
  </main>
}
