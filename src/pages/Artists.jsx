import { usePageHead } from '../seo/usePageHead.js'
import { Button, Link } from '@heroui/react'
import { useState } from "react"
import usePublic from "../api/usePublic.js"
import { catalogPath } from "../api/public.js"
import ArtistFormDialog from "../components/ArtistFormDialog.jsx"
import useAuth from "../api/useAuth.js"
import ApiState from "../components/ApiState.jsx"
import CatalogPagination from "../components/CatalogPagination.jsx"
import { useCatalogPagination } from "../seo/pagination.js"
import { ArtistCard } from "../components/library.jsx"

export default function Artists() {
  const { offset, resetPage } = useCatalogPagination()
  const [open, setOpen] = useState(false)
  const [created, setCreated] = useState(null)
  const state = usePublic(catalogPath("artists", { offset }))
  usePageHead(null, null, state.data)
  const { session, loading: authLoading, error: authError } = useAuth()
  const artists = state.data?.items ?? []
  const canManage = Boolean(session?.canPrepare)

  function onCreated(artist) {
    setOpen(false)
    setCreated(artist)
    if (offset > 0) resetPage()
    state.retry()
  }

  return (
    <main className="page-container catalog-page">
      <div className="page-title-row">
        <div>
          <h1>Исполнители</h1>
          <p>Авторы и команды LiveChords</p>
        </div>
        {canManage && <Button data-ui-plain className="primary-button" type="button" onClick={() => { setCreated(null); setOpen(true) }}>Добавить исполнителя</Button>}
      </div>

      {canManage && <ArtistFormDialog open={open} onClose={() => setOpen(false)} onCreated={onCreated} session={session} />}
      {created && <p role="status">Исполнитель «{created.name}» создан. <Link href={`/artist/${created.id}`}>Открыть карточку исполнителя</Link></p>}

      {authError && !authLoading && <p className="form-error" role="alert">{authError}</p>}
      <ApiState state={state} empty={Boolean(state.data) && !artists.length} emptyText="Исполнители пока не добавлены." />
      <div className="artist-catalog">{artists.map((artist) => <ArtistCard key={artist.id} artist={artist} />)}</div>
      {state.data && <CatalogPagination resource="artists" offset={offset} nextOffset={state.data.nextOffset} loading={state.loading} />}
    </main>
  )
}
