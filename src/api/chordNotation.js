export const SHARP_ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const FLAT_ROOTS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']

export function transposeChord(chord, steps, notation) {
  const roots = notation === 'flat' ? FLAT_ROOTS : SHARP_ROOTS

  return chord.split('/').map(part => {
    const match = part.match(/^([A-GH])([#b♯♭]?)(.*)$/)
    if (!match) return part
    const [, letter, accidental, suffix] = match
    const offset = accidental === '#' || accidental === '♯' ? 1 : accidental === 'b' || accidental === '♭' ? -1 : 0
    const pitch = SHARP_ROOTS.indexOf(letter === 'H' ? 'B' : letter) + offset + steps
    return roots[((pitch % 12) + 12) % 12] + suffix
  }).join('/')
}

export function nearestKeyShift(current, offset) {
  const candidates = offset === 0 ? [0, 12, -12] : [offset, offset - 12]
  return candidates.sort((a, b) =>
    Math.abs(a - current) - Math.abs(b - current) || Math.abs(a) - Math.abs(b)
  )[0]
}
