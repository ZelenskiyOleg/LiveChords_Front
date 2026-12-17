import { useEffect, useRef, useState } from 'react'
import { createSource } from './audio-ui/primitive'
import { pauseOtherAudio, scheduleTracks } from './audioPlayback.js'

export function useMultitrackPlayback(duration) {
  const root = useRef(null)
  const [selected, select] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [clock] = useState(() => createSource(0))
  const [position, setPosition] = useState(0)
  const [volume, setVolume] = useState(82)
  const [error, setError] = useState(false)
  const players = () => Array.from(root.current.querySelectorAll('audio'))

  const context = useRef(null)
  const buffers = useRef(new WeakMap())
  const transport = useRef(null)
  const offset = audio => Number(audio.dataset.offset)
  const end = audio => offset(audio) + (Number.isFinite(audio.duration) ? audio.duration : 0)

  useEffect(() => () => {
    transport.current?.abort()
    context.current?.close()
    context.current = null
  }, [])

  function stop(value) {
    transport.current?.abort()
    transport.current = null
    players().forEach(audio => audio.pause())
    setPlaying(false)
    clock.set(value)
    setPosition(value)
  }

  function seek(value) {
    if (playing) start(selected, value)
    else {
      clock.set(value)
      setPosition(value)
    }
  }

  async function decode(audio, engine) {
    const url = audio.src
    const cached = buffers.current.get(audio)
    if (cached?.url === url) return cached.buffer
    const buffer = fetch(url).then(response => {
      if (!response.ok) throw new Error('Не удалось загрузить дорожку')
      return response.arrayBuffer()
    }).then(bytes => engine.decodeAudioData(bytes))
    buffers.current.set(audio, { url, buffer })
    try {
      return await buffer
    } catch (error) {
      if (buffers.current.get(audio)?.buffer === buffer) buffers.current.delete(audio)
      throw error
    }
  }

  async function start(index, value) {
    stop(value)
    const list = players()
    const group = index < 0 ? list : [list[index]]
    const finish = Math.max(...group.map(end))
    if (!Number.isFinite(finish) || finish <= 0) return
    const from = value >= finish ? 0 : value
    clock.set(from)
    setPosition(from)
    pauseOtherAudio(group[0])
    select(index)
    setError(false)
    setPlaying(true)
    const controller = new AbortController()
    transport.current = controller
    const { signal } = controller
    const pause = () => stop(clock.getSnapshot())
    document.addEventListener('livechords:pause-multitrack', pause, { signal })
    const sources = []
    let engine, epoch
    try {
      if (!context.current) context.current = new AudioContext()
      engine = context.current
      for (const audio of group) audio.volume = volume / 100 * Number(audio.dataset.gain ?? 1)
      await engine.resume()
      // Готовим дорожки по очереди, чтобы не читать все исходные файлы в память одновременно.
      for (const audio of group) {
        if (signal.aborted) return
        if (end(audio) <= from) continue
        audio.addEventListener('emptied', pause, { signal })
        const buffer = await decode(audio, engine)
        if (signal.aborted) return
        const startAt = offset(audio)
        if (startAt + buffer.duration <= from) continue
        const source = engine.createBufferSource()
        source.buffer = buffer
        const gain = engine.createGain()
        const syncGain = () => { gain.gain.value = audio.muted ? 0 : audio.volume }
        syncGain()
        audio.addEventListener('volumechange', syncGain, { signal })
        source.connect(gain).connect(engine.destination)
        const entry = { source, startAt, started: false }
        signal.addEventListener('abort', () => {
          if (entry.started) source.stop()
          source.disconnect()
          gain.disconnect()
        })
        sources.push(entry)
      }
      epoch = scheduleTracks(engine, sources, from)
    } catch {
      if (!signal.aborted) {
        stop(from)
        setError(true)
      }
      return
    }
    const elapsed = () => from + Math.max(0, engine.currentTime - epoch)
    const lanes = root.current.querySelector('.mt-rows')
    let last = 0
    function draw(now) {
      if (signal.aborted) return
      const current = elapsed()
      if (current >= finish) return stop(0)
      clock.set(current)
      lanes?.style.setProperty('--cursor', current / duration * 100 + '%')
      if (now - last >= 80) {
        last = now
        setPosition(current)
      }
      requestAnimationFrame(draw)
    }
    signal.addEventListener('abort', () => lanes?.style.removeProperty('--cursor'))
    requestAnimationFrame(draw)
  }

  function toggle(index) {
    if (playing && index === selected) stop(clock.getSnapshot())
    else start(index, clock.getSnapshot())
  }

  return { root, clock, selected, playing, position, volume, setVolume, error, setError, players, end, stop, seek, toggle }
}

export const time = value => Math.floor(value / 60) + ':' + String(Math.floor(value % 60)).padStart(2, '0')
