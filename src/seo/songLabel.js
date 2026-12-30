import { catalogPath } from '../api/public.js'

// Редакторские уточнения для полных совпадений. Ключ — UUID песни,
// значение — короткая подпись без скобок, например «Концертная запись».
export const songLabels = new Map()

const normalized = value => String(value ?? '').normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase()
const albums = song => song.albums?.map(album => album.title?.trim()).filter(Boolean) ?? []
const tempo = song => Number(song.bpm) > 0 ? `${song.bpm} BPM` : ''
const year = song => song.metadata?.releaseYear || ''
const caches = new WeakMap()

// Cache only public summaries, never complete song documents or failed reads.
async function artistSongs(read, artistId, signal, q = '') {
  const cacheKey = `${artistId}:${q}`
  if (!caches.has(read)) caches.set(read, new Map())
  const cache = caches.get(read)
  const cached = cache.get(cacheKey)
  if (cached?.expires > Date.now()) return cached.result
  const result = (async () => {
    const items = []
    for (let offset = 0; offset < 500; offset += 100) {
      const list = await read(catalogPath(`artists/${artistId}/songs`, { q, offset, limit: 100 }), signal)
      items.push(...list.items)
      if (list.nextOffset == null) return items
      // Large catalogs: cache the first page as a signal to use title search.
      if (!q) return null
      if (list.nextOffset !== offset + 100) break
    }
    throw new Error('Incomplete artist catalog')
  })()
  if (cache.size >= 128) cache.delete(cache.keys().next().value)
  cache.set(cacheKey, { expires: Date.now() + 300_000, result })
  try {
    return await result
  } catch (error) {
    if (cache.get(cacheKey)?.result === result) cache.delete(cacheKey)
    throw error
  }
}

export async function songLabel(song, read) {
  const manual = songLabels.get(song.id)?.trim()
  if (manual) return manual
  if (!song.artistId || !song.id) return ''
  const key = song.musicalKey?.trim()
  const fallback = () => [key, tempo(song), year(song)].filter(Boolean).join(', ')
  try {
    const signal = AbortSignal.timeout(900)
    const songs = await artistSongs(read, song.artistId, signal)
      ?? await artistSongs(read, song.artistId, signal, song.title.trim())
    const peers = songs.filter(other => other.id !== song.id && normalized(other.title) === normalized(song.title))
    if (!peers.length) return ''
    const uniqueKey = key && peers.every(other => normalized(other.musicalKey) !== normalized(key))
    const titles = albums(song)
    if (!titles.length && uniqueKey) return key
    if (peers.length > 4) return uniqueKey ? key : fallback()
    const details = await Promise.all(peers.map(async peer => {
      const detail = await read(`/api/songs/${encodeURIComponent(peer.id)}`, signal)
      if (!detail) throw new Error('Missing song')
      return detail
    }))
    const others = new Set(details.flatMap(albums).map(normalized))
    const album = titles.find(title => !others.has(normalized(title)))
    if (album) return `альбом «${album}»`
    if (uniqueKey) return key
    for (const field of [tempo, year]) {
      if (field(song) && details.every(other => field(other) !== field(song))) return field(song)
    }
    return fallback()
  } catch {
    // A slow or unavailable secondary API must not take down a song page.
    return key || tempo(song) || year(song)
  }
}
