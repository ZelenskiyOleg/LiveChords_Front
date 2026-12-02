import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ChevronDown, CircleHelp, Menu, Search, UserRound, X } from 'lucide-react'
import usePublic from '../api/usePublic.js'
import { catalogPath } from '../api/public.js'
import useAuth from '../api/useAuth.js'
import '../styles/site-header.css'

const menuGroups = [
  { label: 'Песни', links: [
    { to: '/musics', label: 'Каталог песен' },
    { to: '/artists', label: 'Исполнители' },
  ] },
  { label: 'Ещё', links: [
    { to: '/about', label: 'О проекте' },
    { to: '/feedback', label: 'Обратная связь' },
    { to: '/rights', label: 'Правообладателям' },
    { to: '/privacy', label: 'Конфиденциальность' },
    { to: '/terms', label: 'Условия использования' },
  ] },
]

export default function SiteHeader() {
  const { session, loading, login } = useAuth()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [activeMenu, setActiveMenu] = useState(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const headerRef = useRef(null)
  const searchButtonRef = useRef(null)
  const inputRef = useRef(null)
  const navigate = useNavigate()
  const location = useLocation()
  const [previousLocation, setPreviousLocation] = useState(location)

  if (previousLocation !== location) {
    setPreviousLocation(location)
    setActiveMenu(null)
    setMobileOpen(false)
    setSearchOpen(false)
    setOpen(false)
  }

  useEffect(() => {
    if (!searchOpen) return
    const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 280
    const timer = setTimeout(() => inputRef.current?.focus(), delay)
    return () => clearTimeout(timer)
  }, [searchOpen])

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen(true)
        inputRef.current?.focus()
      }
      if (event.key === 'Escape') {
        const trigger = headerRef.current?.querySelector(`[data-menu-trigger="${activeMenu}"]`)
        setActiveMenu(null)
        setMobileOpen(false)
        setSearchOpen(false)
        setOpen(false)
        if (searchOpen) searchButtonRef.current?.focus()
        else if (mobileOpen) headerRef.current?.querySelector('.liveset-mobile-toggle')?.focus()
        else trigger?.focus()
      }
    }
    const onPointerDown = (event) => {
      if (!headerRef.current?.contains(event.target)) {
        setActiveMenu(null)
        setMobileOpen(false)
        setSearchOpen(false)
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [activeMenu, mobileOpen, searchOpen])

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
    <header className="site-header liveset-header" ref={headerRef}>
      <div className="liveset-header-inner">
        <button className="liveset-mobile-toggle" type="button" aria-label={mobileOpen ? 'Закрыть меню' : 'Открыть меню'} aria-expanded={mobileOpen} aria-controls="liveset-navigation" onClick={() => { setMobileOpen(!mobileOpen); setSearchOpen(false) }}>
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
        <Link className="liveset-brand" aria-label="LiveChords — главная" to="/">
          <span>Live</span><span className="liveset-brand-accent">Chords</span>
        </Link>

        <nav id="liveset-navigation" className={`liveset-navigation${mobileOpen ? ' is-open' : ''}`} aria-label="Разделы сайта">
          {menuGroups.map((group, index) => (
            <div className="liveset-menu-group" key={group.label}
              onMouseEnter={() => { if (window.matchMedia('(hover: hover)').matches) setActiveMenu(index) }}
              onMouseLeave={() => { if (window.matchMedia('(hover: hover)').matches) setActiveMenu(null) }}
              onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setActiveMenu(null) }}>
              <button type="button" data-menu-trigger={index} aria-expanded={activeMenu === index} aria-controls={`liveset-submenu-${index}`} onClick={() => setActiveMenu(activeMenu === index ? null : index)} onKeyDown={event => {
                if (event.key === 'ArrowDown') { event.preventDefault(); setActiveMenu(index); requestAnimationFrame(() => document.getElementById(`liveset-submenu-${index}`)?.querySelector('a')?.focus()) }
              }}>
                {group.label}<ChevronDown size={12} fill="currentColor" />
              </button>
              <ul id={`liveset-submenu-${index}`} className={`liveset-submenu${activeMenu === index ? ' is-open' : ''}`} aria-hidden={activeMenu !== index} inert={activeMenu !== index}>
                {group.links.map(link => <li key={link.to}><Link to={link.to}>{link.label}</Link></li>)}
              </ul>
            </div>
          ))}
          {session?.isSuperAdmin && <Link className="liveset-nav-link" to="/editor">Добавить песню</Link>}
        </nav>

        <div className="liveset-header-actions">
          {session ? (
            <Link className="liveset-account" to="/account" aria-label="Открыть профиль"><UserRound size={18} /><span>{session.displayName || session.email || 'Профиль'}</span></Link>
          ) : (
            <button className="liveset-account" type="button" aria-label="Войти в аккаунт" disabled={loading} onClick={() => login(`${window.location.pathname}${window.location.search}${window.location.hash}`)}><UserRound size={18} /><span>Войти</span></button>
          )}
          <Link className="liveset-help" to="/feedback"><CircleHelp size={18} /><span>Помощь</span></Link>
          <button ref={searchButtonRef} className="liveset-search-toggle" type="button" aria-label={searchOpen ? 'Закрыть поиск' : 'Открыть поиск'} aria-expanded={searchOpen} aria-controls="liveset-search" onClick={() => { setSearchOpen(!searchOpen); setMobileOpen(false); setActiveMenu(null) }}>{searchOpen ? <X size={23} /> : <Search size={23} />}</button>
        </div>
      </div>
        <div className={`liveset-search-panel${searchOpen ? ' is-open' : ''}`} id="liveset-search" aria-hidden={!searchOpen} inert={!searchOpen} onTransitionEnd={event => {
          if (searchOpen && event.target === event.currentTarget && event.propertyName === 'opacity') inputRef.current?.focus()
        }}>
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

        </div>
    </header>
  )
}
