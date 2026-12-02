export function pauseOtherAudio(current) {
  current.ownerDocument.querySelectorAll('audio').forEach(audio => {
    if (audio !== current) audio.pause()
  })
}
