import { Avatar } from '@heroui/react'
import { useState } from 'react'
import { UserRound } from 'lucide-react'
import { artistPhotoUrl } from '../api/artists.js'
import '../styles/artist-form.css'

export default function ArtistPhoto({ src, alt = '', className = '' }) {
  const url = artistPhotoUrl(src)
  const [failedUrl, setFailedUrl] = useState(null)
  const placeholder = <UserRound aria-hidden="true" strokeWidth={1} />


  return <Avatar
    className={`artist-photo ${className}`}
    src={url && failedUrl !== url ? url : undefined}
    alt={alt}
    fallback={placeholder}
    showFallback
    imgProps={{ loading: 'lazy', onError: () => setFailedUrl(url) }}
  />
}
