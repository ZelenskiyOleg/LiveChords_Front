import { useEffect, useMemo, useRef, useState } from 'react'
import { Button, Checkbox, Dropdown, DropdownItem, DropdownMenu, DropdownTrigger, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, Slider, Spinner } from '@heroui/react'
import { AudioLines, ChevronRight, Drum, Guitar, Headphones, Mic, Music, Piano, Volume2, Download, MoreHorizontal, Pause, Play, Plus } from 'lucide-react'
import { demoMode, fileSize, multitracks } from '../api/multitracks.js'
import { pauseOtherAudio } from './audioPlayback.js'
import AudioScrubber from './AudioScrubber.jsx'
import MultitrackForm from './MultitrackForm.jsx'

const time = value => Math.floor(value / 60) + ':' + String(Math.floor(value % 60)).padStart(2, '0')
const placeholder = Array.from({ length: 96 }, (_, i) => .2 + .55 * Math.abs(Math.sin(i * 3.8) * Math.cos(i * .15)))

const format = track => track.format ?? track.name.split('.').pop().toUpperCase()
const plural = (n, words) => words[new Intl.PluralRules('ru').select(n)] ?? words.many
const lanes = { one: 'дорожка', few: 'дорожки', many: 'дорожек' }

function instrumentIcon(name) {
  if (/vocal|vox|choir|вокал|голос|хор/i.test(name)) return Mic
  if (/drum|kick|snare|percussion|ударн|барабан|перкус/i.test(name)) return Drum
  if (/piano|keys|synth|пианино|фортепиано|рояль|клавиш|синтезатор/i.test(name)) return Piano
  if (/guitar|gtr|bass|гитар|бас/i.test(name)) return Guitar
  return Music
}

function TrackPicker({ item, api, onDuration }) {
  const [checked, setChecked] = useState([])
  const [loaded, setLoaded] = useState(null)

  if (loaded) return <>
    <Button size="sm" variant="flat" className="mt-change" onPress={() => setLoaded(null)}>Изменить выбор</Button>
    <Timeline item={item} api={api} onDuration={onDuration} indices={loaded} />
  </>

  return <div className="mt-stack">
    <strong>Выберите дорожки для загрузки</strong>
    {item.tracks.map((track, index) => {
      const Icon = instrumentIcon(track.name)
      return <Checkbox key={index} isSelected={checked.includes(index)}
        onValueChange={value => setChecked(old => value ? [...old, index] : old.filter(i => i !== index))}>
        <span className="flex items-center gap-2">
          <Icon size={20} className="shrink-0" aria-hidden="true" />
          {track.name}
        </span>
      </Checkbox>
    })}
    <Button color="primary" isDisabled={!checked.length} onPress={() => setLoaded([...checked].sort((a, b) => a - b))}>
      Загрузить
    </Button>
  </div>
}

