import { Checkbox, Tooltip, Accordion, AccordionItem, Dropdown, DropdownItem, DropdownMenu, DropdownTrigger, Tab, Tabs, Select, SelectItem, Button, Image, Input, Link, Modal, ModalBody, ModalContent, ModalHeader, Textarea } from '@heroui/react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ChevronDown,
  ChevronUp,
  Eye,
  GripVertical,
  MoreHorizontal,
  Maximize2,
  Minimize2,
  Music2,
  Plus,
  Redo2,
  Copy,
  Search,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react'
import usePublic from '../api/usePublic.js'
import { getPublic } from '../api/public.js'
import ApiState from '../components/ApiState.jsx'
import { SongCard } from '../components/library.jsx'
import EditorTour from '../components/EditorTour.jsx'
import AlbumPicker from '../components/AlbumPicker.jsx'
import AlbumForm from '../components/AlbumForm.jsx'
import { addSongToAlbum } from '../api/albums.js'
import SongMetadataEditor from '../components/SongMetadataEditor.jsx'
import { metadataFromFields, metadataFields } from '../api/songInformation.js'
import useAuth from '../api/useAuth.js'
import { OriginalSearch } from '../components/SongRelations.jsx'
import { MUSIC_SERVICES, buildMusicLinks, isMusicLink } from '../api/musicLinks.js'
import { saveCover, songFlags, getVersionOriginals, savedDocumentMode } from '../api/songCovers.js'
import { beginAdminStepUp } from '../api/auth.js'
import { resolveImportArtist, loadImportPreview, loadImportAttachment, deletePublishedSong, getSongVideoUrls, isHttpVideoUrl, normalizeVideoUrls, savePublishedSong } from '../api/drafts.js'

const STORAGE_KEY = 'livechords.editor.mvp.new.v1'
const CHORDS = ['C', 'Cm', 'C7', 'Cmaj7', 'D', 'Dm', 'D7', 'E', 'Em', 'E7', 'F', 'Fm', 'G', 'G7', 'Am', 'A7', 'Bm', 'B7']
const SECTION_TYPES = ['Куплет', 'Припев', 'Бридж', 'Вступление', 'Проигрыш', 'Финал']
const KEYS = ['Не указана', 'C', 'Cm', 'C#', 'Db', 'D', 'Dm', 'D#', 'Eb', 'E', 'Em', 'F', 'Fm', 'F#', 'G', 'Gm', 'G#', 'A', 'Am', 'Bb', 'B', 'Bm']

