import { Divider, Link } from '@heroui/react'
import StrokeText from './StrokeText.jsx'

const sections = [
  {
    label: 'Каталог',
    links: [
      { to: '/', label: 'Главная' },
      { to: '/musics', label: 'Каталог песен' },
      { to: '/artists', label: 'Исполнители' },
    ],
  },
  {
    label: 'LiveChords',
    links: [
      { to: '/about', label: 'О проекте' },
      { to: '/rights', label: 'Правообладателям' },
      { to: '/privacy', label: 'Конфиденциальность' },
      { to: '/terms', label: 'Пользовательское соглашение' },
    ],
  },
  {
    label: 'Поддержка',
    links: [{ to: '/feedback', label: 'Обратная связь' }],
  },
]

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-identity">
          <Link className="footer-brand" href="/" aria-label="LiveChords — главная">
            <StrokeText
              text="LiveChords"
              strokeColor="currentColor"
              accentFrom={4}
              accentColor="var(--sage)"
              strokeWidth={1.4}
              fontSize={58}
              fontWeight={800}
              letterSpacing={-2}
              trigger="visible-loop"
              fillMode="wipe"
              wipeFrom="left"
            />
          </Link>
          <p>Наша миссия — служить музыкантам и вокалистам прославления по всему миру, создавая инструменты, которые помогают им посвящать больше времени тому, что действительно важно.</p>
        </div>
        <div>
          <Divider className="footer-divider" />
          <nav className="footer-sections" aria-label="Разделы сайта">
            {sections.map(section => (
              <section key={section.label}>
                <h2>{section.label}</h2>
                <ul>
                  {section.links.map(link => (
                    <li key={link.to}><Link href={link.to}>{link.label}</Link></li>
                  ))}
                </ul>
              </section>
            ))}
          </nav>
        </div>
        <small>© 2026 LiveChords</small>
      </div>
    </footer>
  )
}
