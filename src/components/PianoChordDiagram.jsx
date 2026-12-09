import { Button } from '@heroui/react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { SHARP_ROOTS, transposeChord } from '../api/chordNotation.js'

const WHITE_NOTES = [0, 2, 4, 5, 7, 9, 11]
const BLACK_KEYS = [[1, 1], [3, 2], [6, 4], [8, 5], [10, 6]]
let pianoChords
let pianoChordsRequest

function chordKey(symbol) {
  return transposeChord(symbol.trim(), 0, 'sharp')
    .replace(/6\/9(?=\/|$)/, '69')
    .replace(/(?:Δ|△)7?/g, 'maj7')
    .replace(/ø7?/g, 'm7b5')
    .replaceAll('sharp', '#')
}

function loadPianoChords() {
  pianoChordsRequest ??= fetch(`${import.meta.env.BASE_URL}chords-db/piano.json`)
    .then(async response => {
      if (!response.ok) throw new Error(`chords-db: ${response.status}`)
      const { chords } = await response.json()
      pianoChords = new Map(Object.values(chords).flat().map(({ key, suffix, positions }) => {
        const symbol = key + (suffix === 'major' ? '' : suffix)
        // В некоторых записях midi неполный. frets содержит все ноты по порядку.
        const pitches = positions.map(({ frets }) => frets.map(note => SHARP_ROOTS.indexOf(chordKey(note))))
        return [chordKey(symbol), pitches]
      }))
      return pianoChords
    })
    .catch(() => {
      pianoChordsRequest = undefined
      return new Map()
    })

  return pianoChordsRequest
}

function ascendingKeys(pitches) {
  const keys = []
  for (const pitch of pitches) {
    const previous = keys.at(-1) ?? -1
    const octave = Math.floor((previous - pitch + 12) / 12)
    keys.push(pitch + octave * 12)
  }
  return keys
}

function pianoVoicings(chord, chords) {
  const [symbol, bassNote] = chordKey(chord).split(/\/(?=[^/]+$)/)
  const positions = chords.get(symbol)
  if (!positions) return []
  if (bassNote) {
    const bass = SHARP_ROOTS.indexOf(bassNote)
    if (bass === -1) return []

    return positions.map(pitches => {
      const bassIndex = pitches.indexOf(bass)
      if (bassIndex === -1) return ascendingKeys([bass, ...pitches])
      return ascendingKeys([...pitches.slice(bassIndex), ...pitches.slice(0, bassIndex)])
    })
  }
  return positions.flatMap(pitches => pitches.map((_, index) =>
    ascendingKeys([...pitches.slice(index), ...pitches.slice(0, index)]),
  ))
}

function PianoVoicing({ chord, notation, voicings }) {
  const [position, setPosition] = useState(0)
  const keys = voicings[position]
  const octaveCount = Math.max(2, Math.floor(keys.at(-1) / 12) + 1)
  const octaves = Array.from({ length: octaveCount }, (_, octave) => octave)
  const bass = /\/[A-H][#b♯♭]?$/.test(chord.trim()) || position > 0 ? keys[0] : null
  const notes = keys.map(key => {
    const pitch = key % 12
    return pitch === 11 ? 'H' : transposeChord(SHARP_ROOTS[pitch], 0, notation)
  })
  const keyClass = (key, color) => {
    if (key === bass) return 'piano-key-bass'
    return keys.includes(key) ? 'piano-key-active' : color
  }
  const movePosition = step => setPosition(index => (index + step + voicings.length) % voicings.length)

  return (
    <figure className="piano-chord">
      <figcaption>{chord.replace(/^B(?=m?$)/, 'H')}</figcaption>
      <svg viewBox={`0 0 ${octaveCount * 140} 91`} role="img" aria-label={`Ноты снизу вверх: ${notes.join(', ')}`}>
        {octaves.flatMap(octave => WHITE_NOTES.map((note, index) => {
          const key = octave * 12 + note
          return <rect key={key} x={(octave * 7 + index) * 20} y="0" width="20" height="90" rx="2" className={keyClass(key, 'piano-key-white')} />
        }))}
        {octaves.flatMap(octave => BLACK_KEYS.map(([note, boundary]) => {
          const key = octave * 12 + note
          return <rect key={key} x={(octave * 7 + boundary) * 20 - 6} y="0" width="12" height="56" rx="2" className={keyClass(key, 'piano-key-black')} />
        }))}
      </svg>
      <p>{notes.join(' ')}</p>
      {voicings.length > 1 && (
        <div className="piano-chord-positions" role="group" aria-label={`Аппликатуры для ${chord}`}>
          <Button type="button" size="sm" variant="light" isIconOnly aria-label="Предыдущая аппликатура" onPress={() => movePosition(-1)}>
            <ChevronLeft size={17} aria-hidden="true" />
          </Button>
          <span role="status" aria-label={`Аппликатура ${position + 1} из ${voicings.length}`}>{position + 1} из {voicings.length}</span>
          <Button type="button" size="sm" variant="light" isIconOnly aria-label="Следующая аппликатура" onPress={() => movePosition(1)}>
            <ChevronRight size={17} aria-hidden="true" />
          </Button>
        </div>
      )}
    </figure>
  )
}

export default function PianoChordDiagram({ chord, notation = 'sharp', fallback = null }) {
  const [chords, setChords] = useState(() => pianoChords)

  useEffect(() => {
    let active = true
    void loadPianoChords().then(positions => {
      if (active) setChords(positions)
    })
    return () => { active = false }
  }, [])

  if (!chords) return null
  const voicings = pianoVoicings(chord, chords)
  if (!voicings.length) return fallback
  return <PianoVoicing key={chord} chord={chord} notation={notation} voicings={voicings} />
}