function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? `editor-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function makeLine(text = '', chords = []) {
  return { id: makeId(), text, chords }
}

function makeSection(name = 'Куплет 1', lines = [makeLine()]) {
  return { id: makeId(), name, lines, collapsed: true }
}

function lineCountLabel(count) {
  const lastTwo = count % 100
  const last = count % 10
  if (last === 1 && lastTwo !== 11) return 'строка'
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return 'строки'
  return 'строк'
}

function formatDuration(seconds) {
  const total = Math.floor(seconds)
  const s = total % 60
  const m = Math.floor(total / 60) % 60
  const h = Math.floor(total / 3600)
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}

function sequenceItem(section) {
  return { id: makeId(), sectionId: section.id }
}

function initialEditor() {
  const section = makeSection()
  const first = sequenceItem(section)
  return {
    metadataFields: metadataFields(),
    videoUrls: [],
    musicLinks: {},
    title: '',
    artistId: '',
    languageId: '',
    key: 'D',
    bpm: '',
    timeSignature: '4/4',
    sections: [section],
    composition: [first],
    structureText: '',
    activeSectionId: section.id,
    selectedSequenceId: first.id,
    people: [{ id: makeId(), role: 'Автор текста', name: '' }],
    translations: [],
  }
}

function loadEditor() {
  const fallback = initialEditor()
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (!saved || !Array.isArray(saved.sections)) return fallback
    const sections = saved.sections.map((section) => ({
      ...section,
      id: section.id ?? makeId(),
      name: section.name || 'Куплет',
      collapsed: Boolean(section.collapsed),
      lines: Array.isArray(section.lines) && section.lines.length
        ? section.lines.map((line) => ({ ...line, id: line.id ?? makeId(), text: line.text ?? '', chords: line.chords ?? [] }))
        : [makeLine()],
    }))
    const sectionIds = new Set(sections.map((section) => section.id))
    const composition = Array.isArray(saved.composition)
      ? saved.composition.filter((item) => sectionIds.has(item.sectionId)).map((item) => ({ ...item, id: item.id ?? makeId() }))
      : []
    if (!composition.length && !saved.orderCleared) composition.push(...sections.map(sequenceItem))
    const selectedSequenceId = composition.find(item => item.id === saved.selectedSequenceId)?.id ?? composition[0]?.id ?? null
    return { ...fallback, ...saved, selectedSequenceId, youtubeUrl: null, videoUrls: getSongVideoUrls(saved), sections, composition,
      structureText: typeof saved.structureText === 'string' ? saved.structureText : '' }
  } catch {
    return fallback
  }
}

function sectionKind(name) {
  if (/припев/i.test(name)) return 'chorus'
  if (/бридж|мост/i.test(name)) return 'bridge'
  if (/вступ|интро/i.test(name)) return 'intro'
  if (/проигрыш|интерлюд/i.test(name)) return 'interlude'
  if (/финал|кода/i.test(name)) return 'outro'
  return 'verse'
}

function sectionLabel(kind) {
  return ({ chorus: 'Припев', bridge: 'Бридж', intro: 'Вступление', interlude: 'Проигрыш', outro: 'Финал' })[kind] ?? 'Куплет'
}

function serializeChordLine(line) {
  let output = line.text
  for (const chord of [...line.chords].sort((a, b) => b.position - a.position)) {
    const position = Math.max(0, Math.min(chord.position, output.length))
    output = `${output.slice(0, position)}[${chord.name}]${output.slice(position)}`
  }
  return output
}

function serializeChordPro(editor) {
  const metadata = [
    editor.title && `{title: ${editor.title}}`,
    editor.key && editor.key !== 'Не указана' && `{key: ${editor.key}}`,
    editor.bpm && `{tempo: ${editor.bpm}}`,
    editor.timeSignature && `{time: ${editor.timeSignature}}`,
  ].filter(Boolean)
  const body = editor.sections.flatMap((section) => [
    `{start_of_${sectionKind(section.name)}: ${section.name}}`,
    ...section.lines.map(serializeChordLine),
    `{end_of_${sectionKind(section.name)}}`,
    '',
  ])
  return [...metadata, ...(metadata.length ? [''] : []), ...body].join('\n').trimEnd()
}

function parseChordPro(source, current, fromFile = false) {
  const sections = []
  let activeSection = null
  const ensureSection = () => {
    if (!activeSection) {
      activeSection = makeSection('Куплет 1', [])
      sections.push(activeSection)
    }
    return activeSection
  }
  const chordPattern = /\[([A-G](?:#|b)?(?:m|maj|min|dim|aug|sus|add)?\d*(?:\/[A-G](?:#|b)?)?)\]/g
  let title = current.title
  let key = current.key
  let bpm = current.bpm
  let timeSignature = current.timeSignature

  for (const sourceLine of source.replace(/\r/g, '').split('\n')) {
    const line = sourceLine.trimEnd()
    const metadata = line.match(/^\{(title|key|tempo|time):\s*(.*?)\s*\}$/i)
    if (metadata) {
      const field = metadata[1].toLowerCase()
      if (field === 'title') title = metadata[2]
      if (field === 'key') key = metadata[2]
      if (field === 'tempo') bpm = metadata[2]
      if (field === 'time') timeSignature = metadata[2]
      continue
    }

    const directive = line.match(/^\{(start_of|end_of)_(verse|chorus|bridge|intro|interlude|outro|section)(?::\s*([^}]+))?\}$/i)
    if (directive?.[1].toLowerCase() === 'start_of') {
      const kind = directive[2].toLowerCase()
      const name = directive[3]?.trim() || `${sectionLabel(kind)} ${sections.filter((item) => sectionKind(item.name) === kind).length + 1}`
      activeSection = makeSection(name, [])
      sections.push(activeSection)
      continue
    }
    if (directive?.[1].toLowerCase() === 'end_of') {
      activeSection = null
      continue
    }

    if (!line.trim() && !activeSection) continue

    const sectionHeading = line.match(/^\[(Куплет|Припев|Бридж|Вступление|Проигрыш|Финал)(?:\s+\d+)?\]$/i)
    if (sectionHeading) {
      const name = line.slice(1, -1)
      activeSection = makeSection(name, [])
      sections.push(activeSection)
      continue
    }

    const row = ensureSection()
    const chords = []
    let text = ''
    let lastIndex = 0
    for (const match of line.matchAll(chordPattern)) {
      const index = match.index ?? 0
      text += line.slice(lastIndex, index)
      chords.push({ id: makeId(), name: match[1], position: text.length })
      lastIndex = index + match[0].length
    }
    text += line.slice(lastIndex)
    row.lines.push(makeLine(text, chords))
  }

  const sectionsByName = new Map()
  for (const section of current.sections) {
    const matches = sectionsByName.get(section.name) ?? []
    matches.push(section.id)
    sectionsByName.set(section.name, matches)
  }
  const normalizedSections = sections.map((section) => ({
    ...section,
    id: fromFile ? section.id : sectionsByName.get(section.name)?.shift() ?? section.id,
    lines: section.lines.length ? section.lines : [makeLine()],
  }))
  const nextSections = normalizedSections.length ? normalizedSections : [makeSection()]
  const sectionIds = new Set(nextSections.map(section => section.id))
  const composition = fromFile
    ? nextSections.map(sequenceItem)
    : current.composition.filter(item => sectionIds.has(item.sectionId))
  if (!fromFile) {
    const previousIds = new Set(current.sections.map(section => section.id))
    composition.push(...nextSections.filter(section => !previousIds.has(section.id)).map(sequenceItem))
  }
  const next = {
    ...current,
    title,
    key: KEYS.includes(key) ? key : current.key,
    bpm: /^\d{1,3}$/.test(String(bpm)) ? String(bpm) : '',
    timeSignature: ['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '12/8'].includes(timeSignature) ? timeSignature : '4/4',
    sections: nextSections,
    composition,
    activeSectionId: nextSections[0].id,
    selectedSequenceId: composition[0]?.id ?? null,
  }
  return next
}

function updateLineInSection(editor, sectionId, lineId, update) {
  return {
    ...editor,
    sections: editor.sections.map((section) => section.id !== sectionId
      ? section
      : { ...section, lines: section.lines.map((line) => line.id === lineId ? update(line) : line) }),
  }
}

function chordPositionAtX(text, x, measure) {
  const boundaries = [0, ...Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), part => part.index + part.segment.length)]
  return boundaries.reduce((best, position) => Math.abs(measure(text.slice(0, position)) - x) < Math.abs(measure(text.slice(0, best)) - x) ? position : best, 0)
}

export default function Editor() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const songId = searchParams.get('songId')
  const sourceId = searchParams.get('sourceId') ?? ''
  const importId = !songId ? searchParams.get('importId') : null
  const creating = !songId && !importId
  const importTrack = searchParams.get('track') ?? '0'
  const loadKey = songId || (importId ? `${importId}:${importTrack}` : null)
  const [importWarnings, setImportWarnings] = useState([])
  const [importAudioError, setImportAudioError] = useState(null)
  const [songLoading, setSongLoading] = useState(Boolean(loadKey))
  const [loadError, setLoadError] = useState('')
  const loadedSong = useRef(null)
  const newSongId = useRef(makeId())
  const [editor, setEditor] = useState(loadEditor)
  const { session, loading: authLoading, error: authError, login } = useAuth()
  const stepUpStarted = useRef(false)
  const [stepUpError, setStepUpError] = useState('')
  const [draftSaving, setDraftSaving] = useState(false)
  const [songDeleting, setSongDeleting] = useState(false)
  const savedRecord = useRef(null)
  const baselineProposal = useRef(null)
  const [baselineDocument, setBaselineDocument] = useState(null)
  const loadedSource = useRef('')
  const [documentSources, setDocumentSources] = useState([])
  const saving = useRef(false)
  const [draftMessage, setDraftMessage] = useState('')
  const [draftError, setDraftError] = useState('')
  const [albumChoice, setAlbumChoice] = useState(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [newAlbumChoice, setNewAlbumChoice] = useState(null)
  const [albumDialogKey, setAlbumDialogKey] = useState(undefined)
  const newAlbum = newAlbumChoice?.loadKey === loadKey ? newAlbumChoice.details : null
  const [albumFailure, setAlbumFailure] = useState(null)
  const selectedAlbum = albumChoice?.loadKey === loadKey ? albumChoice.album : null
  const pendingAlbum = albumFailure && (albumFailure.songId === songId || albumFailure.loadKey === loadKey) ? albumFailure : null
  const [mode, setMode] = useState(() => editor.coverPending?.relationType ?? editor.creationMode ?? (editor.coverOriginal ? 'cover' : 'visual'))
  const [activeTab, setActiveTab] = useState('details')
  const stepsRef = useRef(null)
  const [chordSource, setChordSource] = useState('')
  const chordSourceRef = useRef('')
  const initialChordSource = useRef('')
  const [chordMenuOpen, setChordMenuOpen] = useState(false)
  const [draggedSectionId, setDraggedSectionId] = useState(null)
  const [dropTargetId, setDropTargetId] = useState(null)
  const [draggedSequenceId, setDraggedSequenceId] = useState(null)
  const [chordDrag, setChordDrag] = useState(null)
  const chordDragRef = useRef(null)
  const [importError, setImportError] = useState('')
  const [coverFile, setCoverFile] = useState(null)
  const [audioFile, setAudioFile] = useState(null)
  const [savedAudio, setSavedAudio] = useState(null)
  const [coverPreview, setCoverPreview] = useState('')
  const [historyAvailability, setHistoryAvailability] = useState({ undo: false, redo: false })
  const editorRef = useRef(editor)
  const coverPreviewRef = useRef('')
  const undoStack = useRef([])
  const redoStack = useRef([])
  const lastFocus = useRef({ sectionId: editor.activeSectionId, lineId: editor.sections[0]?.lines[0]?.id, position: 0 })
  const lineInputs = useRef({})
  const coverInput = useRef(null)
  const audioInput = useRef(null)
  const importInput = useRef(null)
  const languageState = usePublic('/api/languages')
  const languages = languageState.data ?? []
  const versionMode = mode === 'cover' || mode === 'translation'
  const coverOriginalState = usePublic(versionMode && editor.coverOriginal?.id ? `/api/songs/${encodeURIComponent(editor.coverOriginal.id)}` : null)
  const selectedSequenceIndex = editor.composition.findIndex((item) => item.id === editor.selectedSequenceId)
  const selectedSequence = editor.composition[selectedSequenceIndex]

  useEffect(() => {
    if (!session?.canPrepare || session.adminActive || stepUpStarted.current) return
    stepUpStarted.current = true
    const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`
    beginAdminStepUp(session.csrfToken, returnTo).catch((error) => {
      stepUpStarted.current = false
      setStepUpError(error.message)
    })
  }, [session?.canPrepare, session?.adminActive, session?.csrfToken])

  useEffect(() => {
    editorRef.current = editor
    try { if (!songId) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(editor)) } catch { /* Local recovery is optional. */ }
  }, [editor, songId])

  useEffect(() => {
    if (!session?.canPrepare || loadedSong.current === loadKey && loadedSource.current === sourceId) return
    let active = true
    async function loadSong() {
      await Promise.resolve()
      if (!active) return
      setLoadError('')
      if (!songId && !importId) {
        savedRecord.current = null
        setAudioFile(null)
        setSavedAudio(null)
        if (loadedSong.current) {
          const fresh = initialEditor()
          editorRef.current = fresh
          setEditor(fresh)
          chooseCover(null)
        }
        loadedSong.current = null
        newSongId.current = makeId()
        setSongLoading(false)
        setDraftMessage('')
        return
      }
      loadedSong.current = undefined
      setSongLoading(true)
      try {
        let song
        let attachmentCover = null
        let attachmentAudio = null
        if (importId) {
          const preview = await loadImportPreview(importId)
          const track = preview.tracks.find(item => String(item.index) === importTrack)
          if (!track) throw new Error('Песня не найдена в подготовленном архиве.')
          song = track.song
          const files = await Promise.all([
            track.coverUrl ? loadImportAttachment(track.coverUrl, 'Обложка.jpg') : null,
            track.audioUrl && !track.audioError ? loadImportAttachment(track.audioUrl, 'Аудио.mp3') : null,
          ])
          ;[attachmentCover, attachmentAudio] = files
          if (!active) return
          setImportWarnings(preview.report.warnings.filter(item => item.songTitle === song.title))
          setImportAudioError(track.audioError ? track.audioUrl : null)
        } else {
          const response = await fetch(`/api/songs/${encodeURIComponent(songId)}`, { headers: { Accept: 'application/json' } })
          if (!response.ok) throw new Error(`Не удалось загрузить песню (HTTP ${response.status}).`)
          song = await response.json()
        }
        if (!active) return
        setCoverFile(attachmentCover)
        setAudioFile(attachmentAudio)
        setSavedAudio(song.audioUrl ? { url: song.audioUrl, duration: song.audioDurationSeconds } : null)
        if (coverPreviewRef.current) URL.revokeObjectURL(coverPreviewRef.current)
        coverPreviewRef.current = attachmentCover ? URL.createObjectURL(attachmentCover) : (song.coverUrl ?? '')
        setCoverPreview(coverPreviewRef.current)
        let documentSong = song
        let sources = []
        const documentMode = song.documentMode ?? (song.isCover || song.isTranslation ? 'original' : 'own')
        if (songId && documentMode === 'original') {
          sources = (await getVersionOriginals(song.id)).filter(item => item.type === 'cover' && song.isCover || item.type === 'translation' && song.isTranslation)
          const source = sources.find(item => item.songId === sourceId) ?? sources[0]
          if (!source) throw new Error('Оригинал недоступен. Для редактирования наследуемых слов нужен опубликованный источник.')
          documentSong = await getPublic(`/api/songs/${encodeURIComponent(source.songId)}`)
          if (!active) return
          song.sourceTitle = documentSong.title
          song.sourceSongId = documentSong.id
        }
        if (!active) return
        setDocumentSources(sources)
        loadedSource.current = sourceId
        const sections = documentSong.document.sections.map((section) => ({
          id: section.id, name: section.label, collapsed: false,
          lines: section.lines.map((line) => ({ id: line.id, text: line.text,
            chords: line.chords.map((chord) => ({ id: makeId(), name: chord.symbol, position: [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(line.text)].slice(0, chord.position).map((part) => part.segment).join('').length })) })),
        }))
        const restored = { ...initialEditor(), metadataFields: songId ? undefined : metadataFields(song.metadata), title: song.title, artistId: song.artistId ?? '', artistName: song.artistName ?? '',
          isCover: song.isCover, isTranslation: song.isTranslation, documentMode, sourceTitle: song.sourceTitle, sourceSongId: song.sourceSongId,
          languageId: song.languageId, key: song.musicalKey ?? 'Не указана', bpm: song.bpm == null ? '' : String(song.bpm),
          timeSignature: song.timeSignature ?? '4/4', youtubeUrl: null, videoUrls: getSongVideoUrls(song), musicLinks: song.musicLinks ?? {},
          sections, composition: documentSong.document.performanceOrder, activeSectionId: sections[0]?.id,
          structureText: documentSong.document.structureText ?? '',
          selectedSequenceId: documentSong.document.performanceOrder[0]?.id ?? null }
        baselineProposal.current = JSON.stringify(toProposal(restored))
        setBaselineDocument(createSongDocument(restored))
        editorRef.current = restored
        setEditor(restored)
        savedRecord.current = songId ? { id: song.id, version: song.version } : null
        loadedSong.current = loadKey
        undoStack.current = []; redoStack.current = []
        setHistoryAvailability({ undo: false, redo: false })
        setMode('visual')
        setDraftError(''); setDraftMessage(importId ? 'Данные из архива загружены. Проверьте их и нажмите «Сохранить» для публикации.' : '')
      } catch (error) { if (active) setLoadError(error.message) }
      finally { if (active) setSongLoading(false) }
    }
    loadSong()
    return () => { active = false }
  }, [songId, sourceId, importId, importTrack, loadKey, session?.canPrepare])

  async function attachAlbum(targetSongId, album, expectedLoad, version = false) {
    try {
      await addSongToAlbum(album.id, targetSongId, session.csrfToken)
      if (loadedSong.current === expectedLoad) {
        setAlbumChoice(null)
        setAlbumFailure(null)
      }
      return true
    } catch (error) {
      if (loadedSong.current === expectedLoad) {
        setAlbumFailure({ songId: targetSongId, loadKey, album, error: error.message, version })
      }
      return false
    }
  }

  async function retryAlbum() {
    if (!pendingAlbum || saving.current || songDeleting || !session?.canPrepare || !session.csrfToken) return
    saving.current = true
    setDraftSaving(true)
    const expectedLoad = loadedSong.current
    try {
      const attached = await attachAlbum(pendingAlbum.songId, pendingAlbum.album, expectedLoad, pendingAlbum.version)
      if (!attached || loadedSong.current !== expectedLoad) return
      setDraftMessage('Песня добавлена в альбом.')
      if (pendingAlbum.version) navigate(`/song/${pendingAlbum.songId}`)
    } finally {
      saving.current = false
      setDraftSaving(false)
    }
  }

  async function saveCurrentDraft() {
    if (!session?.csrfToken || !session.canPrepare || saving.current || songDeleting || pendingAlbum) return
    if (!editorRef.current.coverPending && normalizeVideoUrls(editorRef.current.videoUrls).some(url => !isHttpVideoUrl(url))) {
      setActiveTab('media')
      setDraftError('Исправьте ссылки на видео: укажите корректные HTTP/HTTPS-ссылки.')
      return
    }
    if (versionMode) {
      await saveCurrentCover()
      return
    }
    const record = savedRecord.current
    const targetId = record?.id ?? newSongId.current
    const expectedLoad = loadedSong.current
    saving.current = true
    setDraftSaving(true)
    setDraftError('')
    try {
      let current = mode === 'chordpro' && chordSourceRef.current !== initialChordSource.current ? parseChordPro(chordSourceRef.current, editorRef.current) : editorRef.current
      if (!current.title.trim() || !current.languageId) {
        setActiveTab('details')
        throw new Error('Укажите название песни и язык.')
      }
      if (songLoading || loadError || (songId && loadedSong.current !== songId)) throw new Error('Сначала загрузите песню для редактирования.')
      if (importId && !current.artistId && current.artistName?.trim()) {
        const artistId = await resolveImportArtist(current.artistName.trim(), session.csrfToken)
        if (loadedSong.current !== expectedLoad) return
        current = { ...current, artistId }
        commit(value => ({ ...value, artistId }))
      }
      const proposal = toProposal(current)
      proposal.documentMode = savedDocumentMode(current.documentMode, baselineDocument, proposal.document)
      const saved = await savePublishedSong(targetId, proposal, coverFile, audioFile, session.csrfToken, !record, record ? undefined : newAlbum)
      if (loadedSong.current !== expectedLoad) return
      savedRecord.current = { id: saved.id, version: saved.version }
      setNewAlbumChoice(null)
      baselineProposal.current = JSON.stringify(toProposal(current))
      setBaselineDocument(proposal.document)
      const persisted = { ...editorRef.current, documentMode: proposal.documentMode }
      editorRef.current = persisted
      setEditor(persisted)
      setCoverFile(null)
      setAudioFile(null)
      const albumAttached = !selectedAlbum || await attachAlbum(saved.id, selectedAlbum, expectedLoad)
      if (loadedSong.current !== expectedLoad) return
      const refreshed = await fetch(`/api/songs/${encodeURIComponent(saved.id)}`, { headers: { Accept: 'application/json' } })
      if (!refreshed.ok) throw new Error(`Песня сохранена, но не удалось обновить карточку (HTTP ${refreshed.status}).`)
      const savedSong = await refreshed.json()
      if (loadedSong.current !== expectedLoad) return
      setSavedAudio(savedSong.audioUrl ? { url: savedSong.audioUrl, duration: savedSong.audioDurationSeconds } : null)
      loadedSong.current = saved.id
      try { window.localStorage.removeItem(STORAGE_KEY) } catch { /* Публикация не зависит от локального хранилища. */ }
      setSearchParams({ songId: saved.id, ...(proposal.documentMode === 'original' && current.sourceSongId ? { sourceId: current.sourceSongId } : {}) }, { replace: true })
      setDraftMessage(newAlbum || (selectedAlbum && albumAttached) ? 'Песня опубликована и добавлена в альбом.' : 'Песня опубликована в каталоге')
    } catch (error) {
      if (loadedSong.current === expectedLoad) {
        if (error.code === 'empty_performance') setActiveTab('lyrics')
        setDraftError(error.message)
      }
    }
    finally { saving.current = false; setDraftSaving(false) }
  }

  async function saveCurrentCover() {
    const expectedLoad = loadedSong.current
    const current = editorRef.current
    saving.current = true
    setDraftSaving(true)
    setDraftError('')
    try {
      if (!current.coverPending && (!current.title.trim() || !current.languageId || !current.coverOriginal)) {
        setActiveTab(!current.title.trim() || !current.languageId ? 'details' : 'lyrics')
        throw new Error('Укажите название, язык и оригинал версии.')
      }
      const id = await saveCover({
        relationType: mode, pending: current.coverPending, originalId: current.coverOriginal?.id,
        proposal: toProposal(current), coverFile, audioFile, newAlbum, csrfToken: session.csrfToken,
        onSaved: checkpoint => {
          setNewAlbumChoice(null)
          const next = { ...editorRef.current, coverPending: checkpoint }
          editorRef.current = next
          setEditor(next)
          try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)) } catch { /* Повтор в текущей вкладке сохранён в памяти. */ }
          setCoverFile(null)
          setAudioFile(null)
        },
      })
      try { window.localStorage.removeItem(STORAGE_KEY) } catch { /* Публикация не зависит от локального хранилища. */ }
      if (selectedAlbum && !await attachAlbum(id, selectedAlbum, expectedLoad, true)) return
      if (loadedSong.current === expectedLoad) navigate(`/song/${id}`)
    } catch (error) {
      setDraftError(editorRef.current.coverPending
        ? `Карточка версии сохранена с установленным признаком, но связь с оригиналом не добавлена. ${error.message} Нажмите «Повторить добавление связи».`
        : error.message)
    } finally { saving.current = false; setDraftSaving(false) }
  }

  async function deleteCurrentSong() {
    if (!songId || !session?.csrfToken || !session.canPrepare || songDeleting || draftSaving) return
    const confirmed = window.confirm(
      `Удалить песню «${editor.title}» из каталога? Это действие нельзя отменить. Ожидающие заявки по песне будут закрыты.`,
    )
    if (!confirmed) return
    setSongDeleting(true)
    setDraftError('')
    setDraftMessage('')
    try {
      await deletePublishedSong(songId, session.csrfToken)
      try { window.localStorage.removeItem(STORAGE_KEY) } catch { /* Удаление не зависит от локального хранилища. */ }
      navigate('/musics', { replace: true })
    } catch (error) {
      setDraftError(error.message)
    } finally {
      setSongDeleting(false)
    }
  }

  useEffect(() => {
    return () => {
      if (coverPreviewRef.current) URL.revokeObjectURL(coverPreviewRef.current)
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((!creating && activeTab !== 'lyrics') || draftSaving || songDeleting) return
      if (!(event.metaKey || event.ctrlKey) || !event.key.toLowerCase().match(/^[zy]$/)) return
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
      event.preventDefault()
      if (event.key.toLowerCase() === 'z' && event.shiftKey) redo()
      else if (event.key.toLowerCase() === 'z') undo()
      else redo()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  })

  function commit(change) {
    const current = editorRef.current
    const next = typeof change === 'function' ? change(current) : change
    if (!next || next === current) return
    undoStack.current = [...undoStack.current.slice(-49), current]
    redoStack.current = []
    editorRef.current = next
    setEditor(next)
    setHistoryAvailability({ undo: true, redo: false })
  }

  function startChordDrag(event, sectionId, line, chord) {
    if (event.button !== 0 || event.target.closest('button')) return
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    const drag = { sectionId, lineId: line.id, chordId: chord.id, position: chord.position }
    chordDragRef.current = drag
    setChordDrag(drag)
  }

  function moveChordDrag(event) {
    const drag = chordDragRef.current
    if (!drag) return
    const input = lineInputs.current[drag.lineId]
    const line = editorRef.current.sections.find(section => section.id === drag.sectionId)?.lines.find(line => line.id === drag.lineId)
    if (!input || !line) return
    const style = getComputedStyle(input)
    const ctx = document.createElement('canvas').getContext('2d')
    if (!ctx) return
    ctx.font = style.font
    const x = event.clientX - input.getBoundingClientRect().left - parseFloat(style.paddingLeft) + input.scrollLeft
    const position = chordPositionAtX(line.text, x, text => ctx.measureText(text).width)
    chordDragRef.current = { ...drag, position }
    setChordDrag(chordDragRef.current)
  }

  function finishChordDrag(event, cancelled = false) {
    const drag = chordDragRef.current
    if (!drag) return
    chordDragRef.current = null
    setChordDrag(null)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    if (cancelled) return
    const line = editorRef.current.sections.find(section => section.id === drag.sectionId)?.lines.find(line => line.id === drag.lineId)
    if (!line || line.chords.find(chord => chord.id === drag.chordId)?.position === drag.position) return
    commit(value => updateLineInSection(value, drag.sectionId, drag.lineId, item => ({
      ...item,
      chords: item.chords.map(chord => chord.id === drag.chordId ? { ...chord, position: drag.position } : chord).sort((a, b) => a.position - b.position),
    })))
  }

  function undo() {
    if (!undoStack.current.length) return
    const current = editorRef.current
    const previous = undoStack.current.pop()
    redoStack.current = [...redoStack.current.slice(-49), current]
    editorRef.current = previous
    setEditor(previous)
    setHistoryAvailability({ undo: undoStack.current.length > 0, redo: true })
  }

  function redo() {
    if (!redoStack.current.length) return
    const current = editorRef.current
    const next = redoStack.current.pop()
    undoStack.current = [...undoStack.current.slice(-49), current]
    editorRef.current = next
    setEditor(next)
    setHistoryAvailability({ undo: true, redo: redoStack.current.length > 0 })
  }

  function chooseCover(file) {
    if (coverPreviewRef.current) URL.revokeObjectURL(coverPreviewRef.current)
    const url = file?.type.startsWith('image/') ? URL.createObjectURL(file) : ''
    coverPreviewRef.current = url
    setCoverPreview(url)
    setCoverFile(file)
  }

  function addSection(type) {
    const current = editorRef.current
    const count = current.sections.filter((section) => section.name.startsWith(type)).length + 1
    const section = makeSection(`${type} ${count}`)
    const item = sequenceItem(section)
    commit((value) => ({
      ...value,
      composition: [...value.composition, item],
      selectedSequenceId: item.id,
      sections: [...value.sections, section],
      activeSectionId: section.id,
    }))
    requestAnimationFrame(() => lineInputs.current[section.lines[0].id]?.focus())
  }

  function addLine(sectionId) {
    const line = makeLine()
    commit((value) => ({
      ...value,
      sections: value.sections.map((section) => section.id === sectionId ? { ...section, lines: [...section.lines, line], collapsed: false } : section),
      activeSectionId: sectionId,
    }))
    lastFocus.current = { sectionId, lineId: line.id, position: 0 }
    requestAnimationFrame(() => lineInputs.current[line.id]?.focus())
  }

  function addChord(name) {
    const current = editorRef.current
    let target = lastFocus.current
    let section = current.sections.find((item) => item.id === target.sectionId)
    let line = section?.lines.find((item) => item.id === target.lineId)
    if (!line) {
      section = current.sections.find((item) => item.id === current.activeSectionId) ?? current.sections[0]
      line = section?.lines[0]
      target = { sectionId: section?.id, lineId: line?.id, position: 0 }
    }
    if (!line || !section) return setChordMenuOpen(false)
    commit((value) => updateLineInSection(value, section.id, line.id, (item) => ({
      ...item,
      chords: [...item.chords, { id: makeId(), name, position: Math.max(0, Math.min(target.position, item.text.length)) }].sort((a, b) => a.position - b.position),
    })))
    setChordMenuOpen(false)
    requestAnimationFrame(() => {
      const input = lineInputs.current[line.id]
      input?.focus()
      input?.setSelectionRange(target.position, target.position)
    })
  }

  function addCompositionLink(sectionId, beforeId) {
    const item = { id: makeId(), sectionId }
    commit(value => {
      const composition = [...value.composition]
      const index = composition.findIndex(entry => entry.id === beforeId)
      composition.splice(index < 0 ? composition.length : index, 0, item)
      return { ...value, composition, selectedSequenceId: item.id, activeSectionId: sectionId }
    })
  }

  function reorderSequence(sourceId, targetId) {
    if (!sourceId || sourceId === targetId) return
    commit((value) => {
      const from = value.composition.findIndex((item) => item.id === sourceId)
      const to = value.composition.findIndex((item) => item.id === targetId)
      if (from < 0 || to < 0) return value
      const composition = [...value.composition]
      const [moved] = composition.splice(from, 1)
      composition.splice(to, 0, moved)
      return { ...value, composition, selectedSequenceId: moved.id, activeSectionId: moved.sectionId }
    })
  }

  function removeSequenceLink(id) {
    commit(value => ({
      ...value,
      orderCleared: value.composition.length === 1,
      composition: value.composition.filter(item => item.id !== id),
      selectedSequenceId: value.selectedSequenceId === id ? null : value.selectedSequenceId,
    }))
  }

  function reorderSections(sourceId, targetId) {
    if (!sourceId || sourceId === targetId) return
    commit((value) => {
      const sections = [...value.sections]
      const from = sections.findIndex((section) => section.id === sourceId)
      const to = sections.findIndex((section) => section.id === targetId)
      if (from < 0 || to < 0) return value
      const [moved] = sections.splice(from, 1)
      sections.splice(to, 0, moved)
      return { ...value, sections }
    })
    setDraggedSectionId(null)
  }

  function renameSection(sectionId, name) {
    commit((value) => ({ ...value, sections: value.sections.map((section) => section.id === sectionId ? { ...section, name } : section) }))
  }

  function deleteSection(sectionId) {
    const current = editorRef.current
    if (current.sections.length <= 1) return
    const sections = current.sections.filter((section) => section.id !== sectionId)
    const composition = current.composition.filter((item) => item.sectionId !== sectionId)
    commit((value) => {
      return {
        ...value,
        sections,
        composition,
        activeSectionId: value.activeSectionId === sectionId ? sections[0].id : value.activeSectionId,
        selectedSequenceId: composition[0]?.id ?? null,
      }
    })
  }

  function duplicateSection(sectionId) {
    const current = editorRef.current
    const source = current.sections.find((section) => section.id === sectionId)
    if (!source) return
    const clone = makeSection(`${source.name} копия`, source.lines.map((line) => makeLine(line.text, line.chords.map((chord) => ({ ...chord, id: makeId() })))) )
    commit((value) => {
      const index = value.sections.findIndex((section) => section.id === sectionId)
      const sections = [...value.sections]
      sections.splice(index + 1, 0, clone)
      const item = sequenceItem(clone)
      return { ...value, sections, activeSectionId: clone.id, composition: [...value.composition, item], selectedSequenceId: item.id }
    })
  }

  function toggleCollapsed(sectionId) {
    commit((value) => ({ ...value, sections: value.sections.map((section) => section.id === sectionId ? { ...section, collapsed: !section.collapsed } : section) }))
  }

  function addPerson(role = 'Участник') {
    commit((value) => ({ ...value, people: [...(value.people ?? []), { id: makeId(), role, name: '' }] }))
  }

  function addTranslation() {
    commit((value) => ({ ...value, translations: [...(value.translations ?? []), { id: makeId(), languageId: '', text: '' }] }))
  }

  function switchMode(nextMode) {
    if (nextMode === mode || draftSaving || editor.coverPending) return
    if (nextMode === 'chordpro') {
      const source = serializeChordPro(editor)
      chordSourceRef.current = source
      initialChordSource.current = source
      setChordSource(source)
    } else if (mode === 'chordpro' && chordSourceRef.current !== initialChordSource.current) commit(parseChordPro(chordSourceRef.current || chordSource, editor))
    if (!songId && !importId) commit(value => ({ ...value, creationMode: nextMode }))
    setMode(nextMode)
  }

  function selectStep(nextStep, focusTab = false) {
    if (activeTab === 'lyrics' && nextStep !== 'lyrics' && mode === 'chordpro') switchMode('visual')
    setActiveTab(nextStep)
    if (focusTab) {
      requestAnimationFrame(() => {
        const tab = stepsRef.current?.querySelector('.editor-primary-tab[aria-selected="true"]')
        tab?.focus({ preventScroll: true })
        tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      })
    }
  }

  const chordProFormats = '.txt,.cho,.chopro,.pro,text/plain'
  const coverFormats = 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp'
  const audioFormats = 'audio/mpeg,audio/wav,audio/ogg,.mp3,.wav,.ogg'

  function allowFileDrop(event) {
    if (event.dataTransfer.types.includes('Files')) event.preventDefault()
  }

  function selectDroppedFile(event, accept, selectFile) {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    if (draftSaving || songDeleting || editor.coverPending) return

    const files = event.dataTransfer.files
    const file = files[0]
    if (files.length !== 1 || !accept.split(',').some(format =>
      format.startsWith('.') ? file.name.toLowerCase().endsWith(format) : file.type === format
    )) {
      setDraftError('Перетащите один файл поддерживаемого формата.')
      return
    }
    setDraftError('')
    selectFile(file)
  }

  async function importChordPro(file) {
    if (!file) return
    setImportError('')
    try {
      const source = await file.text()
      chordSourceRef.current = source
      setChordSource(source)
      commit(parseChordPro(source, editorRef.current, true))
      setMode('visual')
    } catch {
      setImportError('Не удалось прочитать файл. Выберите текстовый файл ChordPro или TXT.')
    }
  }

  function createSongDocument(value) {
    const sectionIds = new Map(value.sections.map((section) => [section.id, section.id]))
    const sections = value.sections.map((section) => ({
      id: sectionIds.get(section.id),
      label: section.name.trim() || 'Секция',
      lines: section.lines.map((line) => ({
        id: line.id, text: line.text,
        chords: line.chords.map((chord) => ({ position: [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(line.text.slice(0, Math.max(0, Math.min(chord.position, line.text.length))))].length, symbol: chord.name })),
      })),
    }))
    const performanceOrder = value.composition.flatMap((item) => sectionIds.has(item.sectionId)
      ? [{ id: item.id, sectionId: sectionIds.get(item.sectionId) }] : [])
    return {
      schemaVersion: 1, sections, performanceOrder,
      ...(value.structureText.trim() ? { structureText: value.structureText } : {}),
    }
  }

  function toProposal(value) {
    return {
      ...songFlags(value),
      ...(value.metadataFields ? { metadata: metadataFromFields(value.metadataFields) } : {}),
      ...(value.documentMode ? { documentMode: value.documentMode } : {}),
      title: value.title.trim(), languageId: value.languageId,
      artistId: value.artistId || null,
      artistName: value.artistId ? null : (value.artistName?.trim() || null),
      musicalKey: value.key && value.key !== 'Не указана' ? value.key : null,
      bpm: value.bpm ? Number(value.bpm) : null,
      timeSignature: value.timeSignature || null,
      youtubeUrl: null,
      videoUrls: normalizeVideoUrls(value.videoUrls),
      musicLinks: buildMusicLinks(value.musicLinks),
      document: createSongDocument(value),
    }
  }

  const videoFields = editor.videoUrls.length ? editor.videoUrls : ['']
  const selectedSection = editor.sections.find((section) => section.id === selectedSequence?.sectionId)
  const artistName = editor.artistId ? editor.selectedArtistName || editor.artistName : ''

  if (authLoading || !session || !session.canPrepare || !session.adminActive) {
    return <main className="page-container editor-page song-editor-page">
      <h1>Редактор песни</h1>
      <p>{authLoading ? 'Проверка Live ID…' : authError || (!session ? 'Войдите в Live ID, чтобы создавать и редактировать песни.' : !session.canPrepare ? 'У аккаунта нет права подготовки песен.' : stepUpError || 'Требуется административная MFA-проверка. Переходим к подтверждению…')}</p>
      {!authLoading && !session && <Button data-ui-plain type="button" className="editor-outline-button" onClick={() => login('/editor')}>Войти в Live ID</Button>}
      {stepUpError && session?.canPrepare && <Button data-ui-plain type="button" className="editor-outline-button" onClick={() => { stepUpStarted.current = false; setStepUpError(''); beginAdminStepUp(session.csrfToken, `${window.location.pathname}${window.location.search}${window.location.hash}`).catch((error) => setStepUpError(error.message)) }}>Повторить MFA-проверку</Button>}
    </main>
  }

  if (songLoading || loadError) return <main className="page-container editor-page song-editor-page"><h1>Редактор песни</h1><p role="status">{loadError || 'Загрузка песни…'}</p><Link href="/musics">Вернуться в каталог</Link></main>

  const titleField = (
    <label className="editor-title-field">
      {!creating && 'Название песни'}
      <Input isDisabled={draftSaving || Boolean(editor.coverPending)} size="sm" variant="bordered" aria-label="Название песни" value={editor.title} onChange={(event) => commit((value) => ({ ...value, title: event.target.value }))} placeholder={creating ? 'Название песни' : 'Например, Свет внутри'} />
    </label>
  )
  const artistField = (
    <AlbumPicker key={'artist-' + (loadKey ?? 'new')} artist
      startContent={<Search size={16} aria-hidden="true" className="shrink-0 text-default-400" />}
      selected={editor.artistId ? { id: editor.artistId, name: artistName ?? '' } : null}
      disabled={draftSaving || Boolean(editor.coverPending)}
      onSelect={artist => commit(value => {
        const artistId = artist?.id ?? ''
        if (value.artistId === artistId) return value
        return {
          ...value, artistId, selectedArtistName: artist?.name,
          artistName: importId ? value.artistName : artist?.name ?? '',
        }
      })} />
  )
  const albumFields = (
    <>
      <label>
        Язык песни
        <Select size="sm" aria-label="Язык песни" selectedKeys={[editor.languageId]} onChange={(event) => commit((value) => ({ ...value, languageId: event.target.value }))}>
          <SelectItem key="">Выберите язык</SelectItem>
          {languages.map((language) => <SelectItem key={language.id}>{language.name}</SelectItem>)}
        </Select>
      </label>
      <AlbumPicker key={loadKey ?? 'new'} selected={selectedAlbum}
        endContent={creating && !editor.coverPending && !pendingAlbum ? (
          <Tooltip content="Создать альбом при публикации">
            <Checkbox size="sm" className="editor-album-toggle" aria-label="Создать альбом при публикации"
              isSelected={Boolean(newAlbum)} isDisabled={draftSaving || songDeleting}
              onValueChange={checked => checked ? setAlbumDialogKey(loadKey) : setNewAlbumChoice(null)} />
          </Tooltip>
        ) : undefined}
        onSelect={album => {
          setAlbumChoice(album ? { loadKey, album } : null)
          if (album) setNewAlbumChoice(null)
        }}
        disabled={draftSaving || songDeleting || Boolean(pendingAlbum)} />
      {!songId && !editor.coverPending && !pendingAlbum && <>
        {newAlbum && <div>
          <p>При публикации будет создан альбом «{newAlbum.album.title}».</p>
          {!creating && <Button size="sm" variant="light" onPress={() => setNewAlbumChoice(null)} isDisabled={draftSaving}>Убрать новый альбом</Button>}
        </div>}
        {(!creating || newAlbum) && <Button variant="light" onPress={() => setAlbumDialogKey(loadKey)} isDisabled={draftSaving || songDeleting}>
          {newAlbum ? 'Изменить новый альбом' : 'Создать альбом при публикации'}
        </Button>}
        <Modal isOpen={albumDialogKey === loadKey} onClose={() => setAlbumDialogKey(undefined)} scrollBehavior="inside">
          <ModalContent>
            <ModalHeader>Создать альбом при публикации</ModalHeader>
            <ModalBody>
              <AlbumForm session={session} initial={newAlbum} onPrepare={details => {
                setNewAlbumChoice({ loadKey, details })
                setAlbumChoice(null)
                setAlbumDialogKey(undefined)
              }} />
            </ModalBody>
          </ModalContent>
        </Modal>
      </>}
      <ApiState state={languageState} empty={false} />
    </>
  )
  const keyField = (
    <label className="editor-musical-key">
      Тональность
      <Select size="sm" aria-label="Тональность" selectedKeys={[editor.key]} onChange={(event) => commit((value) => ({ ...value, key: event.target.value }))}>
        {KEYS.map((key) => <SelectItem key={key}>{key}</SelectItem>)}
      </Select>
    </label>
  )
  const rhythmFields = (
    <>
      <label>
        Темп, BPM
        <Input size="sm" variant="bordered" classNames={{ input: "editor-bpm" }} type="number" inputMode="numeric" aria-label="Темп, BPM" min="20" max="300" value={editor.bpm} onChange={(event) => commit((value) => ({ ...value, bpm: event.target.value }))} />
      </label>
      <label>
        Размер
        <Select size="sm" aria-label="Размер" selectedKeys={[editor.timeSignature]} onChange={(event) => commit((value) => ({ ...value, timeSignature: event.target.value }))}>
          {['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '12/8'].map((meter) => <SelectItem key={meter}>{meter}</SelectItem>)}
        </Select>
      </label>
    </>
  )
  const coverControls = (
    <div className="editor-accordion-content cover-upload-content">
      <input ref={coverInput} type="file" hidden accept={coverFormats} onChange={(event) => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (file) chooseCover(file)
      }} />
      <Button data-ui-plain className="editor-outline-button editor-cover-drop" type="button"
        onClick={() => coverInput.current?.click()} onDragOver={allowFileDrop}
        onDrop={event => selectDroppedFile(event, coverFormats, chooseCover)}>
        {coverPreview ? <Image removeWrapper className="editor-cover-preview" src={coverPreview} alt="Предпросмотр обложки" /> : <Music2 size={20} />}
        <span>{coverPreview ? 'Заменить обложку' : 'Выбрать или перетащить обложку'}</span>
      </Button>
      {coverFile && <Button data-ui-plain className="editor-icon-button" type="button" aria-label="Убрать обложку" onClick={() => chooseCover(null)}><X size={17} /></Button>}
      <small>JPG, PNG или WebP · до 10 МБ</small>
    </div>
  )
  const renderMetadata = (yearField, metadata) => (
    <>
      <div className="editor-release">
        {coverControls}
        <div className="editor-tab-fields">{albumFields}{yearField}</div>
      </div>
      <Accordion isCompact className="editor-accordion" itemClasses={{ trigger: "editor-accordion-trigger", content: "editor-accordion-body" }}>
        <AccordionItem key="metadata" title="Темы, жанры и авторы">
          <div className="editor-accordion-content">{metadata}</div>
        </AccordionItem>
      </Accordion>
    </>
  )
  const properties = (
    <>
      <SongMetadataEditor renderMetadata={creating ? renderMetadata : undefined} key={`${songId ?? 'new'}:${session.profileId}`} songId={songId} session={session}
        fields={editor.metadataFields} onChange={!songId ? fields => commit(value => ({ ...value, metadataFields: fields })) : undefined}
        disabled={draftSaving || songDeleting}
        hasOtherChanges={() => Boolean(coverFile || audioFile || (mode === 'chordpro' && chordSourceRef.current !== initialChordSource.current) || JSON.stringify(toProposal(editorRef.current)) !== baselineProposal.current)} />
      {!versionMode && <>
      <Accordion isCompact className="editor-accordion" itemClasses={{ trigger: "editor-accordion-trigger", content: "editor-accordion-body" }}><AccordionItem key="section" title="Авторы и участники">
        <div className="editor-accordion-content editor-people-list">
          {(editor.people ?? []).map((person) => (
            <div className="editor-person-row" key={person.id}>
              <Select selectedKeys={[person.role]} onChange={(event) => commit((value) => ({ ...value, people: value.people.map((item) => item.id === person.id ? { ...item, role: event.target.value } : item) }))} aria-label="Роль участника">
                {['Автор текста', 'Автор музыки', 'Аранжировщик', 'Участник'].map((role) => <SelectItem key={role}>{role}</SelectItem>)}
              </Select>
              <Input variant="bordered" value={person.name} placeholder="Имя" onChange={(event) => commit((value) => ({ ...value, people: value.people.map((item) => item.id === person.id ? { ...item, name: event.target.value } : item) }))} aria-label="Имя автора или участника" />
              {(editor.people ?? []).length > 1 && <Button data-ui-plain className="editor-icon-button" type="button" aria-label="Удалить участника" onClick={() => commit((value) => ({ ...value, people: value.people.filter((item) => item.id !== person.id) }))}><X size={15} /></Button>}
            </div>
          ))}
          <Button data-ui-plain className="editor-text-button" type="button" onClick={() => addPerson()}><Plus size={15} /> Добавить участника</Button>
        </div>
      </AccordionItem></Accordion>

      <Accordion isCompact className="editor-accordion" itemClasses={{ trigger: "editor-accordion-trigger", content: "editor-accordion-body" }}><AccordionItem key="section" title="Переводы">
        <div className="editor-accordion-content editor-translations-list">
          {(editor.translations ?? []).map((translation) => (
            <div className="editor-translation" key={translation.id}>
              <div className="editor-translation-heading">
                <Select selectedKeys={[translation.languageId]} onChange={(event) => commit((value) => ({ ...value, translations: value.translations.map((item) => item.id === translation.id ? { ...item, languageId: event.target.value } : item) }))} aria-label="Язык перевода">
                  <SelectItem key="">Язык перевода</SelectItem>
                  {languages.map((language) => <SelectItem key={language.id}>{language.name}</SelectItem>)}
                </Select>
                <Button data-ui-plain className="editor-icon-button" type="button" aria-label="Удалить перевод" onClick={() => commit((value) => ({ ...value, translations: value.translations.filter((item) => item.id !== translation.id) }))}><X size={15} /></Button>
              </div>
              <Textarea disableAutosize variant="bordered" value={translation.text} placeholder="Текст перевода" onChange={(event) => commit((value) => ({ ...value, translations: value.translations.map((item) => item.id === translation.id ? { ...item, text: event.target.value } : item) }))} />
            </div>
          ))}
          <Button data-ui-plain className="editor-text-button" type="button" onClick={addTranslation}><Plus size={15} /> Добавить перевод</Button>
        </div>
      </AccordionItem></Accordion>

      </>}
    </>
  )
  const media = (
    <>
        <Accordion isCompact className="editor-accordion" itemClasses={{ trigger: "editor-accordion-trigger", content: "editor-accordion-body" }} defaultExpandedKeys={creating ? [] : ["section"]}><AccordionItem key="section" title="Видео">
          <div className="editor-accordion-content editor-video-links">
      {videoFields.map((url, index) => {
        const invalid = Boolean(url.trim()) && !isHttpVideoUrl(url)
        return <div className="editor-video-row" key={index}>
          <label htmlFor={`video-url-${index}`}>
            Ссылка на YouTube или другое видео {index + 1}
            <Input variant="bordered" id={`video-url-${index}`} type="url" value={url} placeholder="https://…"
              aria-invalid={invalid} aria-describedby={invalid ? `video-url-error-${index}` : undefined}
              onChange={(event) => commit((value) => ({ ...value, videoUrls: videoFields.map((item, position) => position === index ? event.target.value : item) }))} />
            {invalid && <span id={`video-url-error-${index}`} className="editor-import-error" role="alert">Укажите корректную HTTP/HTTPS-ссылку.</span>}
          </label>
          <Button data-ui-plain type="button" className="editor-icon-button" isDisabled={!editor.videoUrls.length} aria-label={`Удалить ссылку на видео ${index + 1}`}
            onClick={() => commit((value) => ({ ...value, videoUrls: value.videoUrls.filter((_, position) => position !== index) }))}><Trash2 size={18} /></Button>
        </div>
      })}
      <Button data-ui-plain type="button" className="editor-outline-button" onClick={() => commit((value) => ({ ...value, videoUrls: [...videoFields, ''] }))}><Plus size={18} /> Добавить ссылку</Button>
          </div>
        </AccordionItem></Accordion>
        <Accordion isCompact className="editor-accordion" itemClasses={{ trigger: "editor-accordion-trigger", content: "editor-accordion-body" }} defaultExpandedKeys={creating ? [] : ["section"]}><AccordionItem key="section" title="Музыкальные сервисы">
          <div className="editor-accordion-content editor-video-links">
            {MUSIC_SERVICES.map(service => {
              const url = editor.musicLinks?.[service.key] ?? ''
              const invalid = Boolean(url.trim()) && !isMusicLink(service.key, url)
              return <label key={service.key} htmlFor={`music-link-${service.key}`}>
                {service.label}
                <Input variant="bordered" id={`music-link-${service.key}`} type="url" value={url} placeholder="Прямая HTTPS-ссылка на трек" aria-invalid={invalid} aria-describedby={invalid ? `music-link-error-${service.key}` : undefined}
                  onChange={event => commit(value => ({ ...value, musicLinks: { ...value.musicLinks, [service.key]: event.target.value } }))} />
                {invalid && <span id={`music-link-error-${service.key}`} className="editor-import-error" role="alert">Укажите HTTPS-ссылку на {service.label}.</span>}
              </label>
            })}
          </div>
        </AccordionItem></Accordion>
    </>
  )
  const audioControls = (
    <div className="editor-accordion-content">
      <input ref={audioInput} type="file" hidden accept={audioFormats} onChange={(event) => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (file) setAudioFile(file)
      }} />
      <Button data-ui-plain className="editor-outline-button" type="button" onClick={() => audioInput.current?.click()} onDragOver={allowFileDrop} onDrop={event => selectDroppedFile(event, audioFormats, setAudioFile)}><Upload size={17} /> {audioFile ? 'Выбрать или перетащить новое аудио' : 'Выбрать или перетащить аудио'}</Button>
      {audioFile && <div className="editor-selected-file"><Music2 size={16} /><span>{audioFile.name}</span><Button data-ui-plain className="editor-icon-button" type="button" aria-label="Убрать аудио" onClick={() => setAudioFile(null)}><X size={15} /></Button></div>}
      {savedAudio && <p>Сохранённая запись{savedAudio.duration != null ? ` · ${formatDuration(savedAudio.duration)}` : ''}</p>}
      <small>MP3, WAV (PCM) или OGG (Vorbis) · до 50 МиБ. Выбранная запись загрузится при сохранении; существующая останется, если новую не выбирать.</small>
    </div>
  )
  const compositionHeading = (
    <div className="composition-heading">
      <h2 id="composition-title">Структура</h2>
      <Dropdown placement="bottom-end">
        <DropdownTrigger><Button data-ui-plain type="button" className="editor-outline-button"><Plus size={17} /> Секция</Button></DropdownTrigger>
        <DropdownMenu aria-label="Тип секции" onAction={addSection}>
          {SECTION_TYPES.map(type => <DropdownItem key={type}>{type}</DropdownItem>)}
        </DropdownMenu>
      </Dropdown>
    </div>
  )
  const lyrics = (
    <>
      <div className="editor-mode-bar">
        <Tabs
          aria-label="Режим редактора"
          selectedKey={mode}
          onSelectionChange={switchMode}
          isDisabled={draftSaving || Boolean(editor.coverPending)}
          classNames={{ base: 'editor-section-tabs' }}
        >
          <Tab key="visual" title="Визуальный" />
          <Tab key="chordpro" title="ChordPro" />
          {!songId && !importId ? <Tab key="cover" title="Кавер" /> : null}
          {!songId && !importId ? <Tab key="translation" title="Перевод" /> : null}
        </Tabs>
        {!versionMode && (
          <div className="editor-toolbar-group editor-history-controls">
            <Button data-ui-plain className="editor-icon-button" type="button" onClick={undo} isDisabled={!historyAvailability.undo} aria-label="Отменить действие" title="Отменить (Ctrl/Cmd+Z)"><Undo2 size={20} /></Button>
            <Button data-ui-plain className="editor-icon-button" type="button" onClick={redo} isDisabled={!historyAvailability.redo} aria-label="Повторить действие" title="Повторить (Ctrl/Cmd+Y)"><Redo2 size={20} /></Button>
            {creating && <Button data-ui-plain className="editor-icon-button" type="button"
              aria-label={expanded ? 'Свернуть редактор' : 'Расширить редактор'}
              aria-pressed={expanded} onPress={() => setExpanded(value => !value)}>
              {expanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </Button>}
          </div>
        )}
      </div>
      {songId && (editor.isCover || editor.isTranslation) && <div role="status">
        {editor.documentMode === 'original' ? <p>Слова, аккорды и структура загружены из оригинала: <Link href={`/song/${editor.sourceSongId}`}>{editor.sourceTitle}</Link>. После сохранения правок документа кавер будет использовать собственную копию. Сохранение остальных сведений не отключает наследование.</p> : <p>Используется собственный документ этой версии.</p>}
        <p>Сохранение изменяет только карточку версии (UUID: {songId}). Оригинал не изменяется.</p>
        {editor.documentMode === 'original' && documentSources.length > 1 && <label>Источник для редактирования <Select aria-label="Источник для редактирования" selectedKeys={[editor.sourceSongId]} isDisabled={draftSaving || savedDocumentMode('original', baselineDocument, createSongDocument(editor)) === 'own'} onChange={event => { const params = new URLSearchParams(searchParams); params.set('sourceId', event.target.value); setSearchParams(params, { replace: true }) }}>{documentSources.filter((item, index, list) => list.findIndex(other => other.songId === item.songId) === index).map(item => <SelectItem key={item.songId}>{item.title}</SelectItem>)}</Select></label>}
      </div>}
      <div className="editor-workbench">
        <section className="editor-main editor-workspace" aria-label="Текст и структура песни">
          {!versionMode && <div className="editor-toolbar">
            <div className="editor-toolbar-group">
              <Dropdown isOpen={chordMenuOpen} onOpenChange={setChordMenuOpen} placement="bottom-start">
                <DropdownTrigger><Button data-ui-plain className="editor-outline-button"><Plus size={18} /> Аккорд</Button></DropdownTrigger>
                <DropdownMenu aria-label="Выбрать аккорд" classNames={{ list: 'chord-menu' }} onAction={addChord}>
                  {CHORDS.map(chord => <DropdownItem key={chord}>{chord}</DropdownItem>)}
                </DropdownMenu>
              </Dropdown>
              <Button data-ui-plain className="editor-outline-button" type="button" onClick={() => importInput.current?.click()} onDragOver={allowFileDrop} onDrop={event => selectDroppedFile(event, chordProFormats, importChordPro)}>
                <Upload size={18} /> Импорт
              </Button>
              <input ref={importInput} type="file" hidden accept={chordProFormats} onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                importChordPro(file)
              }} />
            </div>
            {creating && mode !== 'chordpro' && compositionHeading}
          </div>}
          {importError && <p className="editor-import-error" role="alert">{importError}</p>}
          {versionMode ? (
            <section className="editor-original" aria-label="Оригинал версии">
              <h2>Выберите оригинальную версию трека</h2>
              <OriginalSearch selected={editor.coverOriginal} onSelect={song => commit(value => ({ ...value, coverOriginal: song }))} busy={draftSaving || Boolean(editor.coverPending)} />
              <ApiState state={coverOriginalState} />
              {coverOriginalState.data && <div aria-label="Предпросмотр оригинала">
                {coverOriginalState.data.document.performanceOrder.map(appearance => {
                  const section = coverOriginalState.data.document.sections.find(item => item.id === appearance.sectionId)
                  return <section key={appearance.id}><h3>{section.label}</h3>{section.lines.map(line => <pre key={line.id} style={{ whiteSpace: 'pre-wrap' }}>{line.chords.map(chord => chord.symbol).join(' ')}{line.chords.length ? '\n' : ''}{line.text}</pre>)}</section>
                })}
              </div>}
            </section>
          ) : mode === 'chordpro' ? (
            <label className="chordpro-editor-label">
              ChordPro
              <Textarea disableAutosize classNames={{ inputWrapper: "ui-field-frame", input: "chordpro-editor" }} value={chordSource} onChange={(event) => { chordSourceRef.current = event.target.value; setChordSource(event.target.value) }} spellCheck="false" />
            </label>
          ) : (
            <div className={creating ? "editor-document" : undefined}>
              <div className="editor-sections" aria-label="Секции песни">
                {editor.sections.map((section) => (
                  <article
                    key={section.id}
                    className={`editor-section-card${draggedSectionId === section.id ? ' dragging' : ''}`}
                    draggable={!chordDrag}
                    onDragStart={event => {
                      event.dataTransfer.setData('application/x-livechords-section', section.id)
                      setDraggedSectionId(section.id)
                    }}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => reorderSections(draggedSectionId, section.id)}
                    onDragEnd={() => { setDraggedSectionId(null); setDropTargetId(null) }}
                    onFocus={() => {
                      if (editorRef.current.activeSectionId !== section.id) commit((value) => ({ ...value, activeSectionId: section.id }))
                    }}
                  >
                    <header className="editor-section-heading">
                      <GripVertical className="section-drag-handle" size={17} aria-label="Перетащите, чтобы изменить порядок" />
                      <Input classNames={{ inputWrapper: "ui-field-frame", input: "section-name-input" }} aria-label="Название секции" value={section.name} onChange={(event) => renameSection(section.id, event.target.value)} />
                      <span className="section-line-count">{section.lines.length} {lineCountLabel(section.lines.length)}</span>
                      <Button data-ui-plain className="editor-icon-button section-collapse-button" type="button" onClick={() => toggleCollapsed(section.id)} aria-label={section.collapsed ? 'Развернуть секцию' : 'Свернуть секцию'} aria-expanded={!section.collapsed}>
                        <ChevronDown size={20} />
                      </Button>
                      <Dropdown placement="bottom-end">
                        <DropdownTrigger>
                          <Button data-ui-plain className="editor-icon-button" aria-label={`Действия для секции ${section.name}`}>
                            <MoreHorizontal size={20} />
                          </Button>
                        </DropdownTrigger>
                        <DropdownMenu aria-label="Действия для секции">
                          <DropdownItem key="line" onPress={() => addLine(section.id)}>Добавить строку</DropdownItem>
                          <DropdownItem key="order" onPress={() => addCompositionLink(section.id)}>Добавить в порядок исполнения</DropdownItem>
                          <DropdownItem key="duplicate" onPress={() => duplicateSection(section.id)}>Дублировать секцию</DropdownItem>
                          {editor.sections.length > 1 ? <DropdownItem key="delete" color="danger" onPress={() => deleteSection(section.id)}>Удалить секцию</DropdownItem> : null}
                        </DropdownMenu>
                      </Dropdown>
                    </header>
                    {!section.collapsed && (
                      <div className="editor-section-content">
                        {section.lines.map((line) => (
                          <div className="editor-lyric-row" key={line.id}>
                            <div className={`editor-chord-row${line.text.trim() ? '' : ' editor-chord-row-instrumental'}`} aria-label={line.chords.length ? `Аккорды: ${line.chords.map((chord) => chord.name).join(', ')}` : undefined}>
                              {line.chords.map((chord) => (
                                <span className={`editor-chord-chip${chordDrag?.chordId === chord.id ? ' chord-dragging' : ''}`} key={chord.id}
                                  onPointerDown={(event) => startChordDrag(event, section.id, line, chord)}
                                  onPointerMove={moveChordDrag}
                                  onPointerUp={finishChordDrag}
                                  onPointerCancel={(event) => finishChordDrag(event, true)}
                                  onLostPointerCapture={(event) => finishChordDrag(event, true)}
                                  onDragStart={(event) => { event.preventDefault(); event.stopPropagation() }}>
                                  <span className="editor-chord-prefix" aria-hidden="true">{line.text.slice(0, chordDrag?.chordId === chord.id ? chordDrag.position : chord.position)}</span>
                                  <span className="editor-chord-label">{chord.name}</span>
                                  <Button data-ui-plain type="button" aria-label={`Удалить аккорд ${chord.name}`} onClick={() => commit((value) => updateLineInSection(value, section.id, line.id, (item) => ({ ...item, chords: item.chords.filter((entry) => entry.id !== chord.id) })))}><X size={11} /></Button>
                                </span>
                              ))}
                            </div>
                            <Input classNames={{ inputWrapper: "ui-field-frame", input: "editor-lyric-input" }}
                              ref={(element) => { if (element) lineInputs.current[line.id] = element }}
                              value={line.text}
                              placeholder="Введите строку песни"
                              aria-label={`Строка песни ${section.name}`}
                              onFocus={(event) => {
                                commit((value) => ({ ...value, activeSectionId: section.id }))
                                lastFocus.current = { sectionId: section.id, lineId: line.id, position: event.target.selectionStart ?? 0 }
                              }}
                              onSelect={(event) => { lastFocus.current = { sectionId: section.id, lineId: line.id, position: event.target.selectionStart ?? 0 } }}
                              onChange={(event) => commit((value) => updateLineInSection(value, section.id, line.id, (item) => ({
                                ...item,
                                text: event.target.value,
                                chords: item.chords.map((chord) => ({ ...chord, position: Math.min(chord.position, event.target.value.length) })),
                              })))}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  event.preventDefault()
                                  addLine(section.id)
                                }
                              }}
                            />
                          </div>
                        ))}
                        <Button data-ui-plain className="editor-add-line" type="button" onClick={() => addLine(section.id)}><Plus size={15} /> Добавить строку</Button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
              <section className="composition-section" aria-labelledby="composition-title">
                {!creating && compositionHeading}
                <div className="composition-layout">
                  <div className="composition-column"
                    onDragOver={event => {
                      if (!draggedSectionId) return
                      event.preventDefault()
                      event.dataTransfer.dropEffect = 'copy'
                    }}
                    onDrop={event => {
                      if (!draggedSectionId) return
                      event.preventDefault()
                      addCompositionLink(draggedSectionId, event.target.closest('[data-sequence-id]')?.dataset.sequenceId)
                      setDraggedSectionId(null)
                    }}>
                    <ol className="composition-track" aria-label="Порядок исполнения">
                      {editor.composition.map((item, index) => {
                        const section = editor.sections.find((candidate) => candidate.id === item.sectionId)
                        if (!section) return null
                        const selected = editor.selectedSequenceId === item.id
                        const target = dropTargetId === item.id && draggedSequenceId !== item.id
                        const movingDown = target && draggedSequenceId && editor.composition.findIndex(entry => entry.id === draggedSequenceId) < index
                        return (
                          <li
                            key={item.id}
                            data-sequence-id={item.id}
                            data-insert={target ? (movingDown ? 'after' : 'before') : undefined}
                            onDragLeave={event => {
                              if (!event.currentTarget.contains(event.relatedTarget)) setDropTargetId(null)
                            }}
                            draggable
                            className={draggedSequenceId === item.id ? 'composition-row is-dragging' : 'composition-row'}
                            onDragStart={event => {
                              event.dataTransfer.setData('application/x-livechords-sequence', item.id)
                              event.dataTransfer.effectAllowed = 'move'
                              setDraggedSequenceId(item.id)
                            }}
                            onDragOver={event => {
                              if (draggedSequenceId || draggedSectionId) setDropTargetId(item.id)
                              if (!draggedSequenceId) return
                              event.preventDefault()
                              event.dataTransfer.dropEffect = 'move'
                            }}
                            onDrop={event => {
                              if (!draggedSequenceId) return
                              event.preventDefault()
                              reorderSequence(event.dataTransfer.getData('application/x-livechords-sequence'), item.id)
                              setDraggedSequenceId(null)
                            }}
                            onDragEnd={() => { setDraggedSequenceId(null); setDropTargetId(null) }}
                          >
                            <GripVertical size={17} aria-hidden="true" />
                            <Button data-ui-plain type="button" className={`composition-chip${selected ? ' selected' : ''}`}
                              onPress={() => commit(value => ({ ...value, selectedSequenceId: item.id, activeSectionId: item.sectionId }))}
                              aria-pressed={selected}>
                              <span>{index + 1}</span> <span className="truncate">{section.name || 'Секция'}</span>
                            </Button>
                            <div className="composition-row-actions" role="group" aria-label={`Действия: ${section.name}, позиция ${index + 1}`}>
                              <Button isIconOnly size="sm" variant="light" aria-label="Копировать в порядке исполнения"
                                onPress={() => addCompositionLink(item.sectionId, editor.composition[index + 1]?.id)}><Copy size={15} /></Button>
                              <Button isIconOnly size="sm" variant="light" color="danger" aria-label="Убрать из порядка"
                                onPress={() => removeSequenceLink(item.id)}><Trash2 size={15} /></Button>
                              <Button isIconOnly size="sm" variant="light" aria-label="Переместить вверх" isDisabled={index === 0}
                                onPress={() => reorderSequence(item.id, editor.composition[index - 1].id)}><ChevronUp size={17} /></Button>
                              <Button isIconOnly size="sm" variant="light" aria-label="Переместить вниз" isDisabled={index === editor.composition.length - 1}
                                onPress={() => reorderSequence(item.id, editor.composition[index + 1].id)}><ChevronDown size={17} /></Button>
                            </div>
                          </li>
                        )
                      })}
                    </ol>
                    <p className="composition-empty">{editor.composition.length ? 'Перетаскивайте секции, чтобы изменить порядок исполнения.' : 'Перетащите сюда секцию из редактора.'}</p>
                  </div>
                </div>
                {editor.structureText.trim() && <p className="composition-note">{editor.structureText}</p>}
              </section>
            </div>
          )}
        </section>
      </div>
    </>
  )

  return (
    <main className={`page-container editor-page song-editor-page${creating ? " editor-create" : ""}`}>
      <div className="page-title-row editor-page-title">
        <div>
          <h1>Редактор песни</h1>
          {(draftSaving || draftError || draftMessage) && (
            <p role={draftError ? 'alert' : 'status'}>{draftSaving ? 'Сохранение…' : draftError || draftMessage}</p>
          )}
        </div>
        {creating && titleField}
        <div className="editor-header-actions">
          {creating && <>
            <Button data-ui-plain type="button" className="editor-outline-button" onPress={() => setPreviewOpen(true)}>
              <Eye size={17} /> Предпросмотр
            </Button>
            <Modal size="xs" isOpen={previewOpen} onClose={() => setPreviewOpen(false)}>
              <ModalContent>
                <ModalHeader>Предпросмотр карточки</ModalHeader>
                <ModalBody className="pb-6">
                  <SongCard preview song={{ title: editor.title.trim() || 'Название песни', artistName, coverUrl: coverPreview }} />
                </ModalBody>
              </ModalContent>
            </Modal>
          </>}
          {songId && <Button data-ui-plain type="button" className="editor-outline-button danger-outline" onClick={deleteCurrentSong} isDisabled={songDeleting || draftSaving}>
            <Trash2 size={16} /> {songDeleting ? 'Удаление…' : 'Удалить песню'}
          </Button>}
          <Button data-ui-plain type="button" className="editor-outline-button editor-save-button" onClick={saveCurrentDraft} isDisabled={draftSaving || songDeleting || Boolean(pendingAlbum)}>
            {draftSaving ? 'Сохранение…' : editor.coverPending ? 'Повторить добавление связи' : 'Сохранить'}
          </Button>
          {creating && <EditorTour key={session.profileId} profileId={session.profileId} mode={mode} expanded={expanded} />}
        </div>
      </div>

      {pendingAlbum && <div>
        <p role="alert">Песня опубликована, но не добавлена в «{pendingAlbum.album.title}». {pendingAlbum.error}</p>
        <Button type="button" onPress={retryAlbum} isLoading={draftSaving} isDisabled={songDeleting}>
          Повторить добавление в альбом
        </Button>
        <Button type="button" variant="light" onPress={() => { setAlbumFailure(null); setAlbumChoice(null) }}
          isDisabled={draftSaving || pendingAlbum.version}>
          Отменить привязку
        </Button>
        {pendingAlbum.version && <Link href={`/song/${pendingAlbum.songId}`}>Открыть опубликованную песню</Link>}
      </div>}
      {songId && <p><Link href={`/song/${songId}`}>Открыть песню в каталоге</Link></p>}
      {importId && importAudioError && <p role="alert">Аудиофайл из архива не прошёл проверку и не будет прикреплён. Загрузите другой файл или сохраните песню без аудио. <Link href={importAudioError} download="Исходное аудио.mp3">Скачать исходный MP3</Link></p>}
      {importId && importWarnings.length > 0 && <Accordion isCompact><AccordionItem key="section" title={<> Предупреждения по аккордам ({importWarnings.length})</>}><ul>{importWarnings.map((warning, index) => <li key={index}>{warning.symbol} — проверьте аккорд. Секция: {warning.sectionId}, строка: {warning.lineId}.</li>)}</ul></AccordionItem></Accordion>}
      {editor.coverPending && <p role="status">Карточка версии уже сохранена с установленным признаком. Повтор добавит только связь с оригиналом. <Link href={`/song/${editor.coverPending.songId}`}>Открыть сохранённую карточку</Link></p>}
      <fieldset ref={stepsRef} disabled={draftSaving || Boolean(editor.coverPending)} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
      {creating ? (
        <div className="editor-create-layout editor-settings editor-details-fields" data-expanded={expanded && !versionMode}>
          <div className="editor-tab-fields">
            <section className="music-settings" aria-label="Музыкальные параметры">
              {artistField}
              {!versionMode && <>{keyField}{rhythmFields}</>}
            </section>
            {lyrics}
          </div>
          <aside className="editor-tab-fields editor-properties">
            <h2>Свойства песни</h2>
            {properties}
            <Accordion isCompact className="editor-accordion editor-audio-tour" itemClasses={{ trigger: "editor-accordion-trigger", content: "editor-accordion-body" }}>
              <AccordionItem key="audio" title="Аудиодорожка">{audioControls}</AccordionItem>
            </Accordion>
            {media}
          </aside>
        </div>
      ) : <>
      <Tabs
        aria-label="Шаги настройки песни"
        variant="underlined"
        color="primary"
        isVertical={false}
        selectedKey={activeTab}
        onSelectionChange={selectStep}
        destroyInactiveTabPanel={false}
        classNames={{
          base: 'editor-section-tabs editor-primary-tabs',
          tabList: 'editor-primary-tab-list',
          tab: 'editor-primary-tab',
          tabContent: 'editor-primary-tab-label',
          cursor: 'editor-primary-tab-indicator',
          panel: 'editor-tab-panel',
        }}
      >
        <Tab key="details" title="1. Данные о песне">
          <div className="editor-settings editor-tab-fields editor-details-fields">
            <section className="editor-metadata" aria-label="Основные сведения о песне">
              {titleField}
              {artistField}
              {importId && !editor.artistId && <label>
                Имя исполнителя из архива
                <Input size="sm" variant="bordered" aria-label="Имя исполнителя из архива" value={editor.artistName ?? ''} maxLength={200} onChange={event => commit(value => ({ ...value, artistName: event.target.value }))} placeholder="Можно выбрать исполнителя в списке выше" />
              </label>}
              {albumFields}
            </section>

          {!versionMode && <section className="music-settings" aria-labelledby="music-settings-title">
            <h2 id="music-settings-title">Музыкальные параметры</h2>
            {rhythmFields}
            {keyField}
          </section>}

          {properties}
          </div>
        </Tab>
        <Tab key="lyrics" title="2. Слова и аккорды">
          {lyrics}
        </Tab>
        <Tab key="media" title="3. Медиа">
          <div className="editor-settings editor-tab-fields">
          {media}
          <Accordion isCompact className="editor-accordion" itemClasses={{ trigger: "editor-accordion-trigger", content: "editor-accordion-body" }} defaultExpandedKeys={["section"]}><AccordionItem key="section" title="Обложка">
            {coverControls}
          </AccordionItem></Accordion>

          <section className="editor-accordion editor-audio-section" aria-labelledby="editor-audio-title">
            <h2 id="editor-audio-title" className="editor-accordion-trigger">Аудиодорожка</h2>
            {audioControls}
          </section>

          </div>
        </Tab>
      </Tabs>
      <div className="editor-step-actions">
        {activeTab !== 'details' && <Button type="button" variant="bordered" onPress={() => selectStep(activeTab === 'media' ? 'lyrics' : 'details', true)}>
          Назад
        </Button>}
        {activeTab === 'media'
          ? <Button type="button" color="primary" onPress={saveCurrentDraft} isDisabled={draftSaving || songDeleting || Boolean(pendingAlbum)}>
              Сохранить
            </Button>
          : <Button type="button" color="primary" onPress={() => selectStep(activeTab === 'details' ? 'lyrics' : 'media', true)}>
              Далее
            </Button>}
      </div>
      </>}
      </fieldset>
      <span className="editor-sr-only" aria-live="polite">{selectedSection ? `Выбрана секция ${selectedSection.name}, позиция ${selectedSequenceIndex + 1} из ${editor.composition.length}` : ''}</span>
      <span className="editor-sr-only" aria-live="polite">{artistName ? `Исполнитель: ${artistName}` : ''}</span>
    </main>
  )
}
