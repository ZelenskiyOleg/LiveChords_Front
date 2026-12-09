import { getSongVideoUrls } from './drafts.js'

export const MUSIC_SERVICES = [
  { key: 'yandexMusic', label: 'Яндекс Музыка', hosts: ['music.yandex.ru', 'music.yandex.com', 'music.yandex.kz', 'music.yandex.by', 'music.yandex.uz'] },
  { key: 'appleMusic', label: 'Apple Music', hosts: ['music.apple.com'] },
  { key: 'vkMusic', label: 'VK Музыка', hosts: ['music.vk.com', 'music.vk.ru', 'vk.com', 'vk.ru'] },
]

const LISTENING_SERVICES = [
  ...MUSIC_SERVICES,
  { key: 'spotify', label: 'Spotify', hosts: ['open.spotify.com'] },
]

export function isMusicLink(service, value) {
  if (typeof value !== 'string' || value.length > 2048) return false
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' && Boolean(LISTENING_SERVICES.find(item => item.key === service)?.hosts.includes(url.hostname)) && !url.username && !url.password && !url.port && url.pathname !== '/'
  } catch { return false }
}

export function buildMusicLinks(value = {}) {
  const links = {}
  for (const service of MUSIC_SERVICES) {
    const url = value?.[service.key]?.trim()
    if (!url) continue
    if (!isMusicLink(service.key, url)) throw new Error(`Укажите прямую HTTPS-ссылку на ${service.label}.`)
    links[service.key] = url
  }
  return links
}

export function getMusicServiceLinks(song = {}) {
  const links = LISTENING_SERVICES.filter(service => isMusicLink(service.key, song.musicLinks?.[service.key]))
    .map(service => ({ key: service.key, label: service.label, url: song.musicLinks[service.key].trim() }))
  const youtube = getSongVideoUrls(song).find(value => /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com|youtu\.be)\//i.test(value))
  if (youtube) links.splice(2, 0, { key: 'youtube', label: 'YouTube', url: youtube })
  return links
}
