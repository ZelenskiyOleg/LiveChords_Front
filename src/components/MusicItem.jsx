import { Card, Link } from '@heroui/react'

export default function MusicItem({ song }) {
  return (
    <Card className="music-item" shadow="none">
      <Link className="music-cover" href={`/song/${song.publicId ?? song.id}`} aria-label={`Открыть песню «${song.title}»`}>
        {song.coverUrl && <img src={song.coverUrl} alt="" loading="lazy" />}
        <span className="music-eq" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
      </Link>

      <div className="music-body">
        <Link href={`/song/${song.publicId ?? song.id}`}>{song.title}</Link>
        <span className="music-artist">{song.artistName ?? 'Исполнитель не указан'}</span>
      </div>
    </Card>
  )
}
