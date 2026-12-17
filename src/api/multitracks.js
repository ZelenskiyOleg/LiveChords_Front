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
const previews = new WeakMap()
export const previewPeaks = file => previews.get(file)?.peaks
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

  // Копии живут только вместе с метаданными открытой аранжировки.
  const cache = new WeakMap()
  async function loadPreview(track, signal) {
    if (cache.has(track)) return cache.get(track)
    try {
      const response = await request(root + '/tracks/' + encodeURIComponent(track.id) + '/preview', 'GET', undefined, signal)
      if (response.status === 204) return null
      const bytes = new Uint8Array(await response.arrayBuffer())
      const count = new DataView(bytes.buffer).getUint32(0, true)
      const start = 4 + count
      if (!count || String.fromCharCode(...bytes.subarray(start, start + 4)) !== 'OggS' ||
        String.fromCharCode(...bytes.subarray(start + 28, start + 36)) !== 'OpusHead') return null
      const file = new File([bytes.subarray(start)], track.filename, { type: 'audio/ogg' })
      stored.set(file, track.id)
      previews.set(file, { size: track.size, peaks: bytes.slice(4, start) })
      cache.set(track, file)
      return file
    } catch (error) {
      if (signal.aborted || error.message === 'session') throw error
      return null
    }
  }

  async function load(item, indices, signal, originals = false) {
    const canPreview = !originals && typeof Audio !== 'undefined' && new Audio().canPlayType('audio/ogg; codecs="opus"')
    const tracks = [...item.tracks]
    async function downloadTrack(index) {
      const track = tracks[index]
      if (track.file && (!originals || !previews.has(track.file))) return
      if (canPreview && !(track.autoClick && !indices)) {
        const file = await loadPreview(track, downloadSignal)
        if (file) {
          tracks[index] = { ...track, file }
          return
        }
      }
      const parts = []
      for (let offset = 0; offset < track.size; offset += chunkSize) {
        const response = await request(chunkUrl(track.id, offset), 'GET', undefined, downloadSignal)
        const part = await response.blob()
        if (part.size !== Math.min(chunkSize, track.size - offset)) throw new Error('incomplete')
        parts.push(part)
      }
      const ext = track.filename.split('.').pop().toLowerCase()
      const file = new File(parts, track.filename, { type: ext === 'mp3' ? 'audio/mpeg' : 'audio/' + ext })
      stored.set(file, track.id)
      tracks[index] = { ...track, file }
    }
    const queue = (indices ?? [...tracks.keys()]).values()
    const controller = new AbortController()
    const downloadSignal = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal
    async function worker() {
      for (const index of queue) {
        downloadSignal.throwIfAborted()
        await downloadTrack(index)
      }
    }
    try {
      await Promise.all(Array.from({ length: originals ? 1 : Math.min(4, indices?.length ?? tracks.length) }, worker))
    } finally {
      controller.abort()
    }
    return { ...item, tracks }
  }

  // Две дорожки одновременно, части каждой отправляются строго по порядку.
  const jobs = new Map()
  const lanes = [Promise.resolve(), Promise.resolve()]
  const lifetime = 60 * 60 * 1000
  let notify

  function report() {
    let total = 0
    let sent = 0
    let failed = false
    let expires = Infinity
    for (const [file, job] of jobs) {
      total += file.size
      sent += job.sent
      failed ||= Boolean(job.error)
      if (job.id) expires = Math.min(expires, job.expires)
    }
    const percent = total ? Math.floor(100 * sent / total) : null
    notify?.(percent, failed, expires)
  }

  async function upload(file, job) {
    const { signal } = job.controller
    signal.throwIfAborted()
    const info = { filename: file.name, size: previews.get(file)?.size ?? file.size }
    const id = await (await request(root + '/uploads', 'POST', info, signal)).json()
    while (job.sent < file.size) {
      const part = file.slice(job.sent, job.sent + chunkSize)
      const started = Date.now()
      await request(chunkUrl(id, job.sent), 'PUT', part, signal)
      job.sent += part.size
      job.expires = started + lifetime
      if (job.sent === file.size) job.id = id
      report()
    }
  }

  function prepare(tracks, listener, saving = false) {
    notify = listener
    const files = new Set(tracks.map(t => t.file).filter(file => !stored.has(file)))
    for (const [file, job] of jobs) {
      if (!files.has(file) || (saving && (job.error || (job.id && job.expires <= Date.now())))) {
        job.controller.abort()
        jobs.delete(file)
      }
    }
    for (const file of files) {
      if (jobs.has(file)) continue
      const job = { controller: new AbortController(), sent: 0 }
      jobs.set(file, job)
      job.done = lanes.shift().then(() => upload(file, job)).catch(error => {
        if (job.controller.signal.aborted) return
        job.error = error
        report()
      })
      lanes.push(job.done)
    }
    report()
  }

  function cancelUploads() {
    notify = undefined
    for (const job of jobs.values()) job.controller.abort()
    jobs.clear()
  }

  return {
    list: async () => (await request(listUrl)).json(),
    load,
    preview: (item, index) => item.tracks[index].file,
    download: async item => archive(await load(item, undefined, undefined, true), song),
    remove: item => request(itemUrl(item), 'DELETE'),
    prepare,
    cancelUploads,
    async save({ id, revision, tracks, ...fields }, progress) {
      const update = percent => progress?.(percent == null ? null : Math.min(percent, 99))
      prepare(tracks, update, true)
      // Во время долгой передачи последние файлы могут пережить срок хранения первых.
      for (let attempt = 0; attempt < 2; attempt++) {
        const batch = [...jobs.values()]
        await Promise.all(batch.map(job => job.done))
        for (const job of batch) {
          job.controller.signal.throwIfAborted()
          if (job.error) throw job.error
        }
        if (!batch.some(job => job.expires <= Date.now())) break
        if (attempt) throw new Error('expired')
        prepare(tracks, update, true)
      }
      const manifest = tracks.map(({ file, ...track }) => ({
        ...track, id: stored.get(file) ?? jobs.get(file).id, filename: file.name, size: previews.get(file)?.size ?? file.size,
      }))
      const response = await request(id ? itemUrl({ id, revision }) : listUrl, id ? 'PUT' : 'POST',
        { ...fields, tracks: manifest })
      const saved = await response.json()
      cancelUploads()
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
