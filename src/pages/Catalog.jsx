import { Button } from '@heroui/react'
import { useState } from "react"
import usePublic from "../api/usePublic.js"
import { catalogPath } from "../api/public.js"
import ApiState, { Pagination } from "../components/ApiState.jsx"
import { SongCard, SongRow } from "../components/library.jsx"
export default function Catalog() {
  const [offset, setOffset] = useState(0)
  const [view, setView] = useState("list")
  const state = usePublic(catalogPath("songs", { offset }))
  const songs = state.data?.items ?? []
  return <main className="page-container catalog-page">
    <div className="page-title-row"><div><h1>Каталог песен</h1><p>Песни для музыкантов и команд</p></div></div>
    <div className="catalog-tools"><div className="view-switch"><Button data-ui-plain type="button" className={view === "list" ? "active" : ""} onClick={() => setView("list")}>Список</Button><Button data-ui-plain type="button" className={view === "grid" ? "active" : ""} onClick={() => setView("grid")}>Сетка</Button></div></div>
    <ApiState state={state} empty={Boolean(state.data) && !songs.length} />
    <div className={view === "list" ? "catalog-list" : "catalog-grid"}>{songs.map((song) => view === "list" ? <SongRow key={song.id} song={song} /> : <SongCard key={song.id} song={song} />)}</div>
    {state.data && <Pagination offset={offset} nextOffset={state.data.nextOffset} onChange={setOffset} loading={state.loading} />}
  </main>
}
