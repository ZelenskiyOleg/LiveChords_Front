import { useSearchParams } from 'react-router-dom'
import { Fragment, useEffect, useMemo, useState } from 'react'
import { Button, Checkbox, Dropdown, DropdownItem, DropdownMenu, DropdownTrigger, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, Slider, Spinner } from '@heroui/react'
import { AudioLines, ChevronRight, Drum, Guitar, Headphones, Mic, Music, Piano, Volume2, Download, MoreHorizontal, Pause, Play, Plus } from 'lucide-react'
import { fileSize, multitracks } from '../api/multitracks.js'
import { time, useMultitrackPlayback } from './useMultitrackPlayback.js'
import { mixPeaks, useTrackPeaks } from './waveformPeaks.js'
import AudioScrubber from './AudioScrubber.jsx'
import MultitrackForm from './MultitrackForm.jsx'


const format = track => track.format ?? (track.file?.name ?? track.filename ?? track.name).split('.').pop().toUpperCase()
const plural = (n, words) => words[new Intl.PluralRules('ru').select(n)] ?? words.many
const lanes = { one: 'дорожка', few: 'дорожки', many: 'дорожек' }

function GroupIcon({ name, ...props }) {
  if (name === 'Click & Guide') return <Headphones {...props} />
  if (/vocal|vox|bgv|choir|вокал|голос|хор/i.test(name)) return <Mic {...props} />
  if (/drum|kick|snare|perc|loop|ударн|барабан|перкус/i.test(name)) return <Drum {...props} />
  if (/piano|keys|synth|пианино|фортепиано|рояль|клавиш|синтезатор/i.test(name)) return <Piano {...props} />
  if (/guitar|gtr|bass|mandolin|\b[ae]g\b|гитар|бас/i.test(name)) return <Guitar {...props} />
  return <Music {...props} />
}

function GroupLabel({ name, count }) {
  return <span className="flex items-center gap-2">
    <GroupIcon name={name} size={18} className="shrink-0" aria-hidden="true" />
    {name}
    <small>{count}</small>
  </span>
}

function LoadTracks({ api, item, indices, onCancel, children }) {
  const [data, setData] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    api.load(item, indices, controller.signal).then(
      value => { if (!controller.signal.aborted) setData(value) },
      () => { if (!controller.signal.aborted) setData(false) },
    )
    return () => controller.abort()
  }, [api, item, indices])

  if (data) return children(data)
  const status = data === null ? <Spinner label="Загрузка дорожек" />
    : <p role="alert">Не удалось загрузить дорожки. Проверьте подключение и повторите попытку.</p>
  if (!onCancel) return status
  return <Modal isOpen onClose={onCancel}>
    <ModalContent>
      <ModalHeader>Редактировать мультитрек</ModalHeader>
      <ModalBody>{status}</ModalBody>
      <ModalFooter><Button variant="light" onPress={onCancel}>{data === null ? 'Отмена' : 'Закрыть'}</Button></ModalFooter>
    </ModalContent>
  </Modal>
}

