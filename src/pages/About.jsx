import { Button, Card, Chip, Link } from '@heroui/react'
import { ArrowRight } from 'lucide-react'
import '../styles/about.css'

const products = [
  { name: 'LiveSetMusic', theme: 'setmusic', status: 'Бета', description: 'Сет-листы и планирование репетиций' },
  { name: 'LiveTracks', theme: 'tracks', status: 'В разработке', description: 'Работа с мультитреками' },
  { name: 'LiveStage', theme: 'stage', status: 'В разработке', description: 'Тексты песен и Библия на экране' },
]

export default function About() {
  return (
    <main className="about-page">
      <header className="about-banner">
        <h1>О проекте</h1>
        <p className="about-motto">Всё для вашего<br /><span>прославления</span></p>
        <p className="about-lead">LiveChords — библиотека песен<br /> и аккордов для команд прославления.</p>
      </header>

      <section className="about-story">
        <div className="about-laptop" aria-hidden="true" />
        <div className="about-copy">
          <h2>Зачем мы создали<br /> LiveChords</h2>
          <p>Мы — команда разработчиков, объединённая желанием служить. Мы хотим, чтобы у вас оставалось больше времени для главного.</p>
          <p>Находите песни, меняйте тональность и открывайте тексты с аккордами на репетиции или во время служения.</p>
          <Button as={Link} href="/musics" className="about-cta" color="primary" endContent={<ArrowRight aria-hidden="true" size={22} />}>
            Перейти в каталог
          </Button>
        </div>
      </section>

      <section className="about-ecosystem">
        <h2>Экосистема LIVE</h2>
        <p>Инструменты для музыкантов и медиакоманды</p>
        <div className="about-products">
          {products.map(({ name, theme, status, description }) => (
            <Card key={name} as="article" shadow="none" className={`about-product about-${theme}`}>
              <div className="about-title">
                <h3>{name}</h3>
                <Chip size="sm" className="about-status">{status}</Chip>
              </div>
              <p>{description}</p>
              <div className="about-preview" aria-hidden="true" />
            </Card>
          ))}
        </div>
      </section>
    </main>
  )
}