function Timeline({ item, api, onDuration, indices }) {
  const [muted, setMuted] = useState([])
  const [solo, setSolo] = useState([])
  function flip(set, index) {
    set(old => old.includes(index) ? old.filter(i => i !== index) : [...old, index])
  }
  const root = useRef(null)
  const [selected, select] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [volume, setVolume] = useState(82)
  const [error, setError] = useState(false)
  const [sources, setSources] = useState([])
  const [duration, setDuration] = useState(item.durationSeconds || 0)
  const tracks = indices ? indices.map(i => item.tracks[i]) : item.tracks
  const rows = [{ name: 'Весь микс' }, ...tracks]
  const players = () => Array.from(root.current.querySelectorAll('audio'))

  useEffect(() => {
    const elements = Array.from(root.current.querySelectorAll('audio'))
    const urls = elements.map((audio, index) => {
      const source = api.preview(item, indices?.[index] ?? index)
      audio.src = typeof source === 'string' ? source : URL.createObjectURL(source)
      return audio.src
    })
    return () => {
      elements.forEach(audio => audio.pause())
      urls.forEach(url => { if (url.startsWith('blob:')) URL.revokeObjectURL(url) })
    }
  }, [api, item, indices])

  // Двигаем курсор на каждом кадре без перерисовки списка дорожек в React.
  useEffect(() => {
    if (!playing || !duration) return
    const rowsElement = root.current.querySelector('.mt-rows')
    const elements = Array.from(root.current.querySelectorAll('audio'))
    let frame
    let lastUpdate = 0
    function draw(now) {
      let current = -1
      for (const audio of elements) {
        if (!audio.paused) current = Math.max(current, audio.currentTime)
      }
      if (current >= 0) {
        rowsElement.style.setProperty('--cursor', Math.min(current / duration, 1) * 100 + '%')
        if (now - lastUpdate >= 100) {
          lastUpdate = now
          setPosition(current)
        }
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      rowsElement.style.removeProperty('--cursor')
    }
  }, [playing, duration])

  function ready() {
    const list = players()
    const length = Math.max(...list.map(audio => Number.isFinite(audio.duration) ? audio.duration : 0))
    setDuration(length)
    if (!indices || indices.length === item.tracks.length) onDuration(length)
    setSources(list.map(audio => audio.src))
  }

  function seek(value) {
    for (const audio of players()) audio.currentTime = Math.min(value, audio.duration || value)
    setPosition(value)
  }

  function update(event) {
    const active = players().filter(audio => !audio.paused)
    setPlaying(active.length > 0)
    if (!active.length) setPosition(event.currentTarget.currentTime)
  }

  async function toggle(index) {
    const list = players()
    const current = playing ? Math.max(...list.filter(audio => !audio.paused).map(audio => audio.currentTime), 0) : position
    list.forEach(audio => audio.pause())
    if (playing && index === selected) return
    const group = index < 0 ? list : [list[index]]
    pauseOtherAudio(group[0])
    select(index)
    setError(false)
    if (current >= Math.max(...group.map(a => a.duration || duration)) - .05) seek(0)
    else seek(current)
    try {
      await Promise.all(group.map(audio => {
        audio.volume = volume / 100
        return audio.play()
      }))
    } catch (cause) {
      if (cause.name === 'AbortError') return
      list.forEach(audio => audio.pause())
      setError(true)
    }
  }

  const divisions = Math.min(6, Math.max(1, Math.floor(duration)))
  return <div ref={root} className="mt-timeline">
    {(demoMode ? tracks : [item]).map((_, i) => <audio hidden key={i} preload="auto"
      muted={muted.includes(i) || (solo.length > 0 && !solo.includes(i))}
      onError={() => setError(true)} onLoadedMetadata={ready}
      onPlay={update} onPause={update} onEnded={() => {
        if (players().every(a => a.paused)) setPosition(0)
      }} />)}
    <div className="mt-scale">
      {Array.from({ length: divisions + 1 }, (_, i) => <span key={i}>{time(duration * i / divisions)}</span>)}
    </div>
    <div className="mt-rows" style={{ '--step': 100 / divisions + '%', '--paused-cursor': (duration ? position / duration * 100 : 0) + '%' }}>
      {rows.map((row, i) => {
        const index = i - 1
        const active = selected === index
        const Icon = active && playing ? Pause : Play
        const available = demoMode || i === 0
        const src = demoMode ? (row.size > 32 * 2 ** 20 ? null : sources[index]) : i ? null : sources[0]
        return <div key={i} className="mt-lane" data-active={active}>
          <Button isIconOnly radius="full" isDisabled={!available} aria-label={(active && playing ? 'Пауза ' : 'Воспроизвести ') + row.name}
            onPress={() => toggle(index)}><Icon size={16} fill="currentColor" /></Button>
          <div><strong>{row.name}</strong><small>{i ? [format(row), fileSize(row.size)].filter(Boolean).join(' · ')
            : tracks.length + ' ' + plural(tracks.length, lanes)}</small>
            {indices && i > 0 && <div className="mt-controls">
              <Button size="sm" aria-label={'Mute ' + row.name} aria-pressed={muted.includes(index)}
                onPress={() => flip(setMuted, index)}>Mute</Button>
              <Button size="sm" aria-label={'Solo ' + row.name} aria-pressed={solo.includes(index)}
                onPress={() => flip(setSolo, index)}>Solo</Button>
            </div>}
          </div>
          <AudioScrubber src={src} previewPeaks={placeholder} duration={duration} currentTime={position} onSeek={seek} />
        </div>
      })}
      <div className="mt-grid" aria-hidden="true"><i /></div>
    </div>
    {error && <p role="alert">Не удалось воспроизвести файл.</p>}
    <div className="mt-transport">
      <strong><Headphones size={20} />{rows[selected + 1].name}</strong>
      <b>{time(position)}  /  {time(duration)}</b>
      <Slider size="sm" aria-label="Громкость" value={volume} startContent={<Volume2 size={20} />}
        onChange={value => { setVolume(value); players().forEach(audio => { audio.volume = value / 100 }) }} />
    </div>
  </div>
}

function Browser({ items, api, onAction }) {
  const [id, setId] = useState(items[0].id)
  const [lengths, setLengths] = useState({})
  const item = items.find(a => a.id === id) ?? items[0]
  return <div className="mt-layout">
    <aside className="mt-card">
      <h3>Аранжировки</h3>
      {items.map(a => {
        const active = item.id === a.id
        const Icon = active ? AudioLines : Play
        const length = lengths[a.id] || a.durationSeconds
        return <Button key={a.id} className="mt-choice" aria-pressed={active} onPress={() => setId(a.id)}>
          <Icon size={18} fill={active ? 'none' : 'currentColor'} />
          <span>{a.name}<small>{[a.musicalKey, a.bpm && a.bpm + ' BPM', length && time(length)].filter(Boolean).join('  ·  ')}</small></span>
          <ChevronRight size={16} />
        </Button>
      })}
    </aside>
    <Arrangement key={item.id} item={item} api={api} onAction={onAction} onDuration={value => setLengths(old => ({ ...old, [item.id]: value }))} />
  </div>
}

function Arrangement({ item, api, onAction, onDuration }) {
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState('')
  const Player = demoMode ? TrackPicker : Timeline
  const { name } = item
  async function download() {
    setDownloading(true)
    setError('')
    try {
      const file = await api.download(item)
      const link = document.createElement('a')
      link.href = URL.createObjectURL(file)
      link.download = name + '.zip'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60000)
    } catch {
      setError('Не удалось скачать архив.')
    } finally { setDownloading(false) }
  }

  return <article className="mt-card mt-stack">
    <div className="mt-row">
      <h3>{name}</h3>
      <Button className="mt-download" variant="bordered" isLoading={downloading} onPress={download}><Download size={17} />Скачать ZIP</Button>
      <Dropdown>
        <DropdownTrigger><Button size="sm" isIconOnly variant="light" aria-label={'Действия ' + name}><MoreHorizontal size={18} /></Button></DropdownTrigger>
        <DropdownMenu aria-label="Действия" onAction={action => onAction({ action, item })}>
          <DropdownItem key="edit">Редактировать</DropdownItem>
          <DropdownItem key="delete" color="danger">Удалить</DropdownItem>
        </DropdownMenu>
      </Dropdown>
    </div>
    <Player item={item} api={api} onDuration={onDuration} />
    {error && <p role="alert">{error}</p>}
  </article>
}