function TrackPicker({ item, api, onDuration }) {
  const [checked, setChecked] = useState([])
  const [loaded, setLoaded] = useState(null)

  if (loaded) return <>
    <Button size="sm" variant="flat" className="mt-change" onPress={() => setLoaded(null)}>Изменить выбор</Button>
    <LoadTracks api={api} item={item} indices={loaded.indices}>
      {data => <Timeline item={data} api={api} onDuration={onDuration} indices={loaded.indices} headings={loaded.headings} />}
    </LoadTracks>
  </>

  const required = []
  const groups = new Map()
  item.tracks.forEach((track, index) => {
    if (track.autoClick || ['click', 'guide'].includes(track.group) || /^(click( track)?|guide)$/i.test(track.name.trim())) {
      required.push(index)
      return
    }
    const group = track.group ?? null
    if (!groups.has(group)) groups.set(group, [])
    groups.get(group).push(index)
  })
  const optional = Array.from(groups.values()).flat()
  const allChecked = checked.length === optional.length
  const groupName = (group, indices) => group ? item.groups?.[group]?.name || item.tracks[indices[0]].name : 'Без группы'

  function loadSelection() {
    const indices = []
    const headings = new Map()
    function addGroup(name, members) {
      if (!members.length) return
      headings.set(indices.length, { name, count: members.length })
      indices.push(...members)
    }
    addGroup('Click & Guide', required)
    groups.forEach((members, group) => addGroup(groupName(group, members), members.filter(i => checked.includes(i))))
    setLoaded({ indices, headings })
  }

  return <div className="mt-stack">
    <strong>Выберите дорожки для загрузки</strong>
    {required.length > 0 && <small>Загрузятся автоматически — {required.map(i => item.tracks[i].name).join(', ')}</small>}
    {optional.length > 0 && <Checkbox isSelected={allChecked} isIndeterminate={checked.length > 0 && !allChecked}
      onValueChange={() => setChecked(allChecked ? [] : optional)}>Выбрать все</Checkbox>}
    {Array.from(groups, ([group, indices]) => (
      <fieldset key={group ?? ''} className="min-w-0">
        <legend className="mb-2 text-sm font-medium">
          <GroupLabel name={groupName(group, indices)} count={indices.length} />
        </legend>
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          {indices.map(index => (
            <Checkbox key={index} isSelected={checked.includes(index)}
              onValueChange={value => setChecked(old => value ? [...old, index] : old.filter(i => i !== index))}>
              {item.tracks[index].name}
            </Checkbox>
          ))}
        </div>
      </fieldset>
    ))}
    <Button color="primary" isDisabled={!required.length && !checked.length} onPress={loadSelection}>
      Загрузить
    </Button>
  </div>
}

export function Timeline({ item, api, onDuration, indices, headings }) {
  const [muted, setMuted] = useState([])
  const [solo, setSolo] = useState([])
  function flip(set, index) {
    set(old => old.includes(index) ? old.filter(i => i !== index) : [...old, index])
  }
  const [audioReady, setAudioReady] = useState(false)
  const [duration, setDuration] = useState(item.durationSeconds || 0)
  const tracks = useMemo(() => indices ? indices.map(i => item.tracks[i]) : item.tracks, [indices, item])
  const waveforms = useTrackPeaks(tracks)
  const mix = useMemo(() => mixPeaks(tracks, waveforms, duration), [tracks, waveforms, duration])
  const rows = [{ name: 'Весь микс' }, ...tracks]
  const { root, selected, playing, position, volume, setVolume, error, setError, players, end, seek, toggle, onPause } = useMultitrackPlayback(duration)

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
  }, [api, item, indices, root])

  function ready() {
    const list = players()
    if (list.some(audio => !Number.isFinite(audio.duration))) return
    const length = Math.max(...list.map(end))
    setDuration(length)
    if (!indices || indices.length === item.tracks.length) onDuration(length)
    setAudioReady(true)
  }

  const divisions = Math.min(6, Math.max(1, Math.floor(duration)))
  return <div ref={root} className="mt-timeline">
    {tracks.map((_, i) => <audio hidden key={i} preload="auto"
      muted={muted.includes(i) || (solo.length > 0 && !solo.includes(i))}
      onError={() => setError(true)} onLoadedMetadata={ready}
      data-gain={tracks[i].gain}
      data-offset={tracks[i].offsetSeconds ?? 0}
      onPause={onPause} />)}
    <div className="mt-scale">
      {Array.from({ length: divisions + 1 }, (_, i) => <span key={i}>{time(duration * i / divisions)}</span>)}
    </div>
    <div className="mt-rows" style={{ '--step': 100 / divisions + '%', '--paused-cursor': (duration ? position / duration * 100 : 0) + '%' }}>
      {rows.map((row, i) => {
        const index = i - 1
        const active = selected === index
        const Icon = active && playing ? Pause : Play
        const start = row.offsetSeconds ?? 0
        const length = row.seconds ?? duration
        const heading = headings?.get(index)
        return <Fragment key={i}>
          {heading && <h4 className="mt-group-heading"><GroupLabel {...heading} /></h4>}
          <div className="mt-lane" data-active={active}>
            <Button isIconOnly radius="full" isDisabled={!duration || !audioReady} aria-label={(active && playing ? 'Пауза ' : 'Воспроизвести ') + row.name}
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
            <div className="min-w-0 max-[681px]:col-span-full" style={duration && row.seconds ? {
              marginLeft: start / duration * 100 + '%', width: length / duration * 100 + '%',
            } : undefined}>
              <AudioScrubber previewPeaks={i ? waveforms[index]?.peaks : mix} duration={length}
                currentTime={position - start} onSeek={value => seek(value + start)} />
            </div>
          </div>
        </Fragment>
      })}
      <div className="mt-grid" aria-hidden="true"><i /></div>
    </div>
    {error && <p role="alert">Не удалось воспроизвести файл.</p>}
    <div className="mt-transport">
      <strong><Headphones size={20} />{rows[selected + 1].name}</strong>
      <b>{time(position)}  /  {time(duration)}</b>
      <Slider size="sm" aria-label="Громкость" value={volume} startContent={<Volume2 size={20} />}
        onChange={value => { setVolume(value); players().forEach(audio => { audio.volume = value / 100 * Number(audio.dataset.gain ?? 1) }) }} />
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
    <TrackPicker item={item} api={api} onDuration={onDuration} />
    {error && <p role="alert">{error}</p>}
  </article>
}

