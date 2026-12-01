import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search, UserRound } from 'lucide-react'
import usePublic from '../api/usePublic.js'
import { catalogPath } from '../api/public.js'
import useAuth from '../api/useAuth.js'

const menuLinks = [
  { to: '/musics', label: 'Каталог песен' },
  { to: '/artists', label: 'Исполнители' },
  { to: '/editor', label: 'Добавить песню' },
]

export default function SiteHeader() {
  const { session, loading, login } = useAuth()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const inputRef = useRef(null)
  const navigate = useNavigate()

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const needle = query.trim()
  const songState = usePublic(open && needle ? catalogPath("songs", { q: needle, limit: 5 }) : null, 250)
  const artistState = usePublic(open && needle ? catalogPath("artists", { q: needle, limit: 3 }) : null, 250)
  const matches = [
    ...(songState.data?.items ?? []).map((song) => ({ to: `/song/${song.id}`, title: song.title, note: song.artistName ?? "Исполнитель не указан" })),
    ...(artistState.data?.items ?? []).map((artist) => ({ to: `/artist/${artist.id}`, title: artist.name, note: "Исполнитель" })),
  ]

  const submit = (event) => {
    event.preventDefault()
    setOpen(false)
    navigate(`/search?q=${encodeURIComponent(query.trim())}`)
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" aria-label="LiveChords — главная" to="/">
          <span>Live</span>
          <b>Chords</b>
        </Link>

        <form className="global-search" role="search" onSubmit={submit}>
          <Search size={18} />
          <input
            ref={inputRef}
            placeholder="Песня, исполнитель или строка из текста"
            aria-label="Поиск песен, исполнителей и текстов"
            aria-expanded={Boolean(open && needle)}
            aria-controls="search-suggestions"
            name="q"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 120)}
          />
          <kbd>⌘ K</kbd>
          {open && needle && (
            <div className="search-suggestions" id="search-suggestions">
              {matches.length ? (
                matches.map((match) => (
                  <Link key={match.to} to={match.to} onMouseDown={() => setOpen(false)}>
                    {match.title} <span>{match.note}</span>
                  </Link>
                ))
              ) : (
                <span className="suggestion-empty">{songState.loading || artistState.loading ? 'Загрузка…' : songState.error || artistState.error ? 'Поиск недоступен. Повторите запрос.' : 'Ничего не найдено'}</span>
              )}
            </div>
          )}
        </form>

        <nav className="header-navigation" aria-label="Разделы сайта">
          {menuLinks.filter((link) => link.to !== '/editor' || session?.isSuperAdmin).map((link) => (
            <Link key={link.to} to={link.to}>
              {link.label}
            </Link>
          ))}
          {session ? (
            <Link className="header-account" to="/account" aria-label="Открыть профиль">
              <UserRound size={17} />
              <span>{session.displayName || session.email || 'Профиль'}</span>
            </Link>
          ) : (
            <button className="header-account" type="button" disabled={loading} onClick={() => login(`${window.location.pathname}${window.location.search}${window.location.hash}`)}>
              <UserRound size={17} /> Войти в аккаунт
            </button>
          )}
        </nav>
      </div>
    </header>
  )
}
