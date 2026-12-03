import { Link } from '@heroui/react'
import { useEffect, useState } from 'react'
import { ArrowRight } from './library.jsx'

const phrases = [
  'Тексты и аккорды для вашей команды поклонения.',
  'Транспонируйте аккорды в любую тональность в один клик.',
  'Удобный инструмент для музыкантов и ведущих служения.',
  'Собирайте сет-листы за считанные минуты.',
  'Добавляйте свои песни в общую библиотеку.',
]

function useTyped() {
  const [text, setText] = useState('')

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setText(phrases[0])
      return
    }

    let index = 0
    let position = 0
    let erasing = false
    let timer

    const tick = () => {
      const phrase = phrases[index]

      if (erasing) {
        position -= 1
        setText(phrase.slice(0, position))
        if (position === 0) {
          erasing = false
          index = (index + 1) % phrases.length
        }
        timer = setTimeout(tick, 26)
        return
      }

      position += 1
      setText(phrase.slice(0, position))
      if (position === phrase.length) {
        erasing = true
        timer = setTimeout(tick, 2000)
      } else {
        timer = setTimeout(tick, 48)
      }
    }

    timer = setTimeout(tick, 350)
    return () => clearTimeout(timer)
  }, [])

  return text
}

export default function HeroBand({ stats }) {
  const typed = useTyped()

  return (
    <section className="hero-band" aria-labelledby="home-title">
      <h1 id="home-title">
        Песни для <span>прославления</span>
      </h1>

      <p className="hero-typed" role="status" aria-live="polite">
        {typed}
        <span className="hero-typed-caret" aria-hidden="true" />
      </p>

      <div className="hero-actions">
        <Link className="hero-primary" href="/musics">
          Каталог песен <ArrowRight size={17} />
        </Link>
        <Link className="hero-secondary" href="/editor">
          Добавить песню
        </Link>
      </div>

      <div className="hero-proof">
        <span>{stats}</span>
        <span aria-hidden="true">/</span>
        <span>Тексты · аккорды · исполнители</span>
      </div>
    </section>
  )
}
