import { Link } from 'react-router-dom'
import { Volume2 } from 'lucide-react'
import { PlayIcon } from './library.jsx'

export default function MusicItem({ song }) {
  return (
    <div className="music-item">
      <Link className="music-cover" to={`/song/${song.id}`} aria-label={`Открыть песню «${song.title}»`}>
        {song.coverUrl && <img src={song.coverUrl} alt="" loading="lazy" />}
        <span className="music-eq" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
      </Link>

      <div className="music-body">
        <Link to={`/song/${song.id}`}>{song.title}</Link>
        <span className="music-artist">{song.artistName ?? 'Исполнитель не указан'}</span>

        <div className="track-player" title="Аудиозапись пока не добавлена" aria-label="Плеер недоступен">
          <PlayIcon size={12} />
          <span className="track-bar">
            <i />
          </span>
          <span className="track-time">0:00</span>
          <Volume2 size={12} />
        </div>
      </div>
    </div>
  )
}
