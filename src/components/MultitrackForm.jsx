import MultitrackMixer from './MultitrackMixer.jsx'
import { clickTrack } from '../api/multitracksDemo.js'
import { createPortal } from 'react-dom'
import MultitrackGrid, { TrackMetadata } from './MultitrackGrid.jsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button, Input, Progress, Tab, Tabs } from '@heroui/react'
import { Maximize, Minimize } from 'lucide-react'
import { fileSize, validateTracks } from '../api/multitracks.js'

export default function MultitrackForm({ song, item, api, onClose, onSaved }) {
  const [name, setName] = useState(item?.name ?? '')
  const [key, setKey] = useState((item ?? song).musicalKey ?? '')
  const [bpm, setBpm] = useState(String(item?.bpm ?? song.bpm ?? ''))
  const [tracks, setTracks] = useState(() => (item?.tracks ?? []).filter(t => !t.autoClick).map((t, i) => ({
    ...t, uid: t.uid ?? 'track-' + i, group: t.group ?? null,
  })))
  const [groups, setGroups] = useState(() => {
    const initial = { ...item?.groups }
    for (const { group, name } of tracks) {
      if (group && group !== 'click' && group !== 'guide' && !initial[group]?.name) initial[group] = { ...initial[group], name }
    }
    return initial
  })
  const [click, setClick] = useState(() => {
    const saved = item?.tracks.find(t => t.autoClick)
    return { level: saved?.level ?? 100, color: saved?.color }
  })
  const arrangement = useRef(null)
  const [sections, setSections] = useState(item?.sections ?? [])
  const [division, setDivision] = useState(16)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    const changed = () => setExpanded(document.fullscreenElement === arrangement.current)
    const escape = event => {
      if (event.key === 'Escape' && !document.fullscreenElement) setExpanded(false)
    }
    document.addEventListener('fullscreenchange', changed)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('fullscreenchange', changed)
      document.removeEventListener('keydown', escape)
    }
  }, [])

  async function toggleScreen() {
    arrangement.current.focus({ preventScroll: true })
    if (document.fullscreenElement === arrangement.current) await document.exitFullscreen()
    else if (expanded) setExpanded(false)
    else {
      try {
        await arrangement.current.requestFullscreen()
      } catch {
        setExpanded(true)
      }
    }
  }

  const target = useRef(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(null)
  const [uploadWarning, setUploadWarning] = useState('')
  useEffect(() => () => api.cancelUploads?.(), [api])
  useEffect(() => {
    if (busy) return
    let timer
    api.prepare?.(tracks, (percent, failed, expires) => {
      clearTimeout(timer)
      setProgress(percent)
      setUploadWarning(failed ? 'Часть дорожек не загрузилась. При сохранении повторим загрузку.' : '')
      if (!failed && Number.isFinite(expires)) {
        timer = setTimeout(() => setUploadWarning('Срок хранения части файлов истёк. При сохранении загрузим их заново.'), Math.max(0, expires - Date.now()))
      }
    })
    return () => clearTimeout(timer)
  }, [api, tracks, busy])
  const [error, setError] = useState('')
  const picker = useRef(null)
  const title = item ? 'Редактировать мультитрек' : 'Добавить мультитрек'

  function edit(index, fields) {
    if (!index) return setClick(old => ({ ...old, ...fields }))
    setTracks(old => old.map((track, i) => i + 1 === index ? { ...track, ...fields } : track))
  }

  const measured = tracks.every(t => t.seconds)
  const validTempo = +bpm > 0 && Number.isFinite(+bpm)

  const duration = Math.max(0, ...tracks.map(t => (t.seconds ?? 0) + (t.offsetSeconds ?? 0)))
  const generated = useMemo(() => validTempo && duration && measured
    ? clickTrack(+bpm, duration, song.timeSignature) : null, [validTempo, bpm, duration, measured, song.timeSignature])
  const channels = [
    { ...generated, ...click, name: 'Click', uid: 'metronome', group: 'click', autoClick: true, seconds: duration },
    ...tracks,
  ]
  const solo = channels.some(c => c.solo || groups[c.group]?.solo)
  const mixed = channels.map(t => {
    const group = groups[t.group] ?? {}
    const muted = t.mute || group.mute || (solo && !group.solo && !t.solo)
    return { ...t, gain: (t.level ?? 100) * (group.level ?? 100) / 10000, muted: !!muted }
  })

  function choose(group) {
    target.current = group
    picker.current.click()
  }

  function insert(list, track) {
    const index = list.findLastIndex(t => t.group === track.group)
    if (index >= 0) list.splice(index + 1, 0, track)
    else if (track.group === 'click') list.unshift(track)
    else if (track.group === 'guide') list.splice(list.findLastIndex(t => t.group === 'click') + 1, 0, track)
    else list.push(track)
  }

  function move(uids, group) {
    const selected = new Set(uids)
    const members = tracks.filter(t => selected.has(t.uid))
    if (busy || !members.length || members.every(t => t.group === group)) return
    if (group === 'new') {
      group = crypto.randomUUID()
      const base = (members.length === 1 && members[0].name.trim()) || 'Новая группа'
      const used = new Set(tracks.map(t => groups[t.group]?.name))
      let title = base
      for (let n = 2; used.has(title); n++) title = base + ' ' + n
      setGroups(old => ({ ...old, [group]: { name: title } }))
    }
    // Меняем только принадлежность к группе, сохраняя активные аудиоэлементы.
    setTracks(old => old.map(t => selected.has(t.uid) ? { ...t, group } : t))
  }

  function add(files, group) {
    if (busy || !files.length) return
    const next = [...tracks]
    for (const file of files) {
      const uid = crypto.randomUUID()
      insert(next, { file, uid, group: group ?? null, size: file.size, name: file.name.replace(/\.[^.]+$/, ''), offsetSeconds: 0 })
    }
    const message = validateTracks(next, 0)
    setError(message)
    if (!message) setTracks(next)
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    if (!name.trim()) return setError('Укажите название аранжировки.')
    if (!measured) return setError('Не удалось определить длительность дорожек.')
    if (!validTempo) return setError('Укажите положительный BPM.')
    const message = validateTracks(tracks)
    if (message) return setError(message)
    if (tracks.some(t => !t.name.trim())) return setError('Укажите названия всех дорожек.')
    if (sections.some(s => !s.name.trim())) return setError('Укажите названия частей мультитрека.')
    if (sections.some(s => s.endSeconds > duration)) return setError('Части выходят за конец мультитрека. Измените их границы или удалите их.')
    setBusy(true)
    setError('')
    try {
      const savedTracks = mixed.map(({ file, uid, group, name, size, seconds, offsetSeconds, autoClick, color, level, gain }) =>
        ({ file, uid, group, name: name.trim(), size, seconds, offsetSeconds, autoClick, color, level, gain }))
      const ids = new Set(['guide', ...mixed.map(t => t.group).filter(Boolean)])
      const savedGroups = Object.fromEntries([...ids].map(id => [id, {
        name: groups[id]?.name?.trim(), level: groups[id]?.level ?? 100,
      }]))
      const oldClick = item?.tracks.find(t => t.autoClick)
      if (!api.local && oldClick && oldClick.size === generated.size && item.bpm === +bpm) {
        const previous = new Uint8Array(await oldClick.file.arrayBuffer())
        const current = new Uint8Array(await generated.file.arrayBuffer())
        if (previous.every((byte, i) => byte === current[i])) savedTracks[0].file = oldClick.file
      }
      await api.save({ id: item?.id, revision: item?.revision, name: name.trim(), musicalKey: key.trim(), bpm: +bpm, tracks: savedTracks, groups: savedGroups,
        sections: sections.map(s => ({ ...s, name: s.name.trim() })),
      }, setProgress)
      onSaved(item ? 'Изменения сохранены' : 'Мультитрек добавлен')
    } catch (cause) {
      const messages = {
        conflict: 'Аранжировка уже изменена. Обновите страницу и откройте её заново.',
        expired: 'Истёк срок хранения временных файлов. Повторите сохранение.',
        session: 'Проверьте вход в аккаунт и права доступа.',
        format: 'Содержимое файла не соответствует формату WAV, FLAC или MP3.',
        invalid: 'Проверьте параметры аранжировки и файлы дорожек.',
        unavailable: 'Медиахранилище временно недоступно. Повторите попытку позже.',
      }
      setError(api.local ? 'Не удалось сохранить файлы. Проверьте свободное место в браузере.'
        : messages[cause?.message] ?? 'Не удалось сохранить мультитрек. Повторите попытку.')
      setBusy(false)
    }
  }

  const fields = (
    <form id="multitrack-form" className="mt-stack" onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input autoFocus isRequired label="Название аранжировки" value={name} onValueChange={setName} isDisabled={busy} />
        <div className="mt-fields">
          <Input label="Тональность" value={key} onValueChange={setKey} isDisabled={busy} />
          <Input label="BPM" type="number" step="any" value={bpm} onValueChange={setBpm} isDisabled={busy} />
        </div>
      </div>
      <input hidden multiple ref={picker} type="file" accept=".wav,.mp3,.flac" onChange={event => {
        add(event.target.files, target.current)
        event.target.value = ''
      }} />
      <small>WAV, FLAC, MP3 · 1–48 дорожек · до 512 МиБ каждая и 4 ГиБ суммарно</small>
      <div ref={arrangement} tabIndex={-1} className={expanded
        ? 'fixed inset-0 z-[100] flex flex-col gap-3 overflow-auto bg-[var(--paper)] p-4'
        : 'mt-stack'}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <strong>Дорожек: {tracks.length} · {fileSize(tracks.reduce((sum, t) => sum + t.size, 0))}</strong>
          <div className="flex flex-wrap items-center gap-3">
            <Tabs aria-label="Шаг сетки" size="sm" selectedKey={String(division)} isDisabled={busy}
              onSelectionChange={value => setDivision(Number(value))}>
              {[4, 8, 16, 32].map(value => <Tab key={value} title={'1/' + value} />)}
            </Tabs>
            <Button type="button" size="sm" variant="flat" isDisabled={!tracks.length || busy}
              onPress={toggleScreen} startContent={expanded ? <Minimize size={16} /> : <Maximize size={16} />}>
              {expanded ? 'Свернуть' : 'На весь экран'}
            </Button>
          </div>
        </div>
        {!busy && progress != null && (uploadWarning
          ? <small role="alert">{uploadWarning}</small>
          : <Progress size="sm" label={progress === 100 ? 'Дорожки загружены. Временные файлы хранятся один час.' : 'Фоновая загрузка дорожек'}
              value={progress} showValueLabel />)}
        {tracks.map((t, i) => !t.seconds && t.file && <TrackMetadata key={t.uid} file={t.file}
          onReady={seconds => edit(i + 1, { seconds })}
          onError={() => setError('Не удалось прочитать ' + t.file.name)} />)}
        {tracks.length > 0 && measured && (validTempo
          ? <MultitrackGrid sections={sections} setSections={setSections} division={division} expanded={expanded} key={tracks.length} tracks={mixed} bpm={+bpm} meter={song.timeSignature} edit={edit} busy={busy} />
          : <small>Для отображения сетки укажите BPM.</small>)}
      </div>
      <MultitrackMixer tracks={channels} groups={groups} busy={busy} edit={edit} choose={choose} add={add} move={move}
        available={!!generated}
        updateGroup={(id, fields) => setGroups(old => ({ ...old, [id]: { ...old[id], ...fields } }))}
        remove={index => {
          setTracks(tracks.filter((_, i) => i + 1 !== index))
          setError('')
        }} />
    </form>
  )
  const actions = <>
    {api.local && <small>Деморежим · Сохранение только в этом браузере</small>}
    {busy && <Progress aria-label="Сохранение" isIndeterminate={progress == null} value={progress ?? 0} />}
    {error && <p role="alert">{error}</p>}
    <Button variant="light" isDisabled={busy} onPress={onClose}>Отмена</Button>
    <Button color="primary" type="submit" form="multitrack-form" isLoading={busy}>{item ? 'Сохранить' : title}</Button>
  </>

  return <MultitrackPage song={song} title={title} actions={actions}>{fields}</MultitrackPage>
}

export function MultitrackPage({ song, title, children, actions }) {
  return createPortal(<main className="flex min-h-dvh flex-col gap-5 px-4 pt-5 sm:px-8">
    <style>{'body > #root { display:none }'}</style>
    <div>
      <h1 className="text-2xl font-semibold">{title}</h1>
      {song.title && <p>{song.title}</p>}
    </div>
    {children}
    <div className="mt-footer sticky bottom-0 z-20 mt-auto flex items-center justify-end gap-3 border-t border-default-200 bg-[var(--paper)] py-4">
      {actions}
    </div>
  </main>, document.body)
}
