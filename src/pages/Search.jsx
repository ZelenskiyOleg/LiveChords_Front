import { useEffect, useState } from 'react'
import { Tab, Tabs } from '@heroui/react'
import { Music2, Users } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import usePublic from '../api/usePublic.js'
import { catalogPath } from '../api/public.js'
import { countSearchResults } from '../api/catalogPages.js'
import { pageSize } from '../seo/pagination.js'
import PageNumbers from '../components/PageNumbers.jsx'
import ApiState from '../components/ApiState.jsx'
import { SongRow, ArtistCard } from '../components/library.jsx'
import '../styles/search.css'

export default function Search() {
  const [params] = useSearchParams()
  const q = (params.get('q') ?? '').trim()
  return <main className="page-container catalog-page search-page">
    <div className="page-title-row"><div>
      <h1>Результаты поиска</h1>
      <p>{q ? `По запросу «${q}»` : 'Введите название песни, исполнителя или строку из текста в поиске.'}</p>
    </div></div>
    {q && <Results key={q} q={q} />}
  </main>
}

function useSearchList(resource, q) {
  const [page, setPage] = useState(1)
  const [count, setCount] = useState(null)
  const offset = (page - 1) * pageSize
  // Keep the first response while paging so counts are calculated once per query.
  const first = usePublic(catalogPath(resource, { q, limit: pageSize }))
  const other = usePublic(page > 1 ? catalogPath(resource, { q, limit: pageSize, offset }) : null)
  const state = page === 1 ? first : other
  const known = first.data?.nextOffset == null ? first.data?.items.length : first.data.total ?? first.data.totalCount
  const needsCount = Boolean(first.data && known == null)
  useEffect(() => {
    if (!needsCount) return
    const controller = new AbortController()
    countSearchResults(resource, q, controller.signal).then(
      total => { if (!controller.signal.aborted) setCount(total) },
      () => { /* Keep previous/next navigation available if counting fails. */ },
    )
    return () => controller.abort()
  }, [resource, q, needsCount])

  function goTo(next) {
    if (next === page) return
    setPage(next)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  const total = state.data?.items.length && state.data.nextOffset == null
    ? offset + state.data.items.length : known ?? count
  return { page, state, total, goTo, hasResults: first.data?.items.length > 0 }
}

function Results({ q }) {
  const artists = useSearchList('artists', q)
  const songs = useSearchList('songs', q)
  const [selected, setSelected] = useState(null)
  const onlySongs = artists.total === 0 && songs.hasResults
  const active = selected ?? (onlySongs ? 'songs' : 'artists')
  return <Tabs aria-label="Результаты поиска" variant="underlined" color="primary"
    selectedKey={active} onSelectionChange={setSelected} disableAnimation
    classNames={{ base: 'search-tabs', tabList: 'search-tab-list', tab: 'search-tab', cursor: 'search-cursor', panel: 'search-panel' }}>
    <Tab key="artists" title={<Title icon={Users} label="Исполнители" total={artists.total} />}>
      <List list={artists} artists />
    </Tab>
    <Tab key="songs" title={<Title icon={Music2} label="Песни" total={songs.total} />}>
      <List list={songs} />
    </Tab>
  </Tabs>
}

function Title({ icon: Icon, label, total }) {
  return <span className="search-label"><Icon size={18} aria-hidden="true" />{label}
    {total != null && <span className="search-count">{total}</span>}
  </span>
}

function List({ list, artists = false }) {
  const { state, page, total, goTo } = list
  const items = state.data?.items ?? []
  const pages = Math.ceil(total / pageSize)
  return <>
    <ApiState state={state} empty={!items.length} emptyText={artists ? 'Исполнители не найдены.' : 'Песни не найдены.'} />
    {artists
      ? <div className="search-artists">{items.map(artist => <ArtistCard compact key={artist.id} artist={artist} />)}</div>
      : <div className="catalog-list">{items.map(song => <SongRow key={song.id} song={song} songs={items} />)}</div>}
    <PageNumbers label={artists ? 'Страницы исполнителей' : 'Страницы песен'}
      page={page} total={pages} hasNext={state.data && state.data.nextOffset != null}
      disabled={state.loading} onChange={goTo} />
  </>
}
