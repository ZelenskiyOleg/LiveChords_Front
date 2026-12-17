import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Button, Dropdown, DropdownItem, DropdownMenu, DropdownTrigger, Input, Slider } from '@heroui/react'
import { ChevronDown, GripVertical, Pencil, Plus, Trash2 } from 'lucide-react'

const alphabet = new Intl.Collator('ru', { numeric: true, sensitivity: 'base' })
const colors = ['#6366f1', '#8b5cf6', '#22c55e', '#0891b2', '#d97706', '#db2777']

const palette = [
  ['#2563eb', 'Синий'], ['#0891b2', 'Голубой'], ['#0d9488', 'Бирюзовый'],
  ['#16a34a', 'Зелёный'], ['#ca8a04', 'Жёлтый'], ['#ea580c', 'Оранжевый'],
  ['#dc2626', 'Красный'], ['#db2777', 'Розовый'], ['#9333ea', 'Фиолетовый'],
  ['#475569', 'Серый'],
]

function TrackColor({ track, busy, onChange }) {
  const label = 'Цвет дорожки ' + track.name
  const color = track.color ?? palette[0][0]
  return <Dropdown>
    <DropdownTrigger>
      <Button type="button" size="sm" isIconOnly variant="light" isDisabled={busy} aria-label={label} title={label}>
        <span className="size-4 rounded-full" style={{ backgroundColor: color }} />
      </Button>
    </DropdownTrigger>
    <DropdownMenu aria-label={label} selectionMode="single" disallowEmptySelection
      selectedKeys={[color]} onAction={onChange}>
      {palette.map(([value, name]) => <DropdownItem key={value}
        startContent={<span className="size-3 rounded-full" style={{ backgroundColor: value }} />}>
        {name}
      </DropdownItem>)}
    </DropdownMenu>
  </Dropdown>
}

function Controls({ label, channel, update, disabled }) {
  const level = channel.level ?? 100
  return <div className="ml-auto flex items-center gap-1.5">
    <Slider aria-label={'Громкость ' + label} className="w-28 sm:w-40" size="sm" value={level}
      isDisabled={disabled} onChange={value => update({ level: value })} />
    <span className="w-8 text-right text-xs tabular-nums text-slate-500">{level}</span>
    {['mute', 'solo'].map((action, i) => {
      const pressed = !!channel[action]
      const title = ['Отключить звук', 'Соло'][i] + ' · ' + label
      return <Button key={action} type="button" isIconOnly size="sm" radius="sm" title={title}
        className="h-7 min-w-7 w-7 border-1 border-slate-300" aria-label={title} aria-pressed={pressed}
        variant={pressed ? 'solid' : 'bordered'} color={pressed ? 'primary' : 'default'} isDisabled={disabled}
        onPress={() => update({ [action]: !pressed })}>
        {i ? 'S' : 'M'}
      </Button>
    })}
  </div>
}

