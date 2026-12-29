import { Alert, Button, Link, Spinner } from '@heroui/react'
import { Star } from 'lucide-react'
import { useEffect, useState } from 'react'
import { favoritesPageSize, getFavorites, setSongFavorite } from '../api/favorites.js'
import { lastPage } from '../api/catalogPages.js'
import PageNumbers from '../components/PageNumbers.jsx'
import useAuth from '../api/useAuth.js'
import ApiState from '../components/ApiState.jsx'
import { CatalogViewSwitch, SongCard, SongRow } from '../components/library.jsx'

const favoritesPath = '/favorites'

function countPages(signal) {
  return lastPage(2, async page => {
    signal.throwIfAborted()
    const result = await getFavorites((page - 1) * favoritesPageSize, 1)
    return result.items.length > 0
  })
}

function LoginNotice({ login, expired = false }) {
  return (
    <Alert color="default" variant="flat"
      description={expired ? 'Сессия истекла. Войдите снова, чтобы открыть избранное.' : 'Войдите через Live ID, чтобы открыть избранное.'}
      endContent={<Button variant="flat" onPress={() => login(favoritesPath)}>Войти</Button>} />
  )
}

function FavoritesList({ session, login }) {
  const [view, setView] = useState('list')
  const [items, setItems] = useState([])
  const [nextOffset, setNextOffset] = useState(null)
  const [page, setPage] = useState({ offset: 0 })
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [removeError, setRemoveError] = useState(null)
  const [removingId, setRemovingId] = useState(null)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const result = await getFavorites(page.offset)
        if (!active) return
        setItems(result.items)
        setNextOffset(result.nextOffset)
      } catch (error) {
        if (active) setListError(error)
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [page])

  function loadPage(offset) {
    setListError(null)
    setItems([])
    setLoading(true)
    setPage({ offset })
  }

  async function remove(songId) {
    setRemovingId(songId)
    setRemoveError(null)
    try {
      await setSongFavorite(songId, false, session)
      setRevision(value => value + 1)
      // После удаления серверные смещения меняются.
      loadPage(0)
    } catch (error) {
      setRemoveError(error)
    } finally {
      setRemovingId(null)
    }
  }

  if (listError?.status === 401 || removeError?.status === 401) {
    return <LoginNotice login={login} expired />
  }

  const isList = view === 'list'
  const Song = isList ? SongRow : SongCard

  return <>
    {items.length > 0 && <CatalogViewSwitch view={view} onChange={setView} />}
    {removeError && <Alert color="danger" description={removeError.message}
      endContent={removeError.status === 403 && <Button variant="light" onPress={() => login(favoritesPath)}>Войти</Button>} />}
    {items.length > 0 && <ul className={isList ? 'catalog-list' : 'catalog-grid'} role="list">
      {items.map(song => <li className="relative min-w-0" key={song.id}>
        <Song song={song} songs={items} />
        <Button isIconOnly variant="light" radius="full" color="warning" type="button"
          className={isList ? 'absolute end-0 top-1/2 -translate-y-1/2' : 'absolute end-2 top-2 bg-background shadow-sm'}
          aria-label={`Убрать «${song.title}» из избранного`} title="Убрать из избранного"
          isLoading={removingId === song.id} isDisabled={loading || removingId !== null || listError?.status === 403}
          onPress={() => remove(song.id)}>
          <Star size={20} aria-hidden="true" fill="currentColor" />
        </Button>
      </li>)}
    </ul>}
    {listError && <ApiState state={{ error: listError, retry: () => loadPage(page.offset) }} />}
    {loading && !items.length && <Spinner label="Загрузка избранного…" size="sm" />}
    {!loading && !listError && !items.length && <p role="status">Добавляйте песни в избранное звёздочкой на странице песни.</p>}
    <PageNumbers key={revision} label="Страницы избранного" page={page.offset / favoritesPageSize + 1}
      hasNext={!loading && !listError && nextOffset != null} loadTotal={countPages} disabled={loading || removingId !== null}
      onChange={value => {
        loadPage((value - 1) * favoritesPageSize)
        window.scrollTo({ top: 0, behavior: 'instant' })
      }} />
  </>
}

export default function Favorites() {
  const { session, loading, error, login, refresh } = useAuth()

  return <main className="page-container catalog-page">
    <section className="favorites-catalog" aria-labelledby="favorites-title">
      <div className="page-title-row">
        <h1 id="favorites-title">Избранное</h1>
        <Link href="/musics">Все песни</Link>
      </div>
      {loading && <Spinner label="Проверка сессии…" size="sm" />}
      {error && <ApiState state={{ error: { message: error }, retry: () => refresh() }} />}
      {!loading && !error && (session
        ? <FavoritesList key={session.profileId} session={session} login={login} />
        : <LoginNotice login={login} />)}
    </section>
  </main>
}
