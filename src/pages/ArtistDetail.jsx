import { useState } from "react"
import usePublic from "../api/usePublic.js"
import { catalogPath } from "../api/public.js"
import ApiState, { Pagination } from "../components/ApiState.jsx"
import { Link, useParams } from "react-router-dom"
import { SongRow } from "../components/library.jsx"
import { artistPhotoUrl } from "../api/artists.js"
import ArtistPhoto from "../components/ArtistPhoto.jsx"
import "../styles/artist-detail.css"
import useAuth from "../api/useAuth.js"
import ArtistFormDialog from "../components/ArtistFormDialog.jsx"
export default function ArtistDetail() {
  const { id } = useParams()
  return <Artist key={id} id={id} />
}
function Artist({ id }) {
  const [offset, setOffset] = useState(0)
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
    {session?.isSuperAdmin && <div className="artist-edit-actions"><button className="primary-button" type="button" onClick={() => { setSaved(false); setEditing(true) }}>Редактировать исполнителя</button></div>}
    {editing && session?.isSuperAdmin && <ArtistFormDialog artist={state.data} open onClose={() => setEditing(false)} session={session} onCreated={() => { setEditing(false); setSaved(true); state.retry() }} />}
    {saved && <p role="status">Изменения исполнителя сохранены.</p>}
    {authError && <p className="form-error" role="alert">{authError}</p>}
    {[
      { key: 'mainPhotoUrls', title: 'Основные фотографии', className: 'artist-gallery-main' },
      { key: 'backgroundPhotoUrls', title: 'Фоновые фотографии', className: 'artist-gallery-background' },
    ].map(({ key, title, className }) => state.data[key]?.length > 0 && <section className="artist-gallery" key={key} aria-label={title}>
      <h2>{title}</h2><div className="artist-gallery-grid">{state.data[key].map((url, index) => <a key={`${url}-${index}`} href={artistPhotoUrl(url)} target="_blank" rel="noreferrer" aria-label={`${title}: открыть фото ${index + 1}`}><ArtistPhoto src={url} alt={`${state.data.name}, фото ${index + 1}`} className={className} /></a>)}</div>
    </section>)}
    <section className="library-section" aria-labelledby="artist-songs-heading"><div className="section-heading"><h2 id="artist-songs-heading">Песни исполнителя <span className="artist-song-count">{state.data.songCount}</span></h2><Link to="/musics">Весь каталог</Link></div>
    <ApiState state={songs} empty={Boolean(songs.data) && !songs.data.items.length} emptyText="Песни исполнителя пока не добавлены." />
    <div className="catalog-list">{songs.data?.items.map((song) => <SongRow key={song.id} song={song} />)}</div>
    {songs.data && <Pagination offset={offset} nextOffset={songs.data.nextOffset} onChange={setOffset} loading={songs.loading} />}</section></div></>}
  </main>
}
