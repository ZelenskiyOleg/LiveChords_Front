import { useLocation } from 'react-router-dom'
import { Fragment, useEffect } from 'react'
import { Chip, Link } from '@heroui/react'
import FeaturesCards from '../components/ui/feature-shader-cards'
import chords from '../assets/aboutChords.svg'
import setMusic from '../assets/aboutSetMusic.svg'
import tracks from '../assets/aboutTracks.svg'
import stage from '../assets/aboutStage.svg'

const products = [
  {
    id: 'Chords',
    title: 'Библиотека песен и аккордов',
    description: 'Находите песни для прославления, открывайте новых исполнителей и знакомьтесь с их альбомами. Подберите удобную тональность для вокалистов или скройте аккорды, чтобы оставить перед глазами только текст.',
    image: chords,
    alt: 'Каталог и аккорды песен «Орлы», «Бог живой» и «Держу»',
  },
  {
    id: 'SetMusic',
    status: 'Бета',
    title: 'Сет-листы и планирование прославления',
    description: 'Собирайте песни из LiveChords в сет-листы, делитесь ими с командой и планируйте репетиции и выступления. Встроенные метроном и тюнер помогут подготовиться к репетиции.',
    image: setMusic,
    alt: 'LiveSetMusic на двух телефонах',
  },
  {
    id: 'Tracks',
    status: 'В разработке',
    title: 'Многодорожечное воспроизведение',
    description: 'В LiveTracks можно будет запускать мультитреки и управлять отдельными дорожками на репетициях и служениях. Мы планируем добавить библиотеку мультитреков и плейлисты для прославления.',
    image: tracks,
    alt: 'Синхронное воспроизведение четырёх звуковых дорожек',
  },
  {
    id: 'Stage',
    status: 'В разработке',
    title: 'Презентация и Библия',
    description: 'LiveStage поможет медиакоманде выводить на экран тексты песен, стихи из Библии, слайды и фоновые видео. Оператор сможет менять оформление и следить за текущим слайдом.',
    image: stage,
    alt: 'Слайды песни «Свет на пути» с выделением текущей строки',
  },
]

export default function About() {
  const { hash, key } = useLocation()

  useEffect(() => {
    const id = hash.slice(1)
    if (products.some(product => product.id === id)) {
      document.getElementById(id)?.scrollIntoView()
    }
  }, [hash, key])

  return (
    <main className="page-container">
      {products.map(({ id, title, description, image, alt, status }, index) => {
        const Heading = index === 0 ? 'h1' : 'h2'
        return (
          <Fragment key={id}>
            <section id={id}
              className={`flex scroll-mt-20 flex-col items-center gap-9 border-t border-[var(--line)] py-14 first:border-0 first:pt-6 md:flex-row md:gap-[7%] md:py-24 ${index % 2 ? 'md:flex-row-reverse' : ''}`}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-3">
                  <Heading className="text-[clamp(2rem,4vw,3.5rem)] leading-tight font-extrabold tracking-tight">
                    Live<span className="text-[var(--sage)]">{id}</span>
                  </Heading>
                  {status && <Chip variant="bordered" size="sm">{status}</Chip>}
                </div>
                <h3 className="mt-5 text-2xl leading-tight font-bold">{title}</h3>
                <p className="mt-4 text-base leading-relaxed text-[var(--muted-ink)] lg:text-lg">{description}</p>
                {id === 'Chords' && (
                  <Link href="/musics" className="mt-7 font-bold text-[var(--sage)]">Открыть каталог →</Link>
                )}
                {id === 'SetMusic' && <p className="mt-4 text-sm">Приложение проходит бета-тестирование.</p>}
              </div>
              <img src={image} alt={alt} className={id === 'SetMusic'
                ? 'w-4/5 max-w-96 mask-b-from-85% md:mx-[4.5%] md:w-2/5 md:max-w-none'
                : 'w-full max-w-xl md:w-[49%]'} />
            </section>
            {index === 0 && (
              <section className="border-y border-[var(--line)] py-14 md:py-20">
                <h2 className="mx-auto mb-10 max-w-3xl text-center text-3xl font-bold md:text-4xl">
                  LIVE — экосистема для команд прославления и медиаслужения
                </h2>
                <FeaturesCards />
              </section>
            )}
          </Fragment>
        )
      })}
      <section className="mx-auto max-w-3xl pt-14 text-center md:pt-20">
        <h2 className="text-3xl font-bold md:text-4xl">О команде LIVE</h2>
        <p className="mt-5 leading-relaxed text-[var(--muted-ink)] md:text-lg">
          Мы — команда разработчиков, объединённая желанием служить. Мы создаём инструменты для поиска песен,
          подготовки прославления и работы медиакоманды. Мы хотим, чтобы у вас оставалось больше времени для главного.
        </p>
      </section>
    </main>
  )
}
