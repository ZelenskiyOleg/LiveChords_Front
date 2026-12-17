import { Pause, Play, SkipBack, Square } from 'lucide-react'
import { time, useMultitrackPlayback } from './useMultitrackPlayback.js'
import { Button, Input, Slider } from '@heroui/react'
import { memo, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { Timeline } from './audio-ui/timeline'
import { Waveform } from './audio-ui/waveform/react'
import { useTrackPeaks } from './waveformPeaks.js'

function PreviewAudio({ track, onReady, onPause, onError }) {
  const ref = useRef(null)
  useEffect(() => {
    const audio = ref.current
    const url = URL.createObjectURL(track.file)
    audio.src = url
    return () => {
      audio.pause()
      URL.revokeObjectURL(url)
    }
  }, [track.file])
  useEffect(() => {
    ref.current.volume = 0.82 * track.gain
  }, [track.gain])
  return <audio ref={ref} muted={track.muted} data-gain={track.gain} hidden preload="metadata" data-offset={track.offsetSeconds ?? 0}
    onLoadedMetadata={onReady} onPause={onPause} onError={onError} />
}

// Рисуем видимую часть клипа и по одному соседнему участку для прокрутки.
const tileWidth = 2048
const maxScale = 400
const beatWidth = 24

const ClipWaveform = memo(function ClipWaveform({ waveform, width, left, visible }) {
  const peaks = waveform?.peaks
  if (!peaks) return <small className="px-2">{waveform === null ? 'Волна недоступна' : 'Анализ…'}</small>
  const first = Math.max(0, Math.floor((visible[0] - left) / tileWidth) - 1)
  const last = Math.min(Math.ceil(width / tileWidth), Math.ceil((visible[1] - left) / tileWidth) + 1)
  const tiles = []
  for (let i = first; i < last; i++) {
    const from = i * tileWidth
    const to = Math.min(width, from + tileWidth)
    tiles.push(<Waveform.Root key={i} className="absolute inset-y-0" style={{ left: from, width: to - from }}
      duration={width} range={[from, to]} peaks={peaks} disabled>
      <Waveform.Canvas className="absolute inset-0 h-full w-full" style={{ '--waveform-color': 'var(--track-color)' }}
        variant="mirror" barWidth={0.25} barGap={0} />
    </Waveform.Root>)
  }
  return <div aria-hidden="true" className="pointer-events-none relative h-9">{tiles}</div>
})

export default function MultitrackGrid({ sections, setSections, division, expanded, tracks, bpm, meter, edit, busy }) {
  const [, count, unit] = /^\s*([1-9]\d?)\s*\/\s*(1|2|4|8|16|32)\s*$/.exec(meter) ?? ['', '4', '4']
  const beat = 4 / Number(unit)
  const bar = beat * Number(count)
  const rate = bpm / 60
  const resolution = Math.ceil(beatWidth * maxScale / 100 * rate / beat * window.devicePixelRatio)
  const waveforms = useTrackPeaks(tracks, resolution)
  const [visible, setVisible] = useState([0, window.innerWidth])
  const [scale, setScale] = useState(100)
  const viewport = useRef(null)
  function changeScale(next, anchor = 0) {
    const element = viewport.current
    const left = (element.scrollLeft + anchor) * next / scale - anchor
    setScale(next)
    requestAnimationFrame(() => { element.scrollLeft = left })
  }
  const wheelZoom = useEffectEvent(event => {
    const mac = /Mac/.test(navigator.platform)
    if (!(mac ? event.metaKey : event.ctrlKey)) return
    if (busy || event.shiftKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
    event.preventDefault()
    event.stopPropagation()
    const next = Math.max(10, Math.min(maxScale, scale - Math.sign(event.deltaY) * 10))
    changeScale(next, event.clientX - viewport.current.getBoundingClientRect().left)
  })
  useEffect(() => {
    const element = viewport.current
    const wheel = event => wheelZoom(event)
    element.addEventListener('wheel', wheel, { passive: false, capture: true })
    return () => element.removeEventListener('wheel', wheel, true)
  }, [])

  const pixels = beatWidth * scale / 100 / beat
  const duration = Math.max(...tracks.map(t => (t.offsetSeconds ?? 0) + t.seconds))
  const end = duration * rate
  const { root, position, clock, playing, seek, stop, toggle, error, setError, onPause } = useMultitrackPlayback(duration)
  const playhead = useMemo(() => ({
    getSnapshot: () => clock.getSnapshot() * rate,
    subscribe: clock.subscribe,
  }), [clock, rate])
  const [loaded, setLoaded] = useState([])
  const ready = tracks.every((track, index) => loaded[index] === track.file)
  const space = useEffectEvent(event => {
    if (event.code !== 'Space' || event.altKey || event.metaKey || event.ctrlKey || !ready || busy) return
    if (event.target.closest('input:not([type=range]), textarea, select, [contenteditable=true], [role=menu]')) return
    if (event.target.closest('button:focus-visible') && !event.target.closest('[data-play-toggle]')) return
    event.preventDefault()
    event.stopPropagation()
    if (!event.repeat) toggle(-1)
  })
  useEffect(() => {
    const keydown = event => space(event)
    window.addEventListener('keydown', keydown, true)
    return () => window.removeEventListener('keydown', keydown, true)
  }, [])
  const [moving, setMoving] = useState(null)
  const [selectedId, select] = useState(null)
  const selected = sections.find(s => s.id === selectedId)
  const bars = Math.max(16, Math.ceil(Math.max(end, (sections.at(-1)?.endSeconds ?? 0) * rate) / bar) + 8)
  const labelStep = Math.max(1, Math.ceil(40 / (pixels * bar)))
  const step = 4 / division
  const cursor = Math.round(position * rate / step) * step / rate
  const occupied = sections.some(s => cursor >= s.startSeconds && cursor < s.endSeconds)
  function addSection() {
    const next = sections.find(s => s.startSeconds > cursor)
    const section = {
      id: crypto.randomUUID(), name: 'Часть ' + (sections.length + 1),
      startSeconds: cursor, endSeconds: Math.min(cursor + 4 * bar / rate, next?.startSeconds ?? duration, duration),
    }
    setSections([...sections, section].sort((a, b) => a.startSeconds - b.startSeconds))
    select(section.id)
  }
  function updateSection(id, fields) {
    setSections(old => old.map(s => s.id === id ? { ...s, ...fields } : s))
  }
  function changeRegion([from, to], { region }) {
    const index = sections.findIndex(s => s.id === region)
    if (index < 0) return
    const min = sections[index - 1]?.endSeconds ?? 0
    const max = Math.min(duration, sections[index + 1]?.startSeconds ?? duration)
    const startSeconds = Math.max(min, from / rate)
    const endSeconds = Math.min(max, to / rate)
    if (startSeconds >= endSeconds || from / rate < min - 1e-6 || to / rate > max + 1e-6) return
    select(region)
    updateSection(region, { startSeconds, endSeconds })
  }
  const backgroundImage = [bar, step].filter(value => value * pixels >= 2).map((step, i) =>
    `repeating-linear-gradient(90deg,${i ? '#80808030' : '#80808070'} 0 1px,transparent 1px ${pixels * step}px)`
  ).join(',')

  return <>
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" variant="flat" isDisabled={busy || occupied || cursor >= duration}
        onPress={addSection}>Добавить часть у курсора</Button>
      {selected ? <>
        <Input size="sm" className="max-w-52" aria-label="Название части" value={selected.name}
          isDisabled={busy} onValueChange={name => updateSection(selected.id, { name })} />
        <span className="text-sm tabular-nums">{time(selected.startSeconds)} – {time(selected.endSeconds)}</span>
        <Button type="button" size="sm" color="danger" variant="light" isDisabled={busy}
          onPress={() => setSections(sections.filter(s => s.id !== selectedId))}>Удалить часть</Button>
      </> : <small>Установите курсор на начало куплета, припева или другой части.</small>}
    </div>
    <Timeline.Root onRegionChange={changeRegion} duration={bars * bar} tempo={bpm} signature={{ beatsPerBar: +count, beatUnit: +unit }}
      onRangeChange={([from, to]) => {
        const start = Math.floor(from * pixels / 512) * 512
        const end = Math.ceil(to * pixels / 512) * 512
        setVisible(old => old[0] === start && old[1] === end ? old : [start, end])
      }}
      source={playhead} onPositionChange={value => seek(Math.min(duration, value / rate))}
      zoom={pixels} disabled={busy} snapStep={step} step={step}
      onClipChange={(value, details) => {
        if (playing) stop(position)
        if (details.reason === 'drag') setMoving({ clip: details.clip, start: value.start })
        else edit(Number(details.clip), { offsetSeconds: value.start / rate })
      }}
      onClipCommitted={(value, details) => {
        if (details.reason !== 'drag') return
        setMoving(null)
        edit(Number(details.clip), { offsetSeconds: value.start / rate })
      }}>
      <Timeline.Viewport ref={viewport} className={expanded ? 'max-h-[calc(100dvh-10rem)]' : 'max-h-[60dvh]'}>
        <Timeline.Lane className="sticky top-0 flex h-6 text-xs" style={{ backgroundImage }}>
          {Array.from({ length: Math.min(2000, Math.ceil(bars / labelStep)) }, (_, i) =>
            <span key={i} className="shrink-0 pl-1" style={{ width: pixels * bar * labelStep }}>{i * labelStep + 1}</span>)}
        </Timeline.Lane>
        <Timeline.Lane seekable className="h-8 border-b border-default-200" style={{ backgroundImage }}>
          {sections.map(s => <Timeline.Region key={s.id} region={s.id} aria-label={'Часть ' + s.name}
            value={[s.startSeconds * rate, s.endSeconds * rate]} minLength={Math.min(step, (s.endSeconds - s.startSeconds) * rate)}
            onPointerDownCapture={() => select(s.id)} onFocus={() => select(s.id)}
            className={'h-8 cursor-grab select-none overflow-hidden rounded border px-3 py-1 text-sm ' +
              (s.id === selectedId ? 'border-primary bg-primary-100' : 'border-default-300 bg-default-100')}>
            <span className="sticky left-0 block w-fit max-w-full truncate">{s.name}</span>
            {['start', 'end'].map(edge => <Timeline.RegionHandle key={edge} region={s.id} edge={edge}
              aria-label={(edge === 'start' ? 'Начало части ' : 'Конец части ') + s.name}
              className={'absolute inset-y-0 w-2 cursor-ew-resize bg-primary/30 focus-within:bg-primary ' +
                (edge === 'start' ? 'left-0' : 'right-0')} />)}
          </Timeline.Region>)}
          <Timeline.Playhead className="pointer-events-none inset-y-0 z-10 w-px bg-danger" />
        </Timeline.Lane>
        {tracks.map((t, i) => {
          const clip = String(i)
          const start = moving?.clip === clip ? moving.start : (t.offsetSeconds ?? 0) * rate
          return <Timeline.Lane seekable key={i} className="h-16 border-b border-default-200" style={{ backgroundImage }}>
            <Timeline.Clip movable={!t.autoClick} clip={clip} aria-label={'Начало ' + t.name}
              style={{ '--track-color': t.color ?? '#2563eb', backgroundColor: 'color-mix(in srgb, var(--track-color) 15%, transparent)' }}
              className="h-15 cursor-text overflow-hidden rounded-sm text-foreground focus-within:ring-2 focus-within:ring-inset focus-within:ring-[var(--track-color)]"
              value={{ start, length: t.seconds * rate, offset: 0, fadeIn: 0, fadeOut: 0 }}>
              <Timeline.ClipHeader clip={clip}
                style={{ backgroundColor: 'color-mix(in srgb, var(--track-color) 28%, transparent)', borderColor: 'var(--track-color)' }}
                className={`h-6 select-none border-b ${t.autoClick ? '' : 'cursor-grab active:cursor-grabbing'}`}>
                <div className="sticky left-0 w-fit max-w-full truncate px-2 text-sm">
                  {t.name}
                </div>
              </Timeline.ClipHeader>
              <ClipWaveform waveform={waveforms[i]} width={t.seconds * rate * pixels} left={start * pixels} visible={visible} />
            </Timeline.Clip>
            <Timeline.Playhead className="pointer-events-none inset-y-0 z-10 w-px bg-danger" />
          </Timeline.Lane>
        })}
      </Timeline.Viewport>
    </Timeline.Root>
    <div ref={root} className="flex flex-wrap items-center gap-3">
      {tracks.map((track, i) => <PreviewAudio key={i} track={track} onPause={onPause}
        onReady={() => setLoaded(old => {
          const next = [...old]
          next[i] = track.file
          return next
        })} onError={() => setError(true)} />)}
      <Button type="button" isIconOnly variant="flat" aria-label="В начало" isDisabled={busy} onPress={() => seek(0)}>
        <SkipBack size={18} />
      </Button>
      <Button data-play-toggle type="button" color="primary" isDisabled={busy || !ready} onPress={() => toggle(-1)}>
        {playing ? <Pause size={18} /> : <Play size={18} />}
        {playing ? 'Пауза' : 'Воспроизвести'}
      </Button>
      <Button type="button" isIconOnly variant="flat" aria-label="Стоп" isDisabled={busy} onPress={() => stop(0)}>
        <Square size={16} />
      </Button>
      <span className="tabular-nums">{time(position)} / {time(duration)}</span>
      <Slider className="max-w-xs sm:ml-auto" label="Масштаб времени" size="sm" minValue={10} maxValue={maxScale}
        step={10} value={scale} getValue={value => value + '%'} onChange={next => changeScale(next)} isDisabled={busy} />
    </div>
    {error && <p role="alert">Не удалось воспроизвести дорожку.</p>}
  </>
}

export function TrackMetadata({ file, onReady, onError }) {
  const loaded = useEffectEvent(onReady)
  const failed = useEffectEvent(onError)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    const audio = new Audio()
    audio.preload = 'metadata'
    audio.onloadedmetadata = () => Number.isFinite(audio.duration) && audio.duration > 0 ? loaded(audio.duration) : failed()
    audio.onerror = () => failed()
    audio.src = url
    return () => {
      audio.onloadedmetadata = audio.onerror = null
      URL.revokeObjectURL(url)
    }
  }, [file])
  return null
}
