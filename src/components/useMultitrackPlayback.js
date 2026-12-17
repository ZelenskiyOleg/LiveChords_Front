import { useEffect, useRef, useState } from 'react'
import { createSource } from './audio-ui/primitive'
import { pauseOtherAudio } from './audioPlayback.js'

export function useMultitrackPlayback(duration) {
  const root = useRef(null)
  const [selected, select] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [clock] = useState(() => createSource(0))
  const [position, setPosition] = useState(0)
  const [volume, setVolume] = useState(82)
  const [error, setError] = useState(false)
  const players = () => Array.from(root.current.querySelectorAll('audio'))

  const transport = useRef(null)
  const offset = audio => Number(audio.dataset.offset)
  const end = audio => offset(audio) + (Number.isFinite(audio.duration) ? audio.duration : 0)

  useEffect(() => () => {
    transport.current?.abort()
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

  function start(index, value) {
    stop(value)
    const list = players()
    const group = index < 0 ? list : [list[index]]
    const finish = Math.max(...group.map(end))
    if (!finish) return
    const from = value >= finish ? 0 : value
    clock.set(from)
    pauseOtherAudio(group[0])
    select(index)
    setError(false)
    setPlaying(true)
    const controller = new AbortController()
    controller.active = new Set()
    transport.current = controller
    const { signal } = controller
    const epoch = performance.now()
    const elapsed = () => from + (performance.now() - epoch) / 1000
    for (const audio of group) {
      if (end(audio) <= from) continue
      if (offset(audio) > from) audio.currentTime = 0
      audio.volume = volume / 100 * Number(audio.dataset.gain ?? 1)
      function play() {
        if (signal.aborted || elapsed() >= end(audio)) return
        controller.active.add(audio)
        audio.currentTime = Math.max(0, elapsed() - offset(audio))
        audio.play().catch(() => {
          if (!signal.aborted) {
            stop(from)
            setError(true)
          }
        })
      }
      const delay = offset(audio) - from
      if (delay <= 0) play()
      else {
        const timer = setTimeout(play, delay * 1000)
        signal.addEventListener('abort', () => clearTimeout(timer))
      }
    }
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
    else start(index, position)
  }

  function onPause(event) {
    const audio = event.currentTarget
    if (audio.paused && !audio.ended && transport.current?.active.has(audio) && audio.currentTime < audio.duration) stop(clock.getSnapshot())
  }

  return { root, clock, selected, playing, position, volume, setVolume, error, setError, players, end, stop, seek, toggle, onPause }
}

export const time = value => Math.floor(value / 60) + ':' + String(Math.floor(value % 60)).padStart(2, '0')
