import { getPublic } from './public.js'
import { savePublishedSong } from './drafts.js'
import { changeRelation } from './songRelations.js'

export async function getVersionOriginals(songId, signal) {
  const originals = []
  for (let offset = 0; ; offset += 100) {
    const page = await getPublic(`/api/songs/${encodeURIComponent(songId)}/relations?limit=100&offset=${offset}`, signal)
    originals.push(...page.originals)
    if (page.originals.length < 100) return originals
  }
}

/**
 * Признаки полной карточки PublicSong (в каталоге и связях их нет).
 * @typedef {Object} SongFlags
 * @property {boolean} isCover
 * @property {boolean} isTranslation
 */
export function songFlags(song) {
  return Object.fromEntries(['isCover', 'isTranslation'].filter(key => typeof song[key] === 'boolean').map(key => [key, song[key]]))
}

export async function getCoverOriginals(songId, signal) {
  return (await getVersionOriginals(songId, signal)).filter(item => item.type === 'cover')
}

export function getDocumentSource(song, originals, chosenKey) {
  const types = song?.documentMode === 'own' ? [] : [song?.isCover === true && 'cover', song?.isTranslation === true && 'translation'].filter(Boolean)
  const available = (originals ?? []).filter(item => types.includes(item.type))
  return {
    requiresSource: types.length > 0,
    originals: available,
    selected: available.find(item => `${item.type}:${item.songId}` === chosenKey) ?? available[0],
    missingTypes: originals ? types.filter(type => !available.some(item => item.type === type)) : [],
  }
}

export function displaySongDocument(song, source, original) {
  if (!source.requiresSource) return song?.document ?? null
  return source.selected && original?.id === source.selected.songId ? original.document : null
}

// Контрольная точка записывается сразу после POST, до добавления связи.
export async function saveCover({ pending, originalId, proposal, coverFile, audioFile, newAlbum, csrfToken, onSaved, relationType = 'cover' }) {
  let checkpoint = pending
  if (!checkpoint) {
    const original = await getPublic(`/api/songs/${encodeURIComponent(originalId)}`)
    const saved = await savePublishedSong(null, {
      ...proposal,
      documentMode: 'original',
      [relationType === 'translation' ? 'isTranslation' : 'isCover']: true,
      musicalKey: null, bpm: null, timeSignature: null,
      youtubeUrl: null, videoUrls: [],
      // Backend требует непустой документ; карточка читает актуальный оригинал.
      document: original.document,
    }, coverFile, audioFile, csrfToken, true, newAlbum)
    checkpoint = { songId: saved.id, originalId, relationType }
    onSaved(checkpoint)
  }
  await changeRelation('PUT', checkpoint.songId, checkpoint.relationType ?? 'cover', checkpoint.originalId, csrfToken)
  return checkpoint.songId
}

// Технические UUID секций и строк не являются правкой слов или структуры.
function documentContent(document) {
  if (!document) return null
  const sections = document.sections ?? []
  return {
    schemaVersion: document.schemaVersion,
    structureText: document.structureText?.trim() ? document.structureText : '',
    sections: sections.map(section => ({ label: section.label, lines: section.lines.map(line => ({ text: line.text, chords: line.chords })) })),
    performanceOrder: document.performanceOrder.map(item => sections.findIndex(section => section.id === item.sectionId)),
  }
}

export function savedDocumentMode(mode, baseline, document) {
  if (mode === 'original' && JSON.stringify(documentContent(baseline)) !== JSON.stringify(documentContent(document))) return 'own'
  return mode
}
