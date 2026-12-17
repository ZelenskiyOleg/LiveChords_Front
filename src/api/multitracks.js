import { archive } from './multitracksDemo.js'

export const canUseMultitracks = (session, loading) => loading === false && session?.isSuperAdmin === true

export function validateTracks(tracks, minimum = 1) {
  if (tracks.length < minimum || tracks.length > 48) return 'Выберите от 1 до 48 дорожек.'
  if (tracks.some(t => !/\.(wav|flac|mp3)$/i.test(t.file?.name ?? t.name))) return 'Допустимы только WAV, FLAC и MP3.'
  if (tracks.some(t => !t.size || t.size > 512 * 2 ** 20)) return 'Файл пуст или превышает 512 МиБ.'
  if (tracks.reduce((sum, t) => sum + t.size, 0) > 4 * 2 ** 30) return 'Общий размер превышает 4 ГиБ.'
  return ''
}

const stored = new WeakMap()
const chunkSize = 8 * 1024 * 1024

function serverAdapter(song, session) {
  const root = '/api/livetracks'
  const listUrl = root + '/songs/' + encodeURIComponent(song.id) + '/arrangements'
  const itemUrl = ({ id, revision }) => listUrl + '/' + encodeURIComponent(id) + '/' + revision
  const chunkUrl = (id, offset) => root + '/tracks/' + encodeURIComponent(id) + '/chunks/' + offset

  async function request(url, method = 'GET', body, signal) {
    const headers = {}
    if (method !== 'GET') {
      if (!session.csrfToken) throw new Error('session')
      headers['X-CSRF-Token'] = session.csrfToken
    }
    if (body instanceof Blob) headers['Content-Type'] = 'application/octet-stream'
    else if (body !== undefined) {
      headers['Content-Type'] = 'application/json'
      body = JSON.stringify(body)
    }
    const response = await fetch(url, { method, headers, body, signal, credentials: 'same-origin', redirect: 'error' })
    if ([401, 403].includes(response.status)) throw new Error('session')
    if (response.status === 409) throw new Error(url.includes('/chunks/') ? 'upload' : 'conflict')
    if (response.status === 422) throw new Error(url.includes('/chunks/') ? 'format' : 'invalid')
    if (response.status === 503) throw new Error('unavailable')
    if (!response.ok || response.headers.get('content-type')?.includes('text/html')) throw new Error('LiveTracks недоступен')
    return response
  }

  async function load(item, indices, signal) {
    const tracks = [...item.tracks]
    for (const index of indices ?? tracks.keys()) {
      const track = tracks[index]
      if (track.file) continue
      const parts = []
      for (let offset = 0; offset < track.size; offset += chunkSize) {
        const response = await request(chunkUrl(track.id, offset), 'GET', undefined, signal)
        const part = await response.blob()
        if (part.size !== Math.min(chunkSize, track.size - offset)) throw new Error('incomplete')
        parts.push(part)
      }
      const ext = track.filename.split('.').pop().toLowerCase()
      const file = new File(parts, track.filename, { type: ext === 'mp3' ? 'audio/mpeg' : 'audio/' + ext })
      stored.set(file, track.id)
      tracks[index] = { ...track, file }
    }
    return { ...item, tracks }
  }

  return {
    list: async () => (await request(listUrl)).json(),
    load,
    preview: (item, index) => item.tracks[index].file,
    download: async item => archive(await load(item), song),
    remove: item => request(itemUrl(item), 'DELETE'),
    async save({ id, revision, tracks, ...fields }, progress) {
      const total = tracks.reduce((sum, t) => sum + (stored.has(t.file) ? 0 : t.file.size), 0)
      const manifest = []
      let sent = 0
      for (const { file, ...track } of tracks) {
        const filename = file.name
        const size = file.size
        let trackId = stored.get(file)
        if (!trackId) {
          trackId = await (await request(root + '/uploads', 'POST', { filename, size })).json()
          for (let offset = 0; offset < size; offset += chunkSize) {
            const part = file.slice(offset, offset + chunkSize)
            await request(chunkUrl(trackId, offset), 'PUT', part)
            sent += part.size
            progress?.(Math.floor(99 * sent / total))
          }
        }
        manifest.push({ ...track, id: trackId, filename, size })
      }
      const response = await request(id ? itemUrl({ id, revision }) : listUrl, id ? 'PUT' : 'POST',
        { ...fields, tracks: manifest })
      const saved = await response.json()
      progress?.(100)
      return saved
    },
  }
}

export function multitracks(song, session, loading) {
  if (!canUseMultitracks(session, loading) || !song?.id) return null
  return serverAdapter(song, session)
}

export function fileSize(bytes) {
  if (bytes == null) return ''
  const unit = bytes >= 2 ** 30 ? 3 : bytes >= 2 ** 20 ? 2 : bytes >= 1024 ? 1 : 0
  return (bytes / 1024 ** unit).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ' + ['Б', 'КиБ', 'МиБ', 'ГиБ'][unit]
}
