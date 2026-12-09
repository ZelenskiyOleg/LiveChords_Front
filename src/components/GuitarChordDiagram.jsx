import { useEffect, useState } from 'react'
import { transposeChord } from '../api/chordNotation.js'

const SUFFIXES = new Map([
  ['major', ''],
  ['minor', 'm'],
])
let positionsByChord
let guitarChordsRequest

function loadGuitarChords() {
  guitarChordsRequest ??= fetch(`${import.meta.env.BASE_URL}chords-db/guitar.json`)
    .then(async response => {
      if (!response.ok) throw new Error(`chords-db: ${response.status}`)
      const { chords } = await response.json()
      positionsByChord = new Map(Object.values(chords).flat().map(({ key, suffix, positions }) => {
        const symbol = key + (SUFFIXES.get(suffix) ?? suffix)
        return [transposeChord(symbol, 0, 'sharp'), positions[0]]
      }))
      return positionsByChord
    })
    .catch(() => {
      guitarChordsRequest = undefined
      return new Map()
    })

  return guitarChordsRequest
}

export default function GuitarChordDiagram({ chord, fallback = null }) {
  const [chordPositions, setChordPositions] = useState(() => positionsByChord)

  useEffect(() => {
    let active = true
    void loadGuitarChords().then(positions => {
      if (active) setChordPositions(positions)
    })
    return () => { active = false }
  }, [])

  if (!chordPositions) return null

  const shapeKey = transposeChord(chord.trim(), 0, 'sharp')
    .replace(/6\/9(?=\/|$)/, '69')
  const position = chordPositions.get(shapeKey)
  if (!position) return fallback

  // В chords-db положительные лады указаны относительно baseFret.
  const { frets, baseFret, barres } = position
  const stringX = index => 24 + index * 14
  const fretY = fret => 34 + (fret - 1) * 20

  return (
    <figure className="guitar-chord">
      <figcaption>{chord.replace(/^B(?=m?$)/, 'H')}</figcaption>
      <svg viewBox="0 0 112 112" role="img" aria-label={`Струны с шестой по первую: ${frets.map(fret => fret === -1 ? 'заглушена' : fret === 0 ? 'открыта' : `лад ${baseFret + fret - 1}`).join(', ')}`}>
        {baseFret > 1 && <text x="20" y="38" textAnchor="end" fill="currentColor" fontSize="10">{baseFret}</text>}
        {frets.map((_, index) => (
          <line key={index} x1={stringX(index)} x2={stringX(index)} y1="24" y2="104" stroke="currentColor" />
        ))}
        {[0, 1, 2, 3, 4].map(index => (
          <line key={index} x1="24" x2="94" y1={24 + index * 20} y2={24 + index * 20} stroke="currentColor" strokeWidth={index === 0 && baseFret === 1 ? 3 : 1} />
        ))}
        {barres.map(fret => (
          <line key={fret} x1={stringX(frets.indexOf(fret))} x2={stringX(frets.lastIndexOf(fret))} y1={fretY(fret)} y2={fretY(fret)}
            stroke="var(--sage)" strokeWidth="10" strokeLinecap="round" />
        ))}
        {frets.map((fret, index) => fret <= 0 ? (
          <text key={index} x={stringX(index)} y="16" textAnchor="middle" fill="currentColor" fontSize="14">
            {fret === -1 ? '×' : '○'}
          </text>
        ) : barres.includes(fret) ? null : (
          <circle key={index} cx={stringX(index)} cy={fretY(fret)} r="5" fill="var(--sage)" />
        ))}
      </svg>
    </figure>
  )
}
