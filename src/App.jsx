import { HeroUIProvider } from '@heroui/react'
import { Route, Routes, useNavigate } from 'react-router-dom'
import SiteHeader from './components/SiteHeader.jsx'
import SiteFooter from './components/SiteFooter.jsx'
import Home from './pages/Home.jsx'
import Catalog from './pages/Catalog.jsx'
import Artists from './pages/Artists.jsx'
import SongDetail from './pages/SongDetail.jsx'
import ArtistDetail from './pages/ArtistDetail.jsx'
import Editor from './pages/Editor.jsx'
import Account from './pages/Account.jsx'
import Search from './pages/Search.jsx'
import About from './pages/About.jsx'
import Feedback from './pages/Feedback.jsx'
import Legal from './pages/Legal.jsx'

export default function App() {
  const navigate = useNavigate()
  return (
    <HeroUIProvider navigate={navigate}>
      <SiteHeader />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/musics" element={<Catalog />} />
        <Route path="/artists" element={<Artists />} />
        <Route path="/song/:id" element={<SongDetail />} />
        <Route path="/artist/:id" element={<ArtistDetail />} />
        <Route path="/editor" element={<Editor />} />
        <Route path="/account" element={<Account />} />
        <Route path="/search" element={<Search />} />
        <Route path="/about" element={<About />} />
        <Route path="/feedback" element={<Feedback />} />
        <Route path="/rights" element={<Legal page="rights" />} />
        <Route path="/privacy" element={<Legal page="privacy" />} />
        <Route path="/terms" element={<Legal page="terms" />} />
      </Routes>
      <SiteFooter />
    </HeroUIProvider>
  )
}