export default function Multitracks({ song, session }) {
  const api = useMemo(() => multitracks(song, session, false), [song, session])
  const [revision, setRevision] = useState(0)
  const [items, setItems] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [message, setMessage] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(false)

  useEffect(() => {
    let active = true
    api.list().then(data => { if (active) setItems(data) }, () => { if (active) setItems(false) })
    return () => { active = false }
  }, [api, revision])

  function saved(text) {
    setDialog(null)
    setMessage(text + (demoMode ? ' локально.' : '.'))
    setItems(null)
    setRevision(n => n + 1)
  }

  function open(next) {
    setDeleteError(false)
    setMessage('')
    setDialog(next)
  }

  async function remove() {
    setDeleting(true)
    setDeleteError(false)
    try {
      await api.remove(dialog.item.id)
      saved('Мультитрек удалён')
    } catch { setDeleteError(true) }
    finally { setDeleting(false) }
  }

  return <section className="mt-stack">
    <div className="mt-row mt-heading">
      <h2>Мультитреки {items && <span>{items.length}</span>}</h2>
      <Button color="primary" isDisabled={!items} onPress={() => open({ action: 'add' })}><Plus size={16} />Добавить мультитрек</Button>
    </div>
    {message && <p role="status">{message}</p>}
    {items === null && <Spinner label="Загрузка мультитреков" />}
    {items === false && <div role="alert">
      <p>{demoMode ? 'Локальное хранилище недоступно.' : 'Сервис LiveTracks недоступен.'}</p>
      <Button variant="flat" onPress={() => { setItems(null); setRevision(n => n + 1) }}>Повторить</Button>
    </div>}
    {items && !items.length && <p className="mt-card">Добавьте первый мультитрек для этой песни.</p>}
    {items?.length > 0 && <Browser items={items} api={api} onAction={open} />}
    {demoMode && <small>Деморежим · Все изменения и файлы хранятся только в этом браузере.</small>}
    {dialog?.action === 'delete' ? <Modal isOpen onClose={() => setDialog(null)} isDismissable={!deleting} hideCloseButton={deleting} isKeyboardDismissDisabled={deleting}>
      <ModalContent>
        <ModalHeader>Удалить мультитрек?</ModalHeader>
        <ModalBody className="mt-stack">
          <p>Аранжировка „{dialog.item.name}“ и все входящие в неё дорожки будут удалены без возможности восстановления.</p>
          {demoMode && <small>Удаление только в этом браузере.</small>}
          {deleteError && <p role="alert">Не удалось удалить мультитрек.</p>}
        </ModalBody>
        <ModalFooter>
          <Button variant="light" isDisabled={deleting} onPress={() => setDialog(null)}>Отмена</Button>
          <Button color="danger" isLoading={deleting} onPress={remove}>Удалить</Button>
        </ModalFooter>
      </ModalContent>
    </Modal> : dialog && <MultitrackForm song={song} item={dialog.item} api={api} onSaved={saved} onClose={() => setDialog(null)} />}
  </section>
}
