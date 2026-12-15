import { useEffect, useMemo, useRef, useState } from 'react'
import { Button, Dropdown, DropdownItem, DropdownMenu, DropdownTrigger, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, Spinner } from '@heroui/react'
import { ChevronDown, ChevronUp, Download, MoreHorizontal, Pause, Play, Plus } from 'lucide-react'
import { demoMode, fileSize, multitracks } from '../api/multitracks.js'
import { pauseOtherAudio } from './audioPlayback.js'
import AudioScrubber from './AudioScrubber.jsx'
import MultitrackForm from './MultitrackForm.jsx'

const time = value => Math.floor(value / 60) + ':' + String(Math.floor(value % 60)).padStart(2, '0')
const placeholder = Array.from({ length: 96 }, (_, i) => .2 + .55 * Math.abs(Math.sin(i * 3.8) * Math.cos(i * .15)))

function Preview({ source, durationSeconds, title }) {
  const audio = useRef(null)
  const [src, setSrc] = useState('')
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(durationSeconds || 0)
  const [error, setError] = useState(false)

  useEffect(() => {
    const player = audio.current
    const url = typeof source === 'string' ? source : URL.createObjectURL(source)
    player.src = url
    return () => {
      player.pause()
      if (typeof source !== 'string') URL.revokeObjectURL(url)
    }
  }, [source])

  return <div className="song-relation-audio">
    <audio hidden ref={audio} onLoadedMetadata={event => setSrc(event.currentTarget.src)} preload="metadata"
      onPlay={e => { pauseOtherAudio(e.currentTarget); setPlaying(true); setError(false) }}
      onPause={() => setPlaying(false)} onError={() => setError(true)}
      onTimeUpdate={e => setPosition(e.currentTarget.currentTime)}
      onDurationChange={e => { if (Number.isFinite(e.currentTarget.duration)) setDuration(e.currentTarget.duration) }} />
    <div className="song-audio-controls">
      <Button data-ui-plain aria-label={(playing ? 'Пауза ' : 'Воспроизвести ') + title} onPress={() => {
        if (audio.current.paused) audio.current.play().catch(() => setError(true))
        else audio.current.pause()
      }}>{playing ? <Pause size={16} /> : <Play size={16} />}</Button>
      <AudioScrubber src={source.size > 32 * 2 ** 20 ? null : src} previewPeaks={placeholder}
        currentTime={position} duration={duration} onSeek={value => { audio.current.currentTime = value; setPosition(value) }} />
      <span>{time(position)} / {time(duration)}</span>
    </div>
    {error && <p role="alert">Не удалось воспроизвести файл.</p>}
  </div>
}

function Arrangement({ item, api, onAction }) {
  const [expanded, setExpanded] = useState(false)
  const [index, setIndex] = useState(0)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState('')
  const { tracks, name, bpm, musicalKey } = item
  const Toggle = expanded ? ChevronUp : ChevronDown

  async function download() {
    setDownloading(true)
    setError('')
    try {
      const file = await api.download(item)
      const link = document.createElement('a')
      link.href = URL.createObjectURL(file)
      link.download = name + (demoMode ? '.tar' : '.zip')
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60000)
    } catch {
      setError('Не удалось скачать архив.')
    } finally { setDownloading(false) }
  }

  return <article className="mt-card mt-stack">
    <div className="mt-row">
      <div>
        <h3>{name}</h3>
        <small>{[musicalKey, bpm && bpm + ' BPM', 'Дорожек: ' + tracks.length].filter(Boolean).join(' · ')}</small>
      </div>
      <Button size="sm" isIconOnly variant="light" aria-label={'Скачать ' + name} isLoading={downloading} onPress={download}><Download size={18} /></Button>
      <Dropdown>
        <DropdownTrigger><Button size="sm" isIconOnly variant="light" aria-label={'Действия ' + name}><MoreHorizontal size={18} /></Button></DropdownTrigger>
        <DropdownMenu aria-label="Действия" onAction={action => onAction({ action, item })}>
          <DropdownItem key="edit">Редактировать</DropdownItem>
          <DropdownItem key="delete" color="danger">Удалить</DropdownItem>
        </DropdownMenu>
      </Dropdown>
    </div>
    <Preview key={index} source={api.preview(item, index)} durationSeconds={item.durationSeconds} title={name} />
    {error && <p role="alert">{error}</p>}
    <Button size="sm" variant="light" className="mt-expand" aria-expanded={expanded} onPress={() => setExpanded(!expanded)}>
      <Toggle size={16} /> Состав дорожек
    </Button>
    {demoMode && <small>Прослушивание отдельной дорожки · {tracks[index].name}</small>}
    {expanded && <ol>{tracks.map((track, i) => <li className="mt-row" key={i}>
      <span>{String(i + 1).padStart(2, '0')}. {track.name} <small>{track.format ?? track.name.split('.').pop().toUpperCase()} {fileSize(track.size)}</small></span>
      {demoMode && <Button size="sm" variant="flat" aria-pressed={index === i} onPress={() => setIndex(i)}>{index === i ? 'Выбрана' : 'Выбрать'}</Button>}
    </li>)}</ol>}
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
      <h2>Мультитреки</h2>
      <Button color="primary" size="sm" isDisabled={!items} onPress={() => open({ action: 'add' })}><Plus size={16} />Добавить мультитрек</Button>
    </div>
    {demoMode && <small>Деморежим · Все изменения и файлы хранятся только в этом браузере.</small>}
    {message && <p role="status">{message}</p>}
    {items === null && <Spinner label="Загрузка мультитреков" />}
    {items === false && <div role="alert">
      <p>{demoMode ? 'Локальное хранилище недоступно.' : 'Сервис LiveTracks недоступен.'}</p>
      <Button variant="flat" onPress={() => { setItems(null); setRevision(n => n + 1) }}>Повторить</Button>
    </div>}
    {items && !items.length && <p className="mt-card">Добавьте первый мультитрек для этой песни.</p>}
    {items && items.map(item => <Arrangement key={item.id} item={item} api={api} onAction={open} />)}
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
