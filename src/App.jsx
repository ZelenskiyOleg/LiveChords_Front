import { useRouteHead } from './seo/usePageHead.js'
import { useMetrika } from './api/metrika.js'
import { HeroUIProvider, Link } from '@heroui/react'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import SiteHeader from './components/SiteHeader.jsx'
import SiteFooter from './components/SiteFooter.jsx'
import SongPlayback, { SongPlaybackConsumer } from './components/SongPlayback.jsx'
import Home from './pages/Home.jsx'
import Catalog from './pages/Catalog.jsx'
import Favorites from './pages/Favorites.jsx'
import Artists from './pages/Artists.jsx'
import SongDetail from './pages/SongDetail.jsx'
import AlbumDetail from './pages/AlbumDetail.jsx'
import ArtistDetail from './pages/ArtistDetail.jsx'
import Editor from './pages/Editor.jsx'
import Account from './pages/Account.jsx'
import Search from './pages/Search.jsx'
import About from './pages/About.jsx'
import Feedback from './pages/Feedback.jsx'
import Rights from './pages/Rights.jsx'
import Legal from './pages/Legal.jsx'

function SitePresence({ authLoading, csrfToken }) {
  useEffect(() => {
    if (authLoading) return
    const controller = new AbortController()
    let sending = false
    const send = () => fetch('/api/presence', {
      method: 'POST',
      credentials: 'same-origin',
      headers: csrfToken ? { 'X-CSRF-Token': csrfToken } : {},
      signal: controller.signal,
    })

    async function report() {
      if (sending || document.visibilityState !== 'visible') return
      sending = true
      try {
        const response = await send()
        if (response.status === 428 && !controller.signal.aborted && document.visibilityState === 'visible') {
          await send()
        }
      } catch {
        // При сетевом сбое следующий сигнал отправится по расписанию.
      } finally {
        sending = false
      }
    }

    void report()
    const interval = window.setInterval(report, 60_000)
    document.addEventListener('visibilitychange', report)
    return () => {
      controller.abort()
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', report)
    }
  }, [authLoading, csrfToken])
  return null
}

export default function App() {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()

  const page = pathname + search
  useRouteHead()
  useMetrika(page)
  const previousPage = useRef(page)

  useLayoutEffect(() => {
    if (previousPage.current === page) return
    previousPage.current = page
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [page])

  return (
    <HeroUIProvider navigate={navigate}>
      <SongPlayback>
        <SongPlaybackConsumer>
          {({ session, authLoading }) => <SitePresence authLoading={authLoading} csrfToken={session?.csrfToken} />}
        </SongPlaybackConsumer>
        <SiteHeader />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/musics" element={<Catalog />} />
          <Route path="/favorites" element={<Favorites />} />
          <Route path="/artists" element={<Artists />} />
          <Route path="/song/:id" element={<SongDetail />} />
          <Route path="/album/:id" element={<AlbumDetail />} />
          <Route path="/artist/:id" element={<ArtistDetail />} />
          <Route path="/editor" element={<Editor />} />
          <Route path="/account" element={<Account />} />
          <Route path="/search" element={<Search />} />
          <Route path="/about" element={<About />} />
          <Route path="/feedback" element={<Feedback />} />
          <Route path="/rights" element={<Rights />} />
          <Route path="/privacy" element={<Legal page="privacy" />} />
          <Route path="/terms" element={<Legal page="terms" />} />
          <Route path="*" element={<main className="page-container">
            <h1>Страница не найдена</h1>
            <Link href="/musics">Открыть каталог песен</Link>
          </main>} />
        </Routes>
        <SiteFooter />
      </SongPlayback>
    </HeroUIProvider>
  )
}
