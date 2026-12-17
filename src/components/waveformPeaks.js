import { previewPeaks } from '../api/multitracks.js'
import { useEffect, useMemo, useState } from 'react'

export function waveformPeaks(buffer, count) {
  const peaks = new Float32Array(count)
  let max = 0.001
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel)
    let i = 0
    for (let bin = 0; bin < count; bin++) {
      const end = Math.floor((bin + 1) * samples.length / count)
      let peak = peaks[bin]
      while (i < end) peak = Math.max(peak, Math.abs(samples[i++]))
      peaks[bin] = peak
      max = Math.max(max, peak)
    }
  }
  return peaks.map(peak => peak / max)
}

// Декодируем по одному файлу, в кэше оставляем только огибающую.
const cache = new WeakMap()
let pending = Promise.resolve()

export function useTrackPeaks(tracks, resolution = 100) {
  const [revision, refresh] = useState(0)
  useEffect(() => {
    let active = true
    const sufficient = file => {
      const entry = cache.get(file)
      return entry === null || entry?.resolution >= resolution
    }
    for (const { file, seconds } of tracks) {
      if (!file || sufficient(file)) continue
      const samples = previewPeaks(file)
      if (samples && resolution <= 100) {
        const max = samples.reduce((a, b) => Math.max(a, b), 1)
        cache.set(file, { resolution: 100, peaks: Float32Array.from(samples, n => n / max), duration: seconds })
        queueMicrotask(() => { if (active) refresh(n => n + 1) })
        continue
      }
      pending = pending.then(async () => {
        if (!active) return
        if (!sufficient(file)) {
          try {
            const context = new OfflineAudioContext(1, 1, 24000)
            const buffer = await context.decodeAudioData(await file.arrayBuffer())
            const count = Math.min(buffer.length, Math.max(512, Math.ceil(buffer.duration * resolution)))
            cache.set(file, { resolution, peaks: waveformPeaks(buffer, count), duration: buffer.duration })
          } catch {
            cache.set(file, null)
          }
        }
        if (active) refresh(n => n + 1)
      })
    }
    return () => { active = false }
  }, [tracks, resolution])
  return useMemo(() => {
    const data = tracks.map(t => cache.get(t.file))
    return { data, revision }
  }, [tracks, revision]).data
}

export function mixPeaks(tracks, data, duration) {
  if (!duration || !data.some(Boolean)) return []
  const mix = new Float32Array(2048)
  data.forEach((entry, index) => {
    if (!entry) return
    const { peaks, duration: length } = entry
    const start = tracks[index].offsetSeconds ?? 0
    for (let i = 0; i < peaks.length; i++) {
      const bin = Math.floor((start + i * length / peaks.length) * mix.length / duration)
      if (bin < mix.length) mix[bin] = Math.max(mix[bin], peaks[i])
    }
  })
  return mix
}
