import { useEffect, useState } from 'react'
import { Button, Pagination, Tab, Tabs } from '@heroui/react'
import { ChevronLeft, ChevronRight, Music2, Users } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import usePublic from '../api/usePublic.js'
import { catalogPath } from '../api/public.js'
import { countSearchResults } from '../api/catalogPages.js'
import { pageSize } from '../seo/pagination.js'
import ApiState, { Pagination as PageArrows } from '../components/ApiState.jsx'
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
  return { page, offset, state, total, goTo, hasResults: first.data?.items.length > 0 }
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
  const { state, page, total, offset, goTo } = list
  const items = state.data?.items ?? []
  const pages = Math.ceil(total / pageSize)
  return <>
    <ApiState state={state} empty={!items.length} emptyText={artists ? 'Исполнители не найдены.' : 'Песни не найдены.'} />
    {artists
      ? <div className="search-artists">{items.map(artist => <ArtistCard compact key={artist.id} artist={artist} />)}</div>
      : <div className="catalog-list">{items.map(song => <SongRow key={song.id} song={song} songs={items} />)}</div>}
    {pages > 1 && pages >= page
      ? <Pagination aria-label={artists ? 'Страницы исполнителей' : 'Страницы песен'}
          className="search-pager" page={page} total={pages} onChange={goTo} isDisabled={state.loading}
          showControls boundaries={2} siblings={1} disableAnimation renderItem={pageItem} />
      : (page > 1 || state.data?.nextOffset != null) && <PageArrows hidePageLabel offset={offset}
          nextOffset={state.data?.nextOffset} loading={state.loading} onChange={value => goTo(value / pageSize + 1)} />}
  </>
}

function pageItem({ key, value, page, activePage, total, isActive, onPress }) {
  if (value === 'dots') return <li key={key} aria-hidden="true" className="search-gap">…</li>
  // HeroUI includes a sixth number at the edges. Keep five before the gap.
  if (total > 9 && ((activePage <= 4 && value === 6) || (activePage >= total - 3 && value === total - 5))) return null
  const prev = value === 'prev'
  const next = value === 'next'
  return <li key={key}>
    <Button isIconOnly size="sm" radius="sm" variant={isActive ? 'solid' : 'light'} color={isActive ? 'primary' : 'default'}
      aria-label={prev ? 'Предыдущая страница' : next ? 'Следующая страница' : `Страница ${page}`}
      aria-current={isActive ? 'page' : undefined} isDisabled={page < 1 || page > total} onPress={onPress}>
      {prev ? <ChevronLeft size={17} /> : next ? <ChevronRight size={17} /> : value}
    </Button>
  </li>
}
