export function pauseOtherAudio(current) {
  current.ownerDocument.dispatchEvent?.(new Event('livechords:pause-multitrack'))
  current.ownerDocument.querySelectorAll('audio').forEach(audio => {
    if (audio !== current) audio.pause()
  })
}

// Привязываем все дорожки к одному отсчёту аудиоустройства, в том числе после перемотки.
export function scheduleTracks(engine, sources, from) {
  const epoch = engine.currentTime + 0.05
  for (const entry of sources) {
    const delta = entry.startAt - from
    entry.source.start(epoch + Math.max(0, delta), Math.max(0, -delta))
    entry.started = true
  }
  return epoch
}
