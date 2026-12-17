import { demoAdapter } from './multitracksDemo.js'

// Включать серверный режим только после проверки прав на всех маршрутах LiveTracks.
export const demoMode = true
export const canUseMultitracks = (session, loading) => loading === false && session?.isSuperAdmin === true

export function validateTracks(tracks, minimum = 1) {
  if (tracks.length < minimum || tracks.length > 48) return 'Выберите от 1 до 48 дорожек.'
  if (tracks.some(t => !/\.(wav|flac|mp3)$/i.test(t.file?.name ?? t.name))) return 'Допустимы только WAV, FLAC и MP3.'
  if (tracks.some(t => !t.size || t.size > 512 * 2 ** 20)) return 'Файл пуст или превышает 512 МиБ.'
  if (tracks.reduce((sum, t) => sum + t.size, 0) > 4 * 2 ** 30) return 'Общий размер превышает 4 ГиБ.'
  return ''
}

function serverAdapter(song, session) {
  const root = '/api/livetracks'
  const listUrl = root + '/songs/' + encodeURIComponent(song.id) + '/arrangements'
  const itemUrl = id => root + '/arrangements/' + encodeURIComponent(id)

  async function request(url, method = 'GET') {
    const response = await fetch(url, {
      method, credentials: 'same-origin',
      headers: method === 'GET' ? {} : { 'X-CSRF-Token': session.csrfToken },
    })
    if (!response.ok || response.headers.get('content-type')?.includes('text/html')) throw new Error('LiveTracks недоступен')
    return response
  }

  return {
    async list() {
      const data = await (await request(listUrl)).json()
      return data.items ?? data
    },
    preview: item => itemUrl(item.id) + '/preview',
    download: async item => (await request(itemUrl(item.id) + '/download')).blob(),
    remove: id => request(itemUrl(id), 'DELETE'),
    save({ id, tracks, ...fields }, progress) {
      const body = new FormData()
      const manifest = tracks.map(({ file, id }, index) => {
        if (!file) return { id }
        const field = 'file' + index
        body.append(field, file)
        return { field }
      })
      body.append('metadata', JSON.stringify({ ...fields, tracks: manifest }))
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        xhr.open(id ? 'PUT' : 'POST', id ? itemUrl(id) : listUrl)
        xhr.setRequestHeader('X-CSRF-Token', session.csrfToken)
        xhr.upload.onprogress = event => {
          if (event.lengthComputable) progress(Math.round(100 * event.loaded / event.total))
        }
        xhr.onerror = xhr.onabort = () => reject(new Error('upload'))
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300 && !xhr.getResponseHeader('Content-Type')?.includes('text/html')) resolve()
          else reject(new Error(xhr.status === 413 ? 'upload' : 'save'))
        }
        xhr.send(body)
      })
    },
  }
}

export function multitracks(song, session, loading) {
  if (!canUseMultitracks(session, loading) || !song?.id) return null
  return demoMode ? demoAdapter(song, session) : serverAdapter(song, session)
}

export function fileSize(bytes) {
  if (bytes == null) return ''
  const unit = bytes >= 2 ** 30 ? 3 : bytes >= 2 ** 20 ? 2 : bytes >= 1024 ? 1 : 0
  return (bytes / 1024 ** unit).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ' + ['Б', 'КиБ', 'МиБ', 'ГиБ'][unit]
}
