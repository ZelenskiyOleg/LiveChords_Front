import { useEffect, useState } from 'react'
import { waveformPeaks } from './waveformPeaks.js'
import * as Waveform from './audio-ui/waveform/react'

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

export default function AudioScrubber({ src, previewPeaks, currentTime = 0, duration = 0, onSeek }) {
  const [data, setData] = useState([])

  useEffect(() => {
    if (!src) return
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
        setData(waveformPeaks(buffer, 160))
      } catch {
        // При недоступном анализе файла перемотка остаётся рабочей.
      } finally {
        if (context && context.state !== 'closed') await context.close()
      }
    }
    loadWaveform()
    return () => { controller.abort() }
  }, [src])

  const peaks = data.length ? data : (previewPeaks ?? data)
  const progress = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0

  return (
    <Waveform.Root className="audio-scrubber" duration={duration || 1} disabled={!duration}
      onPointerDownCapture={event => event.currentTarget.dataset.pointerSeek = 'true'}
      onKeyDownCapture={event => delete event.currentTarget.dataset.pointerSeek}
      onBlurCapture={event => delete event.currentTarget.dataset.pointerSeek}
      peaks={peaks} value={progress * duration} onValueChange={onSeek}>
      <Waveform.Control className="audio-ui-waveform-control" aria-label="Позиция воспроизведения"
        getAriaValueText={value => `${Math.floor(value)} из ${Math.floor(duration)} секунд`}>
        <Waveform.Canvas className="audio-ui-waveform-canvas" data-ready={peaks.length > 0}
          variant="mirror" barWidth={2} barGap={2} />
        <Waveform.Playhead className="audio-ui-waveform-playhead" />
      </Waveform.Control>
    </Waveform.Root>
  )
}
