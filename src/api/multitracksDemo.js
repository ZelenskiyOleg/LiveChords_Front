// Короткие синтезированные партии для проверки плеера без внешних ресурсов.
function sample(name, frequency) {
  const rate = 16000
  const samples = rate * 12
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
  for (let i = 0; i < samples; i++) {
    const t = i / rate
    const note = [1, 1.25, 1.5, 2, 1.5, 1.25][Math.floor(t * 2) % 6]
    const envelope = Math.sin(Math.PI * (t % 0.5) * 2) * Math.exp(-5 * (t % 0.5))
    view.setInt16(44 + i * 2, 9000 * envelope * Math.sin(2 * Math.PI * frequency * note * t), true)
  }
  const file = new File([bytes], name + '.wav', { type: 'audio/wav' })
  return { file, name: file.name, size: file.size }
}

function examples(song) {
  return ['Original', 'Acoustic'].map((name, i) => ({
    id: 'demo-' + i, name, musicalKey: song.musicalKey, bpm: song.bpm,
    tracks: [sample(i ? 'Guitar' : 'Piano', i ? 330 : 220), sample('Bass', 110)],
  }))
}

// TAR без сжатия позволяет собрать архив из Blob без чтения гигабайтов в память.
export function archive(tracks) {
  const parts = []
  tracks.forEach(({ file }, i) => {
    const header = new Uint8Array(512)
    const write = (offset, text) => header.set(new TextEncoder().encode(text), offset)
    const ext = file.name.split('.').pop()
    const base = file.name.slice(0, -ext.length - 1).replace(/[/\\:\p{Cc}]/gu, '_')
    let name = String(i + 1).padStart(2, '0') + '-' + base + '.' + ext
    if (new TextEncoder().encode(name).length > 99) name = 'track-' + (i + 1) + '.' + ext
    write(0, name)
    write(100, '0000644')
    write(108, '0000000')
    write(116, '0000000')
    write(124, file.size.toString(8).padStart(11, '0'))
    write(136, '00000000000')
    write(148, '        0')
    write(257, 'ustar')
    write(263, '00')
    write(148, header.reduce((a, b) => a + b, 0).toString(8).padStart(6, '0') + '\0 ')
    parts.push(header, file, new Uint8Array((512 - file.size % 512) % 512))
  })
  return new Blob([...parts, new Uint8Array(1024)], { type: 'application/x-tar' })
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
    list: () => access(),
    save: item => access(items => item.id
      ? items.map(old => old.id === item.id ? item : old)
      : [...items, { ...item, id: crypto.randomUUID() }]),
    remove: id => access(items => items.filter(item => item.id !== id)),
    preview: (item, index) => item.tracks[index].file,
    download: item => archive(item.tracks),
  }
}
