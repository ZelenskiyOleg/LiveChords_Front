import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { ArrowRight } from './library.jsx'

const pad = (value) => String(value).padStart(2, '0')

export default function FeaturedSlider({ songs }) {
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState(1)

  const go = (next, dir) => {
    setDirection(dir)
    setIndex((next + songs.length) % songs.length)
  }

  useEffect(() => {
    if (songs.length < 2) return
    const timer = setInterval(() => setIndex((value) => (value + 1) % songs.length), 6000)
    return () => clearInterval(timer)
  }, [songs.length])

  const song = songs[index % songs.length]
  if (!song) return null

  return (
    <div
      className="featured-slider"
      data-direction={direction}
      role="region"
      aria-roledescription="карусель"
      aria-label="Песни каталога"
    >
      <Link className="featured-song" aria-live="polite" to={`/song/${song.id}`} key={song.id}>
        {song.coverUrl && <img className="featured-cover" src={song.coverUrl} alt="" />}
        <span className="featured-shade" />
        <span className="featured-top">
          <span>КАТАЛОГ</span>
          <span className="featured-count">
            {pad(index + 1)} / {pad(songs.length)}
          </span>
        </span>
        <span className="featured-info">
          <small>
            {[song.languageName, song.musicalKey].filter(Boolean).join(' · ')}
          </small>
          <b>{song.title}</b>
          <span>{song.artistName ?? 'Исполнитель не указан'}</span>
          <span className="featured-link">
            Открыть песню <ArrowRight size={14} />
          </span>
        </span>
      </Link>

      <div className="featured-controls">
        <div className="featured-dots" aria-label="Выбрать песню">
          {songs.map((item, position) => (
            <button
              key={item.id}
              type="button"
              aria-label={`Песня ${position + 1}: ${item.title}`}
              aria-pressed={position === index}
              className={position === index ? 'active' : ''}
              onClick={() => go(position, position > index ? 1 : -1)}
            />
          ))}
        </div>
        <div className="featured-arrows">
          <button type="button" aria-label="Предыдущая песня" onClick={() => go(index - 1, -1)}>
            <ChevronLeft size={17} />
          </button>
          <button type="button" aria-label="Следующая песня" onClick={() => go(index + 1, 1)}>
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
    </div>
  )
}
