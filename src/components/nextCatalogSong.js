export async function nextCatalogSong(songs, currentId, getDetail, signal) {
  const index = songs.findIndex(song => song.id === currentId)
  if (index < 0) return null
  for (const song of songs.slice(index + 1)) {
    if (signal.aborted) return null
    if (song.hasAudio === false || song.audioUrl === null || song.audioUrl === '') continue
    const detail = song.audioUrl === undefined ? await getDetail(song, signal) : song
    if (signal.aborted) return null
    if (detail.audioUrl) return { song, detail }
  }
  return null
}
