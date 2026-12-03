import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button, Dropdown, DropdownTrigger, DropdownMenu, DropdownItem, Input, Kbd, Link, Listbox, ListboxItem, Navbar } from '@heroui/react'
import { flushSync } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronDown, CircleHelp, Menu, Moon, Search, Sun, UserRound, X } from 'lucide-react'
import usePublic from '../api/usePublic.js'
import { catalogPath } from '../api/public.js'
import useAuth from '../api/useAuth.js'
import '../styles/site-header.css'

const themeKey = 'livechords.theme'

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
  const [darkTheme, setDarkTheme] = useState(() => {
    try { return localStorage.getItem(themeKey) === 'dark' } catch { return false }
  })
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [activeMenu, setActiveMenu] = useState(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const headerRef = useRef(null)
  const menuPopoverRef = useRef(null)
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

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', darkTheme)
    document.documentElement.classList.toggle('light', !darkTheme)
    try { localStorage.setItem(themeKey, darkTheme ? 'dark' : 'light') } catch { /* Хранилище может быть недоступно. */ }
  }, [darkTheme])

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
      if (event.key === 'Escape' && activeMenu === null && (mobileOpen || searchOpen)) {
        event.preventDefault()
        event.stopPropagation()
        setActiveMenu(null)
        setMobileOpen(false)
        setSearchOpen(false)
        setOpen(false)
        if (searchOpen) searchButtonRef.current?.focus()
        else if (mobileOpen) headerRef.current?.querySelector('.liveset-mobile-toggle')?.focus()
      }
    }
    const onPointerDown = (event) => {
      if (!headerRef.current?.contains(event.target) && !menuPopoverRef.current?.contains(event.target)) {
        setActiveMenu(null)
        setMobileOpen(false)
        setSearchOpen(false)
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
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

  const toggleTheme = () => {
    const update = () => setDarkTheme(current => !current)

    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      update()
      return
    }

    document.startViewTransition(() => flushSync(update))
  }

  const submit = (event) => {
    event.preventDefault()
    setOpen(false)
    navigate(`/search?q=${encodeURIComponent(query.trim())}`)
  }

  return (
    <Navbar
      ref={headerRef}
      className="site-header liveset-header"
      classNames={{ wrapper: 'liveset-header-inner' }}
      aria-label="Шапка сайта"
      height="var(--liveset-header-height)"
      isBlurred={false}
      maxWidth="full"
      shouldHideOnScroll
    >
        <Button className="liveset-mobile-toggle" variant="light" isIconOnly aria-label={mobileOpen ? 'Закрыть меню' : 'Открыть меню'} aria-expanded={mobileOpen} aria-controls="liveset-navigation" onPress={() => { setMobileOpen(!mobileOpen); setSearchOpen(false) }}>
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </Button>
        <Link className="liveset-brand" aria-label="LiveChords — главная" href="/">
          <span>Live</span><span className="liveset-brand-accent">Chords</span>
        </Link>

        <nav id="liveset-navigation" className={`liveset-navigation${mobileOpen ? ' is-open' : ''}`} aria-label="Разделы сайта">
          {menuGroups.map((group, index) => (
            <div className="liveset-menu-group" key={group.label}>
              <Dropdown
                isOpen={activeMenu === index}
                onOpenChange={isOpen => setActiveMenu(current => isOpen ? index : current === index ? null : current)}
                placement="bottom-start"
                offset={0}
                classNames={{ content: 'liveset-songs-dropdown' }}
              >
                <DropdownTrigger>
                  <Button variant="light">
                    {group.label}<ChevronDown size={12} fill="currentColor" aria-hidden="true" />
                  </Button>
                </DropdownTrigger>
                <DropdownMenu ref={menuPopoverRef} aria-label={group.label}>
                  {group.links.map(link => <DropdownItem key={link.to} href={link.to}>{link.label}</DropdownItem>)}
                </DropdownMenu>
              </Dropdown>
            </div>
          ))}
          {session?.isSuperAdmin && <Link className="liveset-nav-link" href="/editor">Добавить песню</Link>}
        </nav>

        <div className="liveset-header-actions">
          {session ? (
            <Link className="liveset-account" href="/account" aria-label="Открыть профиль"><UserRound size={18} /><span>{session.displayName || session.email || 'Профиль'}</span></Link>
          ) : (
            <Button className="liveset-account" variant="light" aria-label="Войти в аккаунт" isDisabled={loading} onPress={() => login(`${window.location.pathname}${window.location.search}${window.location.hash}`)}><UserRound size={18} /><span>Войти</span></Button>
          )}
          <Link className="liveset-help" href="/feedback"><CircleHelp size={18} /><span>Помощь</span></Link>
          <Button ref={searchButtonRef} className="liveset-search-toggle" variant="light" isIconOnly aria-label={searchOpen ? 'Закрыть поиск' : 'Открыть поиск'} aria-expanded={searchOpen} aria-controls="liveset-search" onPress={() => { setSearchOpen(!searchOpen); setMobileOpen(false); setActiveMenu(null) }}>{searchOpen ? <X size={23} /> : <Search size={23} />}</Button>
          <Button
            className="liveset-theme-toggle"
            variant="light"
            isIconOnly
            aria-label={darkTheme ? 'Включить светлую тему' : 'Включить тёмную тему'}
            onPress={toggleTheme}
          >
            {darkTheme ? <Sun size={21} aria-hidden="true" /> : <Moon size={21} aria-hidden="true" />}
          </Button>
        </div>
        <div className={`liveset-search-panel${searchOpen ? ' is-open' : ''}`} id="liveset-search" aria-hidden={!searchOpen} inert={!searchOpen} onTransitionEnd={event => {
          if (searchOpen && event.target === event.currentTarget && event.propertyName === 'opacity') inputRef.current?.focus()
        }}>
        <form className="global-search" role="search" onSubmit={submit} onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
        }}>
          <Search size={18} aria-hidden="true" />
          <Input
            ref={inputRef}
            name="q"
            aria-label="Поиск песен, исполнителей и текстов"
            placeholder="Песня, исполнитель или строка из текста"
            value={query}
            onValueChange={value => { setQuery(value); setOpen(true) }}
            onFocus={() => setOpen(true)}
            classNames={{ base: 'header-search-field', inputWrapper: 'catalog-search-frame' }}
          />
          <Kbd>⌘ K</Kbd>
          {open && needle && (
            matches.length ? (
              <Listbox id="search-suggestions" className="search-suggestions" aria-label="Подсказки поиска">
                {matches.map(match => (
                  <ListboxItem key={match.to} href={match.to} textValue={match.title}>
                    {match.title} <span>{match.note}</span>
                  </ListboxItem>
                ))}
              </Listbox>
            ) : (
              <div className="search-suggestions" role="status">
                <span className="suggestion-empty">{songState.loading || artistState.loading ? 'Загрузка…' : songState.error || artistState.error ? 'Поиск недоступен. Повторите запрос.' : 'Ничего не найдено'}</span>
              </div>
            )
          )}
        </form>

        </div>
    </Navbar>
  )
}
