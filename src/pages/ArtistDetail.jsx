import { usePageHead } from '../seo/usePageHead.js'
import { Button, Checkbox, Link, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader } from '@heroui/react'
import { useState } from "react"
import usePublic from "../api/usePublic.js"
import { catalogPath } from "../api/public.js"
import CatalogPagination from "../components/CatalogPagination.jsx"
import ApiState from "../components/ApiState.jsx"
import { pageSize, useCatalogPagination } from "../seo/pagination.js"
import { useNavigate, useParams } from "react-router-dom"
import { SongRow } from "../components/library.jsx"
import ArtistPhoto from "../components/ArtistPhoto.jsx"
import "../styles/artist-detail.css"
import useAuth from "../api/useAuth.js"
import { deleteArtist } from "../api/artists.js"
import ArtistFormDialog from "../components/ArtistFormDialog.jsx"
export default function ArtistDetail() {
  const { id } = useParams()
  return <Artist key={id} id={id} />
}
function Artist({ id }) {
  const { offset } = useCatalogPagination()
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [saved, setSaved] = useState(false)
  const { session, error: authError } = useAuth()
  const state = usePublic(`/api/artists/${encodeURIComponent(id)}`)
  const songs = usePublic(state.data ? catalogPath(`artists/${encodeURIComponent(id)}/songs`, { offset }) : null)
  usePageHead('artist', state.data, songs.data)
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
    {session?.isSuperAdmin && <div className="artist-edit-actions"><Button data-ui-plain className="primary-button" type="button" onClick={() => { setSaved(false); setEditing(true) }}>Редактировать исполнителя</Button><Button color="danger" variant="flat" onPress={() => setConfirming(true)}>Удалить исполнителя</Button></div>}
    {editing && session?.isSuperAdmin && <ArtistFormDialog artist={state.data} open onClose={() => setEditing(false)} session={session} onCreated={() => { setEditing(false); setSaved(true); state.retry() }} />}
    {confirming && session?.isSuperAdmin && <DeleteArtistDialog artist={state.data} csrfToken={session.csrfToken} onClose={() => setConfirming(false)} />}
    {saved && <p role="status">Изменения исполнителя сохранены.</p>}
    {authError && <p className="form-error" role="alert">{authError}</p>}
    <section className="library-section" aria-labelledby="artist-songs-heading"><div className="section-heading"><h2 id="artist-songs-heading">Песни исполнителя <span className="artist-song-count">{state.data.songCount}</span></h2><Link href="/musics">Весь каталог</Link></div>
    <ApiState state={songs} empty={Boolean(songs.data) && !songs.data.items.length} emptyText="Песни исполнителя пока не добавлены." />
    <div className="catalog-list">{songs.data?.items.map((song) => <SongRow key={song.id} song={song} songs={songs.data.items} />)}</div>
    {songs.data && <CatalogPagination resource={`artists/${encodeURIComponent(id)}/songs`} total={Math.ceil(state.data.songCount / pageSize)} offset={offset} nextOffset={songs.data.nextOffset} loading={songs.loading} />}</section></div></>}
  </main>
}

function DeleteArtistDialog({ artist, csrfToken, onClose }) {
  const navigate = useNavigate()
  const [deleteSongs, setDeleteSongs] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  async function confirm() {
    setDeleting(true)
    setError('')
    try {
      await deleteArtist(artist.id, deleteSongs, csrfToken)
      navigate('/artists', { replace: true })
    } catch (error) {
      setError(error instanceof TypeError ? 'Не удалось связаться с сервером. Проверьте каталог перед повторной попыткой.' : error.message)
      setDeleting(false)
    }
  }

  return <Modal isOpen onClose={onClose} isDismissable={!deleting} isKeyboardDismissDisabled={deleting} hideCloseButton={deleting}>
    <ModalContent>
      <ModalHeader>Удалить исполнителя?</ModalHeader>
      <ModalBody>
        <p>Карточка «{artist.name}» и альбомы исполнителя будут удалены.</p>
        <Checkbox isSelected={deleteSongs} onValueChange={setDeleteSongs} isDisabled={deleting}>Удалить также все песни исполнителя</Checkbox>
        <p>{deleteSongs ? 'Все песни исполнителя будут удалены из каталога.' : 'Песни останутся в каталоге без исполнителя.'}</p>
        {error && <p className="form-error" role="alert">{error}</p>}
      </ModalBody>
      <ModalFooter>
        <Button variant="light" onPress={onClose} isDisabled={deleting}>Отмена</Button>
        <Button color="danger" onPress={confirm} isLoading={deleting} isDisabled={deleting || !csrfToken}>Удалить</Button>
      </ModalFooter>
    </ModalContent>
  </Modal>
}
