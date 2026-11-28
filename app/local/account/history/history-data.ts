export function recordSongView(ids: string[], id: string) {
  return [id, ...ids.filter((entry) => entry !== id)].slice(0, 100);
}
