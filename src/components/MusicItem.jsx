import { Link } from 'react-router-dom'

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
      </div>
    </div>
  )
}
