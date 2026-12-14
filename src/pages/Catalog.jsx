import { useState } from "react"
import usePublic from "../api/usePublic.js"
import { catalogPath } from "../api/public.js"
import ApiState, { Pagination } from "../components/ApiState.jsx"
import { useCatalogPagination } from "../seo/pagination.js"
import { CatalogViewSwitch, SongCard, SongRow } from "../components/library.jsx"
export default function Catalog() {
  const { offset } = useCatalogPagination()
  const [view, setView] = useState("list")
  const state = usePublic(catalogPath("songs", { offset }))
  const songs = state.data?.items ?? []
  return <main className={view === "list" ? "page-container catalog-page song-catalog-list" : "page-container catalog-page"}>
    <div className="page-title-row"><div><h1>Каталог песен</h1><p>Песни для музыкантов и команд</p></div></div>
    <CatalogViewSwitch view={view} onChange={setView} />
    <ApiState state={state} empty={Boolean(state.data) && !songs.length} />
    <div className={view === "list" ? "catalog-list" : "catalog-grid"}>{songs.map((song) => view === "list" ? <SongRow key={song.id} song={song} /> : <SongCard key={song.id} song={song} />)}</div>
    {state.data && <Pagination offset={offset} nextOffset={state.data.nextOffset} loading={state.loading} />}
  </main>
}
