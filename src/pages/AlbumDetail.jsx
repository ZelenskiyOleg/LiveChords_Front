import { usePageHead } from '../seo/usePageHead.js'
import { Image, Link } from '@heroui/react'
import { Disc3 } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { useState } from 'react'
import useAuth from '../api/useAuth.js'
import AlbumForm from '../components/AlbumForm.jsx'
import usePublic from '../api/usePublic.js'
import ApiState from '../components/ApiState.jsx'
import ArtistPhoto from '../components/ArtistPhoto.jsx'
import '../styles/album-detail.css'

export default function AlbumDetail() {
  const { id } = useParams()
  const { session } = useAuth()
  const [updatedCover, setUpdatedCover] = useState(null)
  const state = usePublic(`/api/albums/${encodeURIComponent(id)}`)
  const album = state.data
  usePageHead('album', album)
  const artist = usePublic(album ? `/api/artists/${encodeURIComponent(album.artistId)}` : null)
  const photo = artist.data?.mainPhotoUrls?.[0]
  const background = artist.data?.backgroundPhotoUrls?.[0] ?? photo
  const coverUrl = updatedCover?.albumId === id ? updatedCover.url : album?.coverUrl

  if (!album) return <main className="page-container"><ApiState state={state} /></main>

  return (
    <main className="album-detail">
      <header className="album-banner">
        {background && <ArtistPhoto src={background} className="album-banner-photo" />}
        <div className="album-banner-inner">
          <div className="album-cover" aria-hidden="true">
            {photo ? <ArtistPhoto src={photo} /> : <Disc3 strokeWidth={1} />}
            {coverUrl && <Image key={coverUrl} removeWrapper className="album-cover-image" src={coverUrl} alt="" />}
          </div>
          <div className="album-heading">
            <Link href={`/artist/${album.artistId}`} underline="hover">{album.artistName}</Link>
            <h1>{album.title}</h1>
            <p>{album.releaseYear}{album.label && ` · ${album.label}`}</p>
          </div>
        </div>
      </header>
      <section className="page-container album-tracks" aria-labelledby="album-tracks-title">
        <h2 id="album-tracks-title">Песни</h2>
        {album.songs.length ? (
          <ol>
            {album.songs.map(song => (
              <li key={song.id}>
                <Link className="album-track" href={`/song/${song.publicId ?? song.id}`}>
                  <span className="album-track-cover" aria-hidden="true">
                    {photo ? <ArtistPhoto src={photo} /> : <Disc3 size={22} strokeWidth={1} />}
                  </span>
                  <span>{song.title}</span>
                </Link>
              </li>
            ))}
          </ol>
        ) : <ApiState state={state} empty emptyText="Песни в альбом пока не добавлены." />}
        {session?.canPrepare && <AlbumForm key={album.id} session={session} album={album}
          onCoverSaved={() => setUpdatedCover({
            albumId: id,
            url: `/api/albums/${encodeURIComponent(id)}/cover?v=${Date.now()}`,
          })} />}
      </section>
    </main>
  )
}
