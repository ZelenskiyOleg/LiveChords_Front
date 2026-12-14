import { existsSync, readFileSync } from 'node:fs'
import * as demo from './catalog.js'

const local = existsSync('mocks/data.json')
const { songs, artists, albums } = local
  ? JSON.parse(readFileSync('mocks/data.json', 'utf8'))
  : demo
const language = { id: songs[0].languageId, name: songs[0].languageName, code: 'ru' }
const songSummaries = songs.map(song => ({
  id: song.id, publicId: song.publicId, title: song.title, slug: song.slug,
  artistId: song.artistId, artistName: song.artistName, coverUrl: song.coverUrl,
  audioUrl: song.audioUrl ?? null, audioDurationSeconds: song.audioDurationSeconds,
  musicalKey: song.musicalKey, languageId: song.languageId, languageName: song.languageName,
}))

function boundedInteger(value, fallback, min, max) {
  if (value === null || !/^\d+$/.test(value)) return fallback
  return Math.min(max, Math.max(min, Number(value)))
}

function paginate(items, params) {
  const limit = boundedInteger(params.get('limit'), 24, 1, 100)
  const offset = boundedInteger(params.get('offset'), 0, 0, items.length)
  const end = offset + limit
  return { items: items.slice(offset, end), nextOffset: end < items.length ? end : null }
}

function search(items, params) {
  const query = params.get('q')?.trim().toLowerCase() ?? ''
  return paginate(items.filter(item =>
    [item.title, item.name, item.artistName].some(value => value?.toLowerCase().includes(query)),
  ), params)
}

function relationItem(song) {
  const { id: songId, publicId, title, artistName } = song
  return { songId, publicId, title, artistName, type: 'cover' }
}

function publicData(resource, id, subresource, params) {
  switch (resource) {
    case 'home': return { songs: songSummaries.slice(0, 9), artists: artists.slice(0, 12) }
    case 'songs': {
      if (!id) return search(songSummaries, params)
      if (id === 'recent' && !subresource) return paginate([...songSummaries].reverse(), params)
      const song = songs.find(item => item.id === id || String(item.publicId) === id)
      if (!song) return null
      if (!subresource) return song
      if (subresource === 'relations') {
        if (local) return { originals: [], versions: [] }
        const { relation } = demo
        return {
          originals: paginate(song === relation.cover ? [relationItem(relation.original)] : [], params).items,
          versions: paginate(song === relation.original ? [relationItem(relation.cover)] : [], params).items,
        }
      }
      return null
    }
    case 'artists': {
      if (!id) return search(artists, params)
      const artist = artists.find(item => item.id === id)
      if (!artist) return null
      if (!subresource) return artist
      if (subresource === 'songs') return search(songSummaries.filter(song => song.artistId === id), params)
      return null
    }
    case 'albums': {
      if (!id) return search(albums, params)
      const album = albums.find(item => item.id === id)
      return album && !subresource
        ? { ...album, songs: album.songs ?? songSummaries.filter(song => song.artistId === album.artistId) }
        : null
    }
    case 'languages':
      return id ? null : [language]
    default:
      return null
  }
}

function json(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  response.end(JSON.stringify(data))
}

export default function mockApi() {
  return {
    name: 'livechords-mock-api',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const { pathname, searchParams } = new URL(request.url, 'http://127.0.0.1')
        if (pathname !== '/api' && !pathname.startsWith('/api/')) return next()

        const [, , resource, id, subresource, ...rest] = pathname.split('/')
        if (request.method === 'POST' && (pathname === '/api/presence'
          || (resource === 'songs' && id && subresource === 'events' && !rest.length))) {
          response.writeHead(204)
          return response.end()
        }
        if (pathname === '/api/auth/session') return json(response, 401, { code: 'unauthenticated' })
        if (resource === 'auth' || request.method !== 'GET') {
          return json(response, 501, { code: 'mock_unsupported', message: 'Эта операция недоступна в деморежиме.' })
        }
        const data = rest.length ? null : publicData(resource, id, subresource, searchParams)
        if (data === null) return json(response, 404, { code: 'not_found' })
        return json(response, 200, data)
      })
    },
  }
}
