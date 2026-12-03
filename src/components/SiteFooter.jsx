import { Link } from '@heroui/react'

const links = [
  { to: '/', label: 'Главная' },
  { to: '/musics', label: 'Каталог песен' },
  { to: '/artists', label: 'Исполнители' },
  { to: '/about', label: 'О проекте' },
  { to: '/rights', label: 'Правообладателям' },
  { to: '/privacy', label: 'Конфиденциальность' },
  { to: '/terms', label: 'Пользовательское соглашение' },
  { to: '/feedback', label: 'Обратная связь' },
]

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <Link className="brand" href="/">
          <span>Live</span>
          <b>Chords</b>
        </Link>
        <p>Песни, тексты и аккорды для музыкантов.</p>
        <nav>
          {links.map((link) => (
            <Link key={link.to} href={link.to}>
              {link.label}
            </Link>
          ))}
        </nav>
        <small>© 2026 LiveChords</small>
      </div>
    </footer>
  )
}
