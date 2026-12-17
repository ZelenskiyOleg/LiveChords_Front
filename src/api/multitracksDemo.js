// Короткие синтезированные партии для проверки плеера без внешних ресурсов.
function wav(name, rate, samples, write) {
  const bytes = new Uint8Array(44 + samples * 2)
  const view = new DataView(bytes.buffer)
  const put = (offset, value) => view.setUint32(offset, value, true)
  bytes.set(new TextEncoder().encode('RIFF    WAVEfmt '))
  put(4, bytes.length - 8)
  put(16, 16)
  put(20, 65537)
  put(24, rate)
  put(28, rate * 2)
  put(32, 16 * 65536 + 2)
  bytes.set(new TextEncoder().encode('data'), 36)
  put(40, samples * 2)
  write(view)
  const file = new File([bytes], name + '.wav', { type: 'audio/wav' })
  return { file, name: file.name, size: file.size }
}

function sample(name, frequency) {
  const rate = 16000
  const samples = rate * 12
  return wav(name, rate, samples, view => {
    for (let i = 0; i < samples; i++) {
      const t = i / rate
      const note = [1, 1.25, 1.5, 2, 1.5, 1.25][Math.floor(t * 2) % 6]
      const envelope = Math.sin(Math.PI * (t % 0.5) * 2) * Math.exp(-5 * (t % 0.5))
      view.setInt16(44 + i * 2, 9000 * envelope * Math.sin(2 * Math.PI * frequency * note * t), true)
    }
  })
}

export function clickTrack(bpm, seconds, meter) {
  const [, beats, unit] = /^\s*([1-9]\d?)\s*\/\s*(1|2|4|8|16|32)\s*$/.exec(meter) ?? ['', '4', '4']
  const rate = 8000
  const samples = Math.ceil(seconds * rate)
  const step = Math.max(1, rate * 60 / bpm * 4 / Number(unit))
  return wav('Click', rate, samples, view => {
    for (let beat = 0; beat * step < samples; beat++) {
      const start = Math.round(beat * step)
      const frequency = beat % Number(beats) === 0 ? 1600 : 1000
      const length = Math.min(samples - start, rate * 0.04, step)
      for (let i = 0; i < length; i++) {
        const t = i / rate
        view.setInt16(44 + (start + i) * 2, 14000 * Math.exp(-130 * t) * Math.sin(2 * Math.PI * frequency * t), true)
      }
    }
  })
}

export function examples(song) {
  return ['Original', 'Acoustic'].map((name, i) => ({
    id: 'demo-' + i, name, musicalKey: song.musicalKey, bpm: song.bpm,
    tracks: [sample(i ? 'Guitar' : 'Piano', i ? 330 : 220), sample('Bass', 110)],
  }))
}

// ZIP без сжатия. Считаем CRC по частям, не загружая дорожку целиком.
const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0)
  return value
})