export default function MultitrackMixer({ tracks, groups, edit, updateGroup, choose, add, move, remove, busy, available }) {
  const [collapsed, setCollapsed] = useState([])
  const ids = [...new Set(['click', 'guide', ...tracks.map(t => t.group).filter(Boolean)]), 'loose']
  const [renaming, setRenaming] = useState(null)
  const [dragged, setDragged] = useState(null)
  const [over, setOver] = useState(null)
  const defaults = { click: 'Click', guide: 'Guide', loose: 'Без группы' }
  const names = new Map(ids.map(id => [id, groups[id]?.name || defaults[id] || 'Без названия']))

  const [selection, setSelection] = useState([])
  const anchor = useRef(null)
  const sections = ids.map(id => {
    const members = tracks.map((track, index) => ({ track, index })).filter(m => (m.track.group ?? 'loose') === id)
    if (id !== 'loose') members.sort((a, b) => alphabet.compare(a.track.name, b.track.name))
    return { id, members }
  })
  const visible = sections.flatMap(({ id, members }) => collapsed.includes(id) ? []
    : members.filter(m => !m.track.autoClick).map(m => m.track.uid))
  const selected = visible.filter(uid => selection.includes(uid))

  function selectTrack(event, uid) {
    if (busy || event.target.closest('button, [role=slider], input[type=range]')) return
    const first = visible.indexOf(anchor.current)
    const last = visible.indexOf(uid)
    if (event.shiftKey && first >= 0) {
      event.currentTarget.focus({ preventScroll: true })
      setSelection(visible.slice(Math.min(first, last), Math.max(first, last) + 1))
    } else {
      anchor.current = uid
      setSelection([uid])
    }
  }

  const shortcut = useEffectEvent(event => {
    if (busy || document.fullscreenElement || event.altKey || !(event.metaKey || event.ctrlKey) || event.code !== 'KeyG' || selected.length < 2) return
    if (event.target.closest('input:not([type=range]), textarea, [contenteditable=true], [role=menu]')) return
    event.preventDefault()
    if (!event.repeat) transfer(selected[0], 'new')
  })
  useEffect(() => {
    const handler = event => shortcut(event)
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  function finishRename() {
    const name = renaming.name.trim()
    if (name) updateGroup(renaming.id, { name })
    setRenaming(null)
  }

  function transfer(uid, group) {
    move(selected.includes(uid) ? selected : [uid], group === 'loose' ? null : group)
    setSelection([])
    anchor.current = null
    setCollapsed(old => old.filter(id => id !== group))
  }

  function dropTarget(event) {
    const id = event.target.closest('[data-mixer-group]')?.dataset.mixerGroup
    return id ?? 'loose'
  }

  function dragOver(event) {
    const files = event.dataTransfer.types.includes('Files')
    if (!files && !dragged) return
    event.preventDefault()
    const destination = dropTarget(event)
    const blocked = busy || (dragged && selected.length < 2 && (dragged.group ?? 'loose') === destination)
    event.dataTransfer.dropEffect = blocked ? 'none' : files ? 'copy' : 'move'
    setOver(blocked ? null : destination)
  }

  function drop(event) {
    event.preventDefault()
    setOver(null)
    setDragged(null)
    if (busy) return
    const id = dropTarget(event)
    if (event.dataTransfer.files.length) {
      add(event.dataTransfer.files, id === 'loose' ? null : id)
      setCollapsed(old => old.filter(key => key !== id))
    } else if (dragged) {
      transfer(dragged.uid, id)
    }
  }

  return <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-[var(--surface)]"
    onDragOver={dragOver} onDrop={drop}
    onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOver(null) }}
    onDragEnd={() => { setDragged(null); setOver(null) }}>
    {sections.map(({ id, members }, n) => {
      const loose = id === 'loose'
      const name = names.get(id)
      const closed = collapsed.includes(id)
      const groupLabel = 'Группа ' + name
      return <section key={id} data-mixer-group={id}
        className={`px-3 py-2 ${over === id ? 'bg-primary/10 ring-2 ring-inset ring-primary' : ''}`}>
        {loose ? <div className="flex flex-wrap items-center justify-between gap-2 py-1">
          <div className="flex items-center gap-2">
            <strong className="font-medium">Без группы</strong>
            <Button type="button" isIconOnly size="sm" variant="light" isDisabled={busy}
              aria-label="Добавить дорожки без группы" onPress={() => choose()}><Plus size={16} /></Button>
          </div>
          <small>{dragged ? 'Убрать из группы' : 'Перетащите сюда аудиофайлы'}</small>
        </div> : <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Button type="button" size="sm" isIconOnly variant="light" aria-label={groupLabel} aria-expanded={!closed}
              onPress={() => setCollapsed(old => closed ? old.filter(v => v !== id) : [...old, id])}>
              <ChevronDown className={closed ? '-rotate-90' : ''} size={16} />
            </Button>
            <span className="h-6 w-1 shrink-0 rounded" style={{ backgroundColor: colors[n % colors.length] }} />
            {renaming?.id === id ? <Input autoFocus size="sm" aria-label="Название группы" value={renaming.name}
              onFocus={event => event.target.select()} onValueChange={value => setRenaming({ id, name: value })}
              onBlur={finishRename} onKeyDown={event => {
                if (event.key === 'Enter' || event.key === 'Escape') {
                  event.preventDefault()
                  event.stopPropagation()
                  if (event.key === 'Enter') finishRename()
                  else setRenaming(null)
                }
              }} /> : <Button type="button" size="sm" variant="light" isDisabled={busy}
                className="min-w-0 justify-start px-1 text-sm font-medium" aria-label={'Переименовать группу ' + name}
                onPress={() => setRenaming({ id, name })}>
                <span className="truncate">{name}</span><Pencil size={13} className="shrink-0 text-slate-400" />
              </Button>}
            <span className="rounded-full bg-slate-100 px-2 text-xs text-slate-500">{members.length}</span>
            <Button type="button" isIconOnly size="sm" variant="light" isDisabled={busy}
              aria-label={'Добавить в группу ' + name} onPress={() => choose(id)}><Plus size={16} /></Button>
          </div>
          <Controls label={groupLabel} channel={groups[id] ?? {}} update={fields => updateGroup(id, fields)}
            disabled={busy || !available || !members.length} />
        </div>}
        {!closed && members.map(({ track, index }) => <div key={track.uid}
          tabIndex={-1} data-track={track.uid} data-selected={selected.includes(track.uid)}
          onClick={event => { if (!track.autoClick) selectTrack(event, track.uid) }}
          onMouseDown={event => {
            if (event.shiftKey && !track.autoClick && !event.target.closest('button')) event.preventDefault()
          }}
          className="flex flex-wrap items-center gap-2 rounded-md py-1 data-[selected=true]:bg-primary/10">
          {track.autoClick ? <span className="w-8" /> : <div draggable={!busy} title={'Перетащить ' + track.name}
            className="grid size-8 cursor-grab place-items-center text-slate-500 active:cursor-grabbing"
            onDragStart={event => {
              event.dataTransfer.effectAllowed = 'move'
              event.dataTransfer.setData('application/x-livechords-track', track.uid)
              setDragged(track)
            }}>
            <GripVertical size={18} className="pointer-events-none" />
          </div>}
          <TrackColor track={track} busy={busy} onChange={color => edit(index, { color })} />
          <Input size="sm" variant="flat" className="min-w-36 flex-1" aria-label={'Дорожка ' + (index + 1)}
            classNames={{ inputWrapper: 'bg-transparent shadow-none' }} isReadOnly={track.autoClick}
            value={track.name} isDisabled={busy} onValueChange={name => edit(index, { name })} />
          {!track.autoClick && <Button type="button" isIconOnly size="sm" variant="light" aria-label={'Убрать ' + track.name}
            isDisabled={busy} onPress={() => remove(index)}><Trash2 size={15} /></Button>}
          <Controls label={track.name} channel={track} update={fields => edit(index, fields)}
            disabled={busy || !available} />
        </div>)}
      </section>
    })}
  </div>
}