export default function Multitracks({ song, session }) {
  const api = useMemo(() => multitracks(song, session, false), [song, session])
  return <MultitrackWorkspace song={song} api={api} />
}

export function MultitrackWorkspace({ song, api }) {
  const [params, setParams] = useSearchParams()
  const creating = params.get('multitrack') === 'new'
  function showCreatePage(show) {
    const next = new URLSearchParams(params)
    if (show) next.set('multitrack', 'new')
    else next.delete('multitrack')
    setParams(next, { replace: !show })
  }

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
    if (creating) showCreatePage(false)
    setDialog(null)
    setMessage(text + (api.local ? ' локально.' : '.'))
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
      await api.remove(dialog.item)
      saved('Мультитрек удалён')
    } catch (cause) {
      setDeleteError(cause.message === 'conflict' ? 'Аранжировка изменена. Обновите страницу.' : 'Не удалось удалить мультитрек.')
    } finally { setDeleting(false) }
  }

  if (creating) return <MultitrackForm song={song} api={api} onSaved={saved} onClose={() => showCreatePage(false)} />

  return <section className="mt-stack">
    <div className="mt-row mt-heading">
      <h2>Мультитреки {items && <span>{items.length}</span>}</h2>
      <Button color="primary" isDisabled={!items} onPress={() => showCreatePage(true)}><Plus size={16} />Добавить мультитрек</Button>
    </div>
    {message && <p role="status">{message}</p>}
    {items === null && <Spinner label="Загрузка мультитреков" />}
    {items === false && <div role="alert">
      <p>{api.local ? 'Локальное хранилище недоступно.' : 'Сервис LiveTracks недоступен.'}</p>
      <Button variant="flat" onPress={() => { setItems(null); setRevision(n => n + 1) }}>Повторить</Button>
    </div>}
    {items && !items.length && <p className="mt-card">Добавьте первый мультитрек для этой песни.</p>}
    {items?.length > 0 && <Browser items={items} api={api} onAction={open} />}
    {api.local && <small>Деморежим · Все изменения и файлы хранятся только в этом браузере.</small>}
    {dialog?.action === 'delete' ? <Modal isOpen onClose={() => setDialog(null)} isDismissable={!deleting} hideCloseButton={deleting} isKeyboardDismissDisabled={deleting}>
      <ModalContent>
        <ModalHeader>Удалить мультитрек?</ModalHeader>
        <ModalBody className="mt-stack">
          <p>Аранжировка „{dialog.item.name}“ и все входящие в неё дорожки будут удалены без возможности восстановления.</p>
          {api.local && <small>Удаление только в этом браузере.</small>}
          {deleteError && <p role="alert">{deleteError}</p>}
        </ModalBody>
        <ModalFooter>
          <Button variant="light" isDisabled={deleting} onPress={() => setDialog(null)}>Отмена</Button>
          <Button color="danger" isLoading={deleting} onPress={remove}>Удалить</Button>
        </ModalFooter>
      </ModalContent>
    </Modal> : dialog && <LoadTracks api={api} item={dialog.item} key={dialog.item.id} onCancel={() => setDialog(null)}>
      {data => <MultitrackForm song={song} item={data} api={api} onSaved={saved} onClose={() => setDialog(null)} />}
    </LoadTracks>}
  </section>
}
