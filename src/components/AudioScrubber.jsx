import { Slider } from '@heroui/react'
/*
Адаптировано из https://github.com/elevenlabs/ui/blob/main/apps/www/registry/elevenlabs-ui/ui/waveform.tsx
MIT License

Copyright (c) 2025 Eleven Labs Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
import { useEffect, useRef, useState } from 'react'

export default function AudioScrubber({ src, currentTime = 0, duration = 0, onSeek }) {
  const canvasRef = useRef(null)
  const [data, setData] = useState([])

  useEffect(() => {
    const controller = new AbortController()
    let context
    async function loadWaveform() {
      try {
        const response = await fetch(src, { signal: controller.signal })
        if (!response.ok) return
        const bytes = await response.arrayBuffer()
        if (controller.signal.aborted) return
        context = new AudioContext()
        const buffer = await context.decodeAudioData(bytes)
        if (controller.signal.aborted) return
        const peaks = Array.from({ length: 160 }, (_, index) => {
          const start = Math.floor(index * buffer.length / 160)
          const end = Math.floor((index + 1) * buffer.length / 160)
          let peak = 0
          for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
            const samples = buffer.getChannelData(channel)
            for (let i = start; i < end; i += 1) peak = Math.max(peak, Math.abs(samples[i]))
          }
          return peak
        })
        const max = Math.max(...peaks, 0.001)
        setData(peaks.map(value => value / max))
      } catch {
        // При недоступном анализе файла перемотка остаётся рабочей.
      } finally {
        if (context && context.state !== 'closed') await context.close()
      }
    }
    loadWaveform()
    return () => { controller.abort() }
  }, [src])

  const progress = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    function draw() {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.round(rect.width * dpr)
      canvas.height = Math.round(rect.height * dpr)
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.scale(dpr, dpr)
      const count = Math.floor(rect.width / 4)
      ctx.fillStyle = getComputedStyle(canvas).color
      for (let i = 0; i < count; i += 1) {
        const value = data[Math.floor(i / count * data.length)] || 0
        const height = Math.max(3, value * rect.height * 0.8)
        ctx.globalAlpha = i / count <= progress ? 1 : 0.35
        ctx.beginPath()
        ctx.roundRect(i * 4, (rect.height - height) / 2, 2, height, 1)
        ctx.fill()
      }
    }
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    draw()
    return () => observer.disconnect()
  }, [data, progress])

  return (
    <div className="audio-scrubber">
      <canvas ref={canvasRef} aria-hidden="true" />
      <Slider className="audio-scrubber-slider" minValue={0} maxValue={duration || 1} step={0.1}
        value={progress * duration} isDisabled={!duration} label="Позиция воспроизведения" classNames={{ labelWrapper: "sr-only" }}
        getValueLabel={value => `${Math.floor(value)} из ${Math.floor(duration)} секунд`}
        onChange={value => onSeek(value)} />
    </div>
  )
}
