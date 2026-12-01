import { useState } from 'react'
import { UserRound } from 'lucide-react'
import { artistPhotoUrl } from '../api/artists.js'
import '../styles/artist-form.css'

export default function ArtistPhoto({ src, alt = '', className = '' }) {
  const url = artistPhotoUrl(src)
  const [failedUrl, setFailedUrl] = useState(null)
  return <span className={`artist-photo ${className}`}>
    {url && failedUrl !== url ? <img src={url} alt={alt} loading="lazy" onError={() => setFailedUrl(url)} /> : <UserRound aria-hidden="true" strokeWidth={1} />}
  </span>
}
