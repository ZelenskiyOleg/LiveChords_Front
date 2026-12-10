import { Button, Link } from '@heroui/react'
import { useState } from "react"
import usePublic from "../api/usePublic.js"
import { catalogPath } from "../api/public.js"
import ApiState, { Pagination } from "../components/ApiState.jsx"
import { useCatalogPagination } from "../seo/pagination.js"
import { useParams } from "react-router-dom"
import { SongRow } from "../components/library.jsx"
import ArtistPhoto from "../components/ArtistPhoto.jsx"
import "../styles/artist-detail.css"
import useAuth from "../api/useAuth.js"
import ArtistFormDialog from "../components/ArtistFormDialog.jsx"
export default function ArtistDetail() {
  const { id } = useParams()
  return <Artist key={id} id={id} />
}
function Artist({ id }) {
  const { offset } = useCatalogPagination()
  const [editing, setEditing] = useState(false)
  const [saved, setSaved] = useState(false)
  const { session, error: authError } = useAuth()
  const state = usePublic(`/api/artists/${encodeURIComponent(id)}`)
  const songs = usePublic(state.data ? catalogPath(`artists/${encodeURIComponent(id)}/songs`, { offset }) : null)
  return <main className="artist-detail">
    {!state.data && <div className="page-container"><ApiState state={state} /></div>}
    {state.data && <><header className="artist-banner">
      <ArtistPhoto src={state.data.backgroundPhotoUrls?.[0]} className="artist-banner-photo" />
      <div className="artist-banner-inner">
        <ArtistPhoto src={state.data.mainPhotoUrls?.[0]} className="artist-portrait-placeholder" />
        <h1>{state.data.name}</h1>
      </div>
    </header>
    <div className="page-container artist-content">
    {session?.isSuperAdmin && <div className="artist-edit-actions"><Button data-ui-plain className="primary-button" type="button" onClick={() => { setSaved(false); setEditing(true) }}>Редактировать исполнителя</Button></div>}
    {editing && session?.isSuperAdmin && <ArtistFormDialog artist={state.data} open onClose={() => setEditing(false)} session={session} onCreated={() => { setEditing(false); setSaved(true); state.retry() }} />}
    {saved && <p role="status">Изменения исполнителя сохранены.</p>}
    {authError && <p className="form-error" role="alert">{authError}</p>}
    <section className="library-section" aria-labelledby="artist-songs-heading"><div className="section-heading"><h2 id="artist-songs-heading">Песни исполнителя <span className="artist-song-count">{state.data.songCount}</span></h2><Link href="/musics">Весь каталог</Link></div>
    <ApiState state={songs} empty={Boolean(songs.data) && !songs.data.items.length} emptyText="Песни исполнителя пока не добавлены." />
    <div className="catalog-list">{songs.data?.items.map((song) => <SongRow key={song.id} song={song} />)}</div>
    {songs.data && <Pagination offset={offset} nextOffset={songs.data.nextOffset} loading={songs.loading} />}</section></div></>}
  </main>
}