export async function archive(item, song = {}) {
  const files = item.tracks.map(({ file }, index) => ({
    file,
    path: String(index + 1).padStart(2, '0') + '-' + file.name.replace(/[/\\:]/g, '_'),
  }))
  const manifest = {
    schemaVersion: 1,
    songId: song.id ?? null,
    name: item.name,
    bpm: item.bpm ?? null,
    musicalKey: item.musicalKey ?? null,
    timeSignature: item.timeSignature ?? song.timeSignature ?? null,
    groups: item.groups ?? {},
    // Границы отсчитываются от начала общей шкалы аранжировки.
    sections: (item.sections ?? []).map(({ id, name, startSeconds, endSeconds }) => ({
      id, name, startSeconds, endSeconds,
    })),
    tracks: item.tracks.map((track, index) => ({
      uid: track.uid ?? 'track-' + index,
      name: track.name ?? track.file.name,
      path: files[index].path,
      filename: track.file.name,
      size: track.file.size,
      seconds: track.seconds ?? null,
      offsetSeconds: track.offsetSeconds ?? 0,
      group: track.group ?? null,
      color: track.color ?? null,
      level: track.level ?? 100,
      gain: track.gain ?? 1,
      autoClick: track.autoClick ?? false,
    })),
  }
  files.push({ path: 'arrangement.json', file: new Blob([JSON.stringify(manifest, null, 2)]) })
  const parts = []
  const directory = []
  let offset = 0
  let size = 0
  for (const { file, path } of files) {
    const name = new TextEncoder().encode(path)
    let crc = -1
    for (let start = 0; start < file.size; start += 2 ** 22) {
      const chunk = await file.slice(start, start + 2 ** 22).arrayBuffer()
      for (const byte of new Uint8Array(chunk)) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8)
    }
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, 20, true)
    local.setUint16(6, 0x800, true)
    local.setUint16(12, 33, true)
    local.setUint32(14, ~crc, true)
    local.setUint32(18, file.size, true)
    local.setUint32(22, file.size, true)
    local.setUint16(26, name.length, true)
    parts.push(local, name, file)

    const large = offset >= 0xffffffff
    const entry = new DataView(new ArrayBuffer(46))
    entry.setUint32(0, 0x02014b50, true)
    entry.setUint16(4, 45, true)
    new Uint8Array(entry.buffer, 6, 24).set(new Uint8Array(local.buffer, 4, 24))
    entry.setUint32(42, large ? 0xffffffff : offset, true)
    directory.push(entry, name)
    if (large) {
      entry.setUint16(6, 45, true)
      entry.setUint16(30, 12, true)
      const extra = new DataView(new ArrayBuffer(12))
      extra.setUint32(0, 0x00080001, true)
      extra.setBigUint64(4, BigInt(offset), true)
      directory.push(extra)
      size += 12
    }
    size += 46 + name.length
    offset += 30 + name.length + file.size
  }
  if (offset >= 0xffffffff) {
    const zip64 = new DataView(new ArrayBuffer(76))
    zip64.setUint32(0, 0x06064b50, true)
    zip64.setUint32(4, 44, true)
    zip64.setUint32(12, 0x002d002d, true)
    zip64.setUint32(24, files.length, true)
    zip64.setUint32(32, files.length, true)
    zip64.setUint32(40, size, true)
    zip64.setBigUint64(48, BigInt(offset), true)
    zip64.setUint32(56, 0x07064b50, true)
    zip64.setBigUint64(64, BigInt(offset + size), true)
    zip64.setUint32(72, 1, true)
    directory.push(zip64)
  }
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, files.length, true)
  end.setUint16(10, files.length, true)
  end.setUint32(12, size, true)
  end.setUint32(16, Math.min(offset, 0xffffffff), true)
  return new Blob([...parts, ...directory, end], { type: 'application/zip' })
}

export function demoAdapter(song, session) {
  const key = [session.profileId, song.id]
  function access(update) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('livechords-multitracks', 1)
      open.onupgradeneeded = () => open.result.createObjectStore('songs')
      open.onerror = open.onblocked = () => reject(new Error('IndexedDB'))
      open.onsuccess = () => {
        const db = open.result
        const tx = db.transaction('songs', update ? 'readwrite' : 'readonly')
        db.close()
        const store = tx.objectStore('songs')
        const read = store.get(key)
        let items
        tx.onabort = () => reject(tx.error)
        tx.oncomplete = () => resolve(items)
        read.onsuccess = () => {
          items = read.result ?? examples(song)
          if (update) store.put(update(items), key)
        }
      }
    })
  }
  return {
    local: true,
    list: () => access(),
    load: async item => item,
    save: item => access(items => item.id
      ? items.map(old => old.id === item.id ? item : old)
      : [...items, { ...item, id: crypto.randomUUID() }]),
    remove: ({ id }) => access(items => items.filter(item => item.id !== id)),
    preview: (item, index) => item.tracks[index].file,
    download: item => archive(item, song),
  }
}
