import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  ListOrdered,
  MoreHorizontal,
  Music2,
  Plus,
  Redo2,
  Repeat2,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react'
import usePublic from '../api/usePublic.js'
import { catalogPath, getPublic } from '../api/public.js'
import ApiState from '../components/ApiState.jsx'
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

function initialEditor() {
  const section = makeSection()
  const firstAppearance = { id: makeId(), sectionId: section.id }
  return {
    videoUrls: [],
    musicLinks: {},
    title: '',
    artistId: '',
    languageId: '',
    key: 'D',
    bpm: '',
    timeSignature: '4/4',
    sections: [section],
    composition: [firstAppearance],
    activeSectionId: section.id,
    selectedSequenceId: firstAppearance.id,
    arrangementMode: 'automatic',
    people: [{ id: makeId(), role: 'Автор текста', name: '' }],
    translations: [],
  }
}

function loadEditor() {
  const fallback = initialEditor()
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (!saved || !Array.isArray(saved.sections) || !saved.sections.length) return fallback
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
    return { ...fallback, ...saved, youtubeUrl: null, videoUrls: getSongVideoUrls(saved), sections, composition }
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

function parseChordPro(source, current) {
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

  const normalizedSections = sections.map((section) => ({
    ...section,
    lines: section.lines.length ? section.lines : [makeLine()],
  }))
  const composition = normalizedSections.map((section) => ({ id: makeId(), sectionId: section.id }))
  const next = {
    ...current,
    title,
    key: KEYS.includes(key) ? key : current.key,
    bpm: /^\d{1,3}$/.test(String(bpm)) ? String(bpm) : '',
    timeSignature: ['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '12/8'].includes(timeSignature) ? timeSignature : '4/4',
    sections: normalizedSections.length ? normalizedSections : [makeSection()],
    composition,
    activeSectionId: normalizedSections[0]?.id ?? current.activeSectionId,
    selectedSequenceId: composition[0]?.id ?? null,
    arrangementMode: 'automatic',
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
  const [baselineDocument, setBaselineDocument] = useState(null)
  const loadedSource = useRef('')
  const [documentSources, setDocumentSources] = useState([])
  const saving = useRef(false)
  const [draftMessage, setDraftMessage] = useState('')
  const [draftError, setDraftError] = useState('')
  const [mode, setMode] = useState(() => editor.coverPending?.relationType ?? editor.creationMode ?? (editor.coverOriginal ? 'cover' : 'visual'))
  const [chordSource, setChordSource] = useState('')
  const chordSourceRef = useRef('')
  const initialChordSource = useRef('')
  const [sectionMenuOpen, setSectionMenuOpen] = useState(false)
  const [openSectionMenu, setOpenSectionMenu] = useState(null)
  const [chordMenuOpen, setChordMenuOpen] = useState(false)
  const [draggedSectionId, setDraggedSectionId] = useState(null)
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
  const artistState = usePublic(catalogPath('artists', { limit: 100 }))
  const languageState = usePublic('/api/languages')
  const artists = artistState.data?.items ?? []
  const languages = languageState.data ?? []
  const versionMode = mode === 'cover' || mode === 'translation'
  const coverOriginalState = usePublic(versionMode && editor.coverOriginal?.id ? `/api/songs/${encodeURIComponent(editor.coverOriginal.id)}` : null)
  const selectedSequence = editor.composition.find((item) => item.id === editor.selectedSequenceId)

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
        const restored = { ...initialEditor(), title: song.title, artistId: song.artistId ?? '', artistName: song.artistName ?? '',
          isCover: song.isCover, isTranslation: song.isTranslation, documentMode, sourceTitle: song.sourceTitle, sourceSongId: song.sourceSongId,
          languageId: song.languageId, key: song.musicalKey ?? 'Не указана', bpm: song.bpm == null ? '' : String(song.bpm),
          timeSignature: song.timeSignature ?? '4/4', youtubeUrl: null, videoUrls: getSongVideoUrls(song), musicLinks: song.musicLinks ?? {},
          sections, composition: documentSong.document.performanceOrder, activeSectionId: sections[0]?.id,
          selectedSequenceId: documentSong.document.performanceOrder[0]?.id ?? null, arrangementMode: 'manual' }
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

  async function saveCurrentDraft() {
    if (!session?.csrfToken || !session.canPrepare || saving.current || songDeleting) return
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
      if (!current.title.trim() || !current.languageId) throw new Error('Укажите название песни и язык.')
      if (songLoading || loadError || (songId && loadedSong.current !== songId)) throw new Error('Сначала загрузите песню для редактирования.')
      if (normalizeVideoUrls(current.videoUrls).some((url) => !isHttpVideoUrl(url))) throw new Error('Исправьте ссылки на видео: укажите корректные HTTP/HTTPS-ссылки.')
      if (importId && !current.artistId && current.artistName?.trim()) {
        const artistId = await resolveImportArtist(current.artistName.trim(), session.csrfToken)
        if (loadedSong.current !== expectedLoad) return
        current = { ...current, artistId }
        commit(value => ({ ...value, artistId }))
      }
      const proposal = toProposal(current)
      proposal.documentMode = savedDocumentMode(current.documentMode, baselineDocument, proposal.document)
      const saved = await savePublishedSong(targetId, proposal, coverFile, audioFile, session.csrfToken, !record)
      if (loadedSong.current !== expectedLoad) return
      savedRecord.current = { id: saved.id, version: saved.version }
      setBaselineDocument(proposal.document)
      const persisted = { ...editorRef.current, documentMode: proposal.documentMode }
      editorRef.current = persisted
      setEditor(persisted)
      setCoverFile(null)
      setAudioFile(null)
      const refreshed = await fetch(`/api/songs/${encodeURIComponent(saved.id)}`, { headers: { Accept: 'application/json' } })
      if (!refreshed.ok) throw new Error(`Песня сохранена, но не удалось обновить карточку (HTTP ${refreshed.status}).`)
      const savedSong = await refreshed.json()
      if (loadedSong.current !== expectedLoad) return
      setSavedAudio(savedSong.audioUrl ? { url: savedSong.audioUrl, duration: savedSong.audioDurationSeconds } : null)
      loadedSong.current = saved.id
      try { window.localStorage.removeItem(STORAGE_KEY) } catch { /* Публикация не зависит от локального хранилища. */ }
      setSearchParams({ songId: saved.id, ...(proposal.documentMode === 'original' && current.sourceSongId ? { sourceId: current.sourceSongId } : {}) }, { replace: true })
      setDraftMessage('Песня опубликована в каталоге')
    } catch (error) { if (loadedSong.current === expectedLoad) setDraftError(error.message) }
    finally { saving.current = false; setDraftSaving(false) }
  }

  async function saveCurrentCover() {
    const current = editorRef.current
    saving.current = true
    setDraftSaving(true)
    setDraftError('')
    try {
      if (!current.coverPending && (!current.title.trim() || !current.languageId || !current.coverOriginal)) {
        throw new Error('Укажите название, язык и оригинал версии.')
      }
      const id = await saveCover({
        relationType: mode, pending: current.coverPending, originalId: current.coverOriginal?.id,
        proposal: toProposal(current), coverFile, audioFile, csrfToken: session.csrfToken,
        onSaved: checkpoint => {
          const next = { ...editorRef.current, coverPending: checkpoint }
          editorRef.current = next
          setEditor(next)
          try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)) } catch { /* Повтор в текущей вкладке сохранён в памяти. */ }
          setCoverFile(null)
          setAudioFile(null)
        },
      })
      try { window.localStorage.removeItem(STORAGE_KEY) } catch { /* Публикация не зависит от локального хранилища. */ }
      navigate(`/song/${id}`)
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
    const appearance = { id: makeId(), sectionId: section.id }
    commit((value) => ({
      ...value,
      sections: [...value.sections, section],
      composition: value.arrangementMode === 'automatic'
        ? [...value.composition, appearance]
        : value.composition,
      activeSectionId: section.id,
      selectedSequenceId: value.arrangementMode === 'automatic' ? appearance.id : value.selectedSequenceId,
    }))
    setSectionMenuOpen(false)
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

  function addCompositionLink(sectionId) {
    const item = { id: makeId(), sectionId }
    commit((value) => ({ ...value, composition: [...value.composition, item], selectedSequenceId: item.id, activeSectionId: sectionId, arrangementMode: 'manual' }))
  }

  function moveSequence(direction) {
    if (!selectedSequence) return
    commit((value) => {
      const index = value.composition.findIndex((item) => item.id === selectedSequence.id)
      const nextIndex = index + direction
      if (nextIndex < 0 || nextIndex >= value.composition.length) return value
      const composition = [...value.composition]
      ;[composition[index], composition[nextIndex]] = [composition[nextIndex], composition[index]]
      return { ...value, composition, arrangementMode: 'manual' }
    })
  }

  function repeatSequence() {
    if (!selectedSequence) return
    const copy = { id: makeId(), sectionId: selectedSequence.sectionId }
    commit((value) => {
      const index = value.composition.findIndex((item) => item.id === selectedSequence.id)
      const composition = [...value.composition]
      composition.splice(index + 1, 0, copy)
      return { ...value, composition, selectedSequenceId: copy.id, arrangementMode: 'manual' }
    })
  }

  function removeSequenceLink() {
    if (!selectedSequence) return
    commit((value) => ({
      ...value,
      composition: value.composition.filter((item) => item.id !== selectedSequence.id),
      selectedSequenceId: null,
      arrangementMode: 'manual',
    }))
  }

  function setAutomaticArrangement() {
    commit((value) => {
      const composition = value.sections.map((section) => ({ id: makeId(), sectionId: section.id }))
      return { ...value, arrangementMode: 'automatic', composition, selectedSequenceId: composition[0]?.id ?? null }
    })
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
      if (value.arrangementMode !== 'automatic') return { ...value, sections }
      const composition = sections.map((section) => ({ id: makeId(), sectionId: section.id }))
      return { ...value, sections, composition, selectedSequenceId: composition[0]?.id ?? null }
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
      const nextComposition = value.arrangementMode === 'automatic'
        ? sections.map((section) => ({ id: makeId(), sectionId: section.id }))
        : composition
      return {
        ...value,
        sections,
        composition: nextComposition,
        activeSectionId: value.activeSectionId === sectionId ? sections[0].id : value.activeSectionId,
        selectedSequenceId: nextComposition[0]?.id ?? null,
      }
    })
    setOpenSectionMenu(null)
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
      const composition = value.arrangementMode === 'automatic'
        ? sections.map((section) => ({ id: makeId(), sectionId: section.id }))
        : value.composition
      return {
        ...value,
        sections,
        composition,
        activeSectionId: clone.id,
        selectedSequenceId: value.arrangementMode === 'automatic' ? composition.find((item) => item.sectionId === clone.id)?.id ?? null : value.selectedSequenceId,
      }
    })
    setOpenSectionMenu(null)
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

  async function importChordPro(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setImportError('')
    try {
      const source = await file.text()
      chordSourceRef.current = source
      setChordSource(source)
      commit(parseChordPro(source, editorRef.current))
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
    return { schemaVersion: 1, sections, performanceOrder }
  }

  function toProposal(value) {
    return {
      ...songFlags(value),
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

  const selectedSection = editor.sections.find((section) => section.id === selectedSequence?.sectionId)
  const artistName = artists.find((artist) => artist.id === editor.artistId)?.name

  if (authLoading || !session || !session.canPrepare || !session.adminActive) {
    return <main className="page-container editor-page song-editor-page">
      <h1>Редактор песни</h1>
      <p>{authLoading ? 'Проверка Live ID…' : authError || (!session ? 'Войдите в Live ID, чтобы создавать и редактировать песни.' : !session.canPrepare ? 'У аккаунта нет права подготовки песен.' : stepUpError || 'Требуется административная MFA-проверка. Переходим к подтверждению…')}</p>
      {!authLoading && !session && <button type="button" className="editor-outline-button" onClick={() => login('/editor')}>Войти в Live ID</button>}
      {stepUpError && session?.canPrepare && <button type="button" className="editor-outline-button" onClick={() => { stepUpStarted.current = false; setStepUpError(''); beginAdminStepUp(session.csrfToken, `${window.location.pathname}${window.location.search}${window.location.hash}`).catch((error) => setStepUpError(error.message)) }}>Повторить MFA-проверку</button>}
    </main>
  }

  if (songLoading || loadError) return <main className="page-container editor-page song-editor-page"><h1>Редактор песни</h1><p role="status">{loadError || 'Загрузка песни…'}</p><Link to="/musics">Вернуться в каталог</Link></main>

  return (
    <main className="page-container editor-page song-editor-page">
      <div className="page-title-row editor-page-title">
        <div>
          <h1>Редактор песни</h1>
          <p role={draftError ? 'alert' : 'status'}>{draftSaving ? 'Сохранение…' : draftError || draftMessage || 'Сохраните изменения кнопкой «Сохранить».'}</p>
        </div>
        <div className="editor-header-actions">
          {songId && <button type="button" className="editor-outline-button danger-outline" onClick={deleteCurrentSong} disabled={songDeleting || draftSaving}>
            <Trash2 size={16} /> {songDeleting ? 'Удаление…' : 'Удалить песню'}
          </button>}
          <button type="button" className="editor-outline-button editor-save-button" onClick={saveCurrentDraft} disabled={draftSaving || songDeleting}>
            {draftSaving ? 'Сохранение…' : editor.coverPending ? 'Повторить добавление связи' : 'Сохранить'}
          </button>
        </div>
      </div>

      {songId && <p><Link to={`/song/${songId}`}>Открыть песню в каталоге</Link></p>}
      {importId && importAudioError && <p role="alert">Аудиофайл из архива не прошёл проверку и не будет прикреплён. Загрузите другой файл или сохраните песню без аудио. <a href={importAudioError} download="Исходное аудио.mp3">Скачать исходный MP3</a></p>}
      {importId && importWarnings.length > 0 && <details><summary>Предупреждения по аккордам ({importWarnings.length})</summary><ul>{importWarnings.map((warning, index) => <li key={index}>{warning.symbol} — проверьте аккорд. Секция: {warning.sectionId}, строка: {warning.lineId}.</li>)}</ul></details>}
      <div className="editor-mode-switch" role="tablist" aria-label="Режим редактора">
        <button type="button" role="tab" aria-selected={mode === 'visual'} className={mode === 'visual' ? 'active' : ''} disabled={draftSaving || Boolean(editor.coverPending)} onClick={() => switchMode('visual')}>Визуальный</button>
        <button type="button" role="tab" aria-selected={mode === 'chordpro'} className={mode === 'chordpro' ? 'active' : ''} disabled={draftSaving || Boolean(editor.coverPending)} onClick={() => switchMode('chordpro')}>ChordPro</button>
        {!songId && !importId && <>
          <button type="button" role="tab" aria-selected={mode === 'cover'} className={mode === 'cover' ? 'active' : ''} disabled={draftSaving || Boolean(editor.coverPending)} onClick={() => switchMode('cover')}>Кавер</button>
          <button type="button" role="tab" aria-selected={mode === 'translation'} className={mode === 'translation' ? 'active' : ''} disabled={draftSaving || Boolean(editor.coverPending)} onClick={() => switchMode('translation')}>Перевод</button>
        </>}
      </div>
      {editor.coverPending && <p role="status">Карточка версии уже сохранена с установленным признаком. Повтор добавит только связь с оригиналом. <Link to={`/song/${editor.coverPending.songId}`}>Открыть сохранённую карточку</Link></p>}
      <fieldset disabled={draftSaving || Boolean(editor.coverPending)} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
      <section className="editor-metadata" aria-label="Основные сведения о песне">
        <label className="editor-title-field">
          Название песни
          <input value={editor.title} onChange={(event) => commit((value) => ({ ...value, title: event.target.value }))} placeholder="Например, Свет внутри" />
        </label>
        <label>
          Исполнитель
          <select value={editor.artistId} onChange={(event) => commit((value) => ({ ...value, artistId: event.target.value }))}>
            <option value="">{editor.artistName && !editor.artistId ? `${editor.artistName} — из архива, проверьте перед сохранением` : 'Выберите исполнителя'}</option>
            {editor.artistId && editor.artistName && !artists.some(artist => artist.id === editor.artistId) && <option value={editor.artistId}>{editor.artistName}</option>}
            {artists.map((artist) => <option key={artist.id} value={artist.id}>{artist.name}</option>)}
          </select>
        </label>
        {importId && !editor.artistId && <label>
          Имя исполнителя из архива
          <input value={editor.artistName ?? ''} maxLength={200} onChange={event => commit(value => ({ ...value, artistName: event.target.value }))} placeholder="Можно выбрать исполнителя в списке выше" />
        </label>}
        <label>
          Язык песни
          <select value={editor.languageId} onChange={(event) => commit((value) => ({ ...value, languageId: event.target.value }))}>
            <option value="">Выберите язык</option>
            {languages.map((language) => <option key={language.id} value={language.id}>{language.name}</option>)}
          </select>
        </label>
        <ApiState state={artistState} empty={false} />
        <ApiState state={languageState} empty={false} />
      </section>



      <fieldset style={{ border: 0, padding: '12px 0' }}>
        <legend>Признаки карточки</legend>
        <label><input type="checkbox" checked={mode === 'cover' || editor.isCover === true} disabled={mode === 'cover' || (Boolean(songId) && typeof editor.isCover !== 'boolean')} onChange={event => commit(value => ({ ...value, isCover: event.target.checked }))} /> Кавер</label>
        <label><input type="checkbox" checked={mode === 'translation' || editor.isTranslation === true} disabled={mode === 'translation' || (Boolean(songId) && typeof editor.isTranslation !== 'boolean')} onChange={event => commit(value => ({ ...value, isTranslation: event.target.checked }))} /> Перевод</label>
      </fieldset>
      {songId && (editor.isCover || editor.isTranslation) && <div role="status">
        {editor.documentMode === 'original' ? <p>Слова, аккорды и структура загружены из оригинала: <Link to={`/song/${editor.sourceSongId}`}>{editor.sourceTitle}</Link>. После сохранения правок документа кавер будет использовать собственную копию. Сохранение остальных сведений не отключает наследование.</p> : <p>Используется собственный документ этой версии.</p>}
        <p>Сохранение изменяет только карточку версии (UUID: {songId}). Оригинал не изменяется.</p>
        {editor.documentMode === 'original' && documentSources.length > 1 && <label>Источник для редактирования <select value={editor.sourceSongId} disabled={draftSaving || savedDocumentMode('original', baselineDocument, createSongDocument(editor)) === 'own'} onChange={event => { const params = new URLSearchParams(searchParams); params.set('sourceId', event.target.value); setSearchParams(params, { replace: true }) }}>{documentSources.filter((item, index, list) => list.findIndex(other => other.songId === item.songId) === index).map(item => <option key={item.songId} value={item.songId}>{item.title}</option>)}</select></label>}
      </div>}

      <div className="editor-form editor-workbench">
        <section className="editor-main editor-workspace" aria-label="Текст и структура песни">
          {!versionMode && <div className="editor-toolbar">
            <div className="editor-toolbar-group">
              <div className="editor-menu-anchor">
                <button className="editor-outline-button" type="button" onClick={() => setSectionMenuOpen((open) => !open)} aria-expanded={sectionMenuOpen}>
                  <Plus size={18} /> Секция
                </button>
                {sectionMenuOpen && (
                  <div className="editor-popover section-type-menu">
                    {SECTION_TYPES.map((type) => <button key={type} type="button" onClick={() => addSection(type)}>{type}</button>)}
                  </div>
                )}
              </div>
              <div className="editor-menu-anchor">
                <button className="editor-outline-button" type="button" onClick={() => setChordMenuOpen((open) => !open)} aria-expanded={chordMenuOpen}>
                  <Plus size={18} /> Аккорд
                </button>
                {chordMenuOpen && (
                  <div className="editor-popover chord-menu" role="group" aria-label="Выбрать аккорд">
                    {CHORDS.map((chord) => <button key={chord} type="button" onClick={() => addChord(chord)}>{chord}</button>)}
                  </div>
                )}
              </div>
              <button className="editor-outline-button" type="button" onClick={() => importInput.current?.click()}>
                <Upload size={18} /> Импорт
              </button>
              <input ref={importInput} className="editor-hidden-input" type="file" accept=".txt,.cho,.chopro,.pro,text/plain" onChange={importChordPro} />
            </div>
            <div className="editor-toolbar-group editor-history-controls">
              <button className="editor-icon-button" type="button" onClick={undo} disabled={!historyAvailability.undo} aria-label="Отменить действие" title="Отменить (Ctrl/Cmd+Z)"><Undo2 size={20} /></button>
              <button className="editor-icon-button" type="button" onClick={redo} disabled={!historyAvailability.redo} aria-label="Повторить действие" title="Повторить (Ctrl/Cmd+Y)"><Redo2 size={20} /></button>
            </div>

          </div>}

          {importError && <p className="editor-import-error" role="alert">{importError}</p>}
          {versionMode ? (
            <section aria-label="Оригинал версии">
              <h2>Оригинал песни</h2>
              <OriginalSearch selected={editor.coverOriginal} onSelect={song => commit(value => ({ ...value, coverOriginal: song }))} busy={draftSaving || Boolean(editor.coverPending)} />
              <p>Слова, аккорды и структура будут загружаться из оригинала при каждом открытии карточки версии.</p>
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
              <textarea className="chordpro-editor" value={chordSource} onChange={(event) => { chordSourceRef.current = event.target.value; setChordSource(event.target.value) }} spellCheck="false" />
            </label>
          ) : (
            <>
              <div className="editor-sections" aria-label="Секции песни">
                {editor.sections.map((section) => (
                  <article
                    key={section.id}
                    className={`editor-section-card${draggedSectionId === section.id ? ' dragging' : ''}`}
                    draggable={!chordDrag}
                    onDragStart={() => setDraggedSectionId(section.id)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => reorderSections(draggedSectionId, section.id)}
                    onDragEnd={() => setDraggedSectionId(null)}
                    onFocus={() => {
                      if (editorRef.current.activeSectionId !== section.id) commit((value) => ({ ...value, activeSectionId: section.id }))
                    }}
                  >
                    <header className="editor-section-heading">
                      <GripVertical className="section-drag-handle" size={17} aria-label="Перетащите, чтобы изменить порядок" />
                      <input className="section-name-input" aria-label="Название секции" value={section.name} onChange={(event) => renameSection(section.id, event.target.value)} />
                      <span className="section-line-count">{section.lines.length} {lineCountLabel(section.lines.length)}</span>
                      <button className="editor-icon-button section-collapse-button" type="button" onClick={() => toggleCollapsed(section.id)} aria-label={section.collapsed ? 'Развернуть секцию' : 'Свернуть секцию'} aria-expanded={!section.collapsed}>
                        <ChevronDown size={20} />
                      </button>
                      <div className="editor-menu-anchor">
                        <button className="editor-icon-button" type="button" onClick={() => setOpenSectionMenu(openSectionMenu === section.id ? null : section.id)} aria-label={`Действия для секции ${section.name}`} aria-expanded={openSectionMenu === section.id}>
                          <MoreHorizontal size={20} />
                        </button>
                        {openSectionMenu === section.id && (
                          <div className="editor-popover section-actions-menu">
                            <button type="button" onClick={() => addLine(section.id)}>Добавить строку</button>
                            <button type="button" onClick={() => duplicateSection(section.id)}>Дублировать секцию</button>
                            {editor.sections.length > 1 && <button className="danger-action" type="button" onClick={() => deleteSection(section.id)}>Удалить секцию</button>}
                          </div>
                        )}
                      </div>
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
                                  <button type="button" aria-label={`Удалить аккорд ${chord.name}`} onClick={() => commit((value) => updateLineInSection(value, section.id, line.id, (item) => ({ ...item, chords: item.chords.filter((entry) => entry.id !== chord.id) })))}><X size={11} /></button>
                                </span>
                              ))}
                            </div>
                            <input
                              ref={(element) => { if (element) lineInputs.current[line.id] = element }}
                              className="editor-lyric-input"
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
                        <button className="editor-add-line" type="button" onClick={() => addLine(section.id)}><Plus size={15} /> Добавить строку</button>
                      </div>
                    )}
                  </article>
                ))}
              </div>

              <section className="composition-section" aria-labelledby="composition-title">
                <div className="composition-heading">
                  <h2 id="composition-title">Структура композиции</h2>
                  <button
                    className={`arrangement-mode${editor.arrangementMode === 'automatic' ? ' active' : ''}`}
                    type="button"
                    aria-pressed={editor.arrangementMode === 'automatic'}
                    onClick={() => editor.arrangementMode === 'automatic'
                      ? commit((value) => ({ ...value, arrangementMode: 'manual' }))
                      : setAutomaticArrangement()}
                  >
                    {editor.arrangementMode === 'automatic' ? 'Автоматическая' : 'Ручной порядок'}
                  </button>
                </div>
                <div className="composition-add-links" aria-label="Добавить секцию в структуру">
                  {editor.sections.map((section) => <button key={section.id} className="editor-outline-button" type="button" onClick={() => addCompositionLink(section.id)}><Plus size={17} /> {section.name}</button>)}
                </div>
                <div className="composition-track" aria-label="Порядок секций композиции">
                  {editor.composition.length ? editor.composition.map((item, index) => {
                    const section = editor.sections.find((candidate) => candidate.id === item.sectionId)
                    if (!section) return null
                    return (
                      <button key={item.id} type="button" className={`composition-chip${editor.selectedSequenceId === item.id ? ' selected' : ''}`} onClick={() => commit((value) => ({ ...value, selectedSequenceId: item.id, activeSectionId: item.sectionId }))} aria-pressed={editor.selectedSequenceId === item.id}>
                        <span>{index + 1}</span> {section.name}
                      </button>
                    )
                  }) : <p className="composition-empty">Добавьте секции в композицию с помощью кнопок выше.</p>}
                </div>
                <div className="composition-actions">
                  <button className="editor-outline-button square" type="button" onClick={() => moveSequence(-1)} disabled={!selectedSequence || editor.composition.findIndex((item) => item.id === selectedSequence.id) === 0} aria-label="Переместить раньше"><ChevronLeft size={18} /></button>
                  <button className="editor-outline-button square" type="button" onClick={() => moveSequence(1)} disabled={!selectedSequence || editor.composition.findIndex((item) => item.id === selectedSequence.id) === editor.composition.length - 1} aria-label="Переместить позже"><ChevronRight size={18} /></button>
                  <button className="editor-outline-button" type="button" onClick={repeatSequence} disabled={!selectedSequence}><Repeat2 size={17} /> Повторить</button>
                  <button className="editor-outline-button danger-outline" type="button" onClick={removeSequenceLink} disabled={!selectedSequence}><Trash2 size={16} /> Удалить ссылку</button>
                  <button className="editor-outline-button" type="button" onClick={setAutomaticArrangement}><ListOrdered size={17} /> По порядку редактора</button>
                </div>

              </section>
            </>
          )}
        </section>

        <aside className="editor-settings editor-side-panel">
          <details className="editor-accordion" open>
            <summary>Музыкальные сервисы</summary>
            <div className="editor-accordion-content editor-video-links">
              {MUSIC_SERVICES.map(service => {
                const url = editor.musicLinks?.[service.key] ?? ''
                const invalid = Boolean(url.trim()) && !isMusicLink(service.key, url)
                return <label key={service.key} htmlFor={`music-link-${service.key}`}>
                  {service.label}
                  <input id={`music-link-${service.key}`} type="url" value={url} placeholder="Прямая HTTPS-ссылка на трек" aria-invalid={invalid} aria-describedby={invalid ? `music-link-error-${service.key}` : undefined}
                    onChange={event => commit(value => ({ ...value, musicLinks: { ...value.musicLinks, [service.key]: event.target.value } }))} />
                  {invalid && <span id={`music-link-error-${service.key}`} className="editor-import-error" role="alert">Укажите HTTPS-ссылку на {service.label}.</span>}
                </label>
              })}
              <p>Пустое поле убирает кнопку сервиса. Ссылка YouTube берётся из раздела «Видео».</p>
            </div>
          </details>
          {!versionMode && <section className="music-settings" aria-labelledby="music-settings-title">
            <h2 id="music-settings-title">Музыкальные параметры</h2>
            <label>
              Тональность
              <select value={editor.key} onChange={(event) => commit((value) => ({ ...value, key: event.target.value }))}>
                {KEYS.map((key) => <option key={key}>{key}</option>)}
              </select>
            </label>
            <label>
              Темп, BPM
              <input type="number" min="20" max="300" value={editor.bpm} onChange={(event) => commit((value) => ({ ...value, bpm: event.target.value }))} />
            </label>
            <label>
              Размер
              <select value={editor.timeSignature} onChange={(event) => commit((value) => ({ ...value, timeSignature: event.target.value }))}>
                {['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '12/8'].map((meter) => <option key={meter}>{meter}</option>)}
              </select>
            </label>
          </section>}

          <details className="editor-accordion" open>
            <summary>Обложка</summary>
            <div className="editor-accordion-content cover-upload-content">
              {coverPreview ? <img className="editor-cover-preview" src={coverPreview} alt="Предпросмотр обложки" /> : <div className="editor-upload-placeholder"><Music2 size={20} /></div>}
              <input ref={coverInput} className="editor-hidden-input" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => chooseCover(event.target.files?.[0] ?? null)} />
              <button className="editor-outline-button" type="button" onClick={() => coverInput.current?.click()}><Upload size={17} /> {coverFile ? 'Заменить' : 'Загрузить'}</button>
              {coverFile && <button className="editor-icon-button" type="button" aria-label="Убрать обложку" onClick={() => chooseCover(null)}><X size={17} /></button>}
              <small>JPG, PNG или WebP · до 10 МБ</small>
            </div>
          </details>

          <details className="editor-accordion">
            <summary>Медиа</summary>
            <div className="editor-accordion-content">
              <input ref={audioInput} className="editor-hidden-input" type="file" accept="audio/mpeg,audio/wav,audio/ogg,.mp3,.wav,.ogg" onChange={(event) => setAudioFile(event.target.files?.[0] ?? null)} />
              <button className="editor-outline-button" type="button" onClick={() => audioInput.current?.click()}><Upload size={17} /> {audioFile ? 'Заменить аудио' : 'Загрузить аудио'}</button>
              {audioFile && <div className="editor-selected-file"><Music2 size={16} /><span>{audioFile.name}</span><button className="editor-icon-button" type="button" aria-label="Убрать аудио" onClick={() => setAudioFile(null)}><X size={15} /></button></div>}
              {savedAudio && <p>Сохранённая запись{savedAudio.duration != null ? ` · ${formatDuration(savedAudio.duration)}` : ''}</p>}
              <small>MP3, WAV (PCM) или OGG (Vorbis) · до 50 МиБ. Выбранная запись загрузится при сохранении; существующая останется, если новую не выбирать.</small>
            </div>
          </details>

          {!versionMode && <>
          <details className="editor-accordion">
            <summary>Авторы и участники</summary>
            <div className="editor-accordion-content editor-people-list">
              {(editor.people ?? []).map((person) => (
                <div className="editor-person-row" key={person.id}>
                  <select value={person.role} onChange={(event) => commit((value) => ({ ...value, people: value.people.map((item) => item.id === person.id ? { ...item, role: event.target.value } : item) }))} aria-label="Роль участника">
                    {['Автор текста', 'Автор музыки', 'Аранжировщик', 'Участник'].map((role) => <option key={role}>{role}</option>)}
                  </select>
                  <input value={person.name} placeholder="Имя" onChange={(event) => commit((value) => ({ ...value, people: value.people.map((item) => item.id === person.id ? { ...item, name: event.target.value } : item) }))} aria-label="Имя автора или участника" />
                  {(editor.people ?? []).length > 1 && <button className="editor-icon-button" type="button" aria-label="Удалить участника" onClick={() => commit((value) => ({ ...value, people: value.people.filter((item) => item.id !== person.id) }))}><X size={15} /></button>}
                </div>
              ))}
              <button className="editor-text-button" type="button" onClick={() => addPerson()}><Plus size={15} /> Добавить участника</button>
            </div>
          </details>

          <details className="editor-accordion">
            <summary>Переводы</summary>
            <div className="editor-accordion-content editor-translations-list">
              {(editor.translations ?? []).map((translation) => (
                <div className="editor-translation" key={translation.id}>
                  <div className="editor-translation-heading">
                    <select value={translation.languageId} onChange={(event) => commit((value) => ({ ...value, translations: value.translations.map((item) => item.id === translation.id ? { ...item, languageId: event.target.value } : item) }))} aria-label="Язык перевода">
                      <option value="">Язык перевода</option>
                      {languages.map((language) => <option key={language.id} value={language.id}>{language.name}</option>)}
                    </select>
                    <button className="editor-icon-button" type="button" aria-label="Удалить перевод" onClick={() => commit((value) => ({ ...value, translations: value.translations.filter((item) => item.id !== translation.id) }))}><X size={15} /></button>
                  </div>
                  <textarea value={translation.text} placeholder="Текст перевода" onChange={(event) => commit((value) => ({ ...value, translations: value.translations.map((item) => item.id === translation.id ? { ...item, text: event.target.value } : item) }))} />
                </div>
              ))}
              <button className="editor-text-button" type="button" onClick={addTranslation}><Plus size={15} /> Добавить перевод</button>
            </div>
          </details>

          <details className="editor-accordion" open>
            <summary>Видео</summary>
            <div className="editor-accordion-content editor-video-links">
        {editor.videoUrls.map((url, index) => {
          const invalid = Boolean(url.trim()) && !isHttpVideoUrl(url)
          return <div className="editor-video-row" key={index}>
            <label htmlFor={`video-url-${index}`}>
              Видео {index + 1}
              <input id={`video-url-${index}`} type="url" value={url} placeholder="https://…"
                aria-invalid={invalid} aria-describedby={invalid ? `video-url-error-${index}` : undefined}
                onChange={(event) => commit((value) => ({ ...value, videoUrls: value.videoUrls.map((item, position) => position === index ? event.target.value : item) }))} />
              {invalid && <span id={`video-url-error-${index}`} className="editor-import-error" role="alert">Укажите корректную HTTP/HTTPS-ссылку.</span>}
            </label>
            <button type="button" className="editor-icon-button" aria-label={`Удалить ссылку на видео ${index + 1}`}
              onClick={() => commit((value) => ({ ...value, videoUrls: value.videoUrls.filter((_, position) => position !== index) }))}><Trash2 size={18} /></button>
          </div>
        })}
        <button type="button" className="editor-outline-button" onClick={() => commit((value) => ({ ...value, videoUrls: [...value.videoUrls, ''] }))}><Plus size={18} /> Добавить ссылку</button>
            </div>
          </details>

          </>}
          <p className="editor-storage-note">{versionMode ? 'Сведения, аудио и обложка версии сохраняются кнопкой «Сохранить». Слова и аккорды загружаются из оригинала.' : 'Текст и музыкальные параметры сохраняются на сервере кнопкой «Сохранить». Медиафайлы пока остаются только в этой вкладке.'}</p>
        </aside>
      </div>
      </fieldset>
      <span className="editor-sr-only" aria-live="polite">{selectedSection ? `Выбрана секция ${selectedSection.name}` : ''}</span>
      <span className="editor-sr-only" aria-live="polite">{artistName ? `Исполнитель: ${artistName}` : ''}</span>
    </main>
  )
}
