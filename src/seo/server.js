import { songLabel } from './songLabel.js'
import { catalogPath } from '../api/public.js'
import { catalogPage, catalogPageHref, pageSize } from './pagination.js'

export const siteOrigin = 'https://livechords.ru'
const siteTitle = 'LiveChords'
const siteDescription = 'Найдите христианскую песню по названию или исполнителю. Откройте текст с аккордами и подберите удобную тональность для репетиции.'
const sitemapChunkSize = 1000
const sitemapApiLimit = 100
const sitemapChunkLimit = 50_000 - 1

const staticPages = {
  '/': ['Христианские песни прославления — тексты и аккорды', siteDescription],
  '/musics': ['Каталог христианских песен с аккордами', 'Песни для прославления и поклонения. Тексты с аккордами и смена тональности онлайн.'],
  '/artists': ['Христианские исполнители и группы', 'Авторы, исполнители и команды поклонения. Выберите исполнителя, чтобы увидеть его песни с аккордами.'],
  '/about': ['О проекте', 'Как LiveChords помогает музыкантам и командам поклонения находить песни и готовиться к репетициям.'],
  '/rights': ['Правообладателям', 'Как сообщить о нарушении прав на песню в LiveChords, какие сведения приложить и куда направить обращение.'],
  '/privacy': ['Политика конфиденциальности', 'Как LiveChords обрабатывает и защищает персональные данные.'],
  '/terms': ['Пользовательское соглашение', 'Условия использования LiveChords.'],
  '/feedback': ['Обратная связь', 'Предложите песню для каталога, сообщите об ошибке в тексте или аккордах либо задайте вопрос команде LiveChords.'],
}
const privatePages = new Set(['/account', '/editor', '/favorites', '/search'])

const entityResources = { song: 'songs', artist: 'artists', album: 'albums' }
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i

export function escapeMarkup(value) {
  return String(value).replace(/[&<>"']/g, character =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character])
}

export function embedJson(value) {
  return JSON.stringify(value).replaceAll('<', '\\u003c')
}

export function absoluteUrl(path) {
  return new URL(path, siteOrigin).href
}

export function createPublicApi(origin) {
  return async function read(path, signal = AbortSignal.timeout(3500)) {
    const response = await fetch(new URL(path, origin), {
      headers: { Accept: 'application/json' },
      redirect: 'error',
      signal,
    })
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`Public API HTTP ${response.status} for ${path.split('?')[0]}`)
    return response.json()
  }
}

function entityMetadata(kind, entity, label) {
  if (kind === 'artist') return {
    name: entity.name,
    title: `${entity.name} — песни, тексты и аккорды`,
    description: `Песни исполнителя «${entity.name}». Тексты с аккордами и подбор тональности для репетиции.`,
    image: entity.mainPhotoUrls?.[0],
    parent: '/artists',
  }

  const artist = entity.artistName ? ` — ${entity.artistName}` : ''
  const base = { name: entity.title, image: entity.coverUrl, parent: '/musics' }
  if (kind === 'album') {
    const year = entity.releaseYear ? ` (${entity.releaseYear})` : ''
    return {
      ...base,
      title: `${entity.title}${year}${artist} — песни альбома`,
      description: `Альбом «${entity.title}»${year}${artist}. Список песен, тексты и аккорды на LiveChords.`,
    }
  }

  const key = entity.musicalKey?.trim()
  const tempo = Number(entity.bpm) > 0 ? `${entity.bpm} BPM` : ''
  const facts = [
    key && `тональность ${key}`,
    tempo && `темп ${tempo}`,
    entity.timeSignature?.trim() && `размер ${entity.timeSignature.trim()}`,
  ].filter(Boolean)
  const suffix = label ? ` (${label})` : ''
  const combined = [key, tempo, entity.metadata?.releaseYear].filter(Boolean).join(', ')
  const extra = label === combined && entity.metadata?.releaseYear ? ` (${entity.metadata.releaseYear})`
    : [key, tempo, combined].includes(label) ? '' : suffix
  const sections = entity.document?.sections
  const hasChords = !Array.isArray(sections) || sections.some(section => section.lines?.some(line => line.chords?.length))
  const subject = hasChords ? 'Текст и аккорды' : 'Текст песни'
  const details = facts.length ? ` — ${facts.join(', ')}` : ''
  const transpose = key && hasChords ? ' Меняйте тональность онлайн.' : ''
  return {
    ...base,
    title: `${entity.title}${suffix}${artist} — ${subject.toLowerCase()}`,
    description: `«${entity.title}»${extra}${artist}. ${subject}${details}.${transpose}`,
  }
}

export function pageMetadata(pathname, page, kind, entity, label = '', items = []) {
  const entry = staticPages[pathname]
  const metadata = kind ? entityMetadata(kind, entity, label)
    : { name: entry[0], title: entry[0], description: entry[1] }
  const suffix = page > 1 ? ` (${page})` : ''
  metadata.title += suffix
  const names = items.slice(0, 3).map(item => item.title || item.name).filter(Boolean)
  while (names.length) {
    const preview = names.map(name => `«${name}»`).join(', ')
    if (metadata.description.length + preview.length + suffix.length < 150) {
      metadata.description += ` В подборке — ${preview}.`
      break
    }
    names.pop()
  }
  metadata.description += suffix
  const canonical = kind === 'song' && songPublicId.test(entity.publicId)
    ? absoluteUrl(`/song/${entity.publicId}`) : absoluteUrl(catalogPageHref(pathname, page))
  return { canonical, pathname, kind, ...metadata }
}

const songPublicId = /^[1-9]\d{7}$/

const notFound = { status: 404, title: 'Страница не найдена', noindex: true }
export const unavailable = { status: 503, title: 'Сервис временно недоступен', noindex: true }

export async function resolvePage(url, read) {
  const pathname = url.pathname.replace(/\/+$/, '').toLowerCase() || '/'
  const entityMatch = /^\/(song|artist|album)\/([^/]+)$/.exec(pathname)
  const [, kind, id] = entityMatch ?? []
  const staticMetadata = Object.hasOwn(staticPages, pathname) ? staticPages[pathname] : null
  const isPrivate = privatePages.has(pathname)
  if (!staticMetadata && !isPrivate && (!kind || (!uuid.test(id) && !(kind === 'song' && songPublicId.test(id))))) return notFound

  const paginated = pathname === '/musics' || pathname === '/artists' || kind === 'artist'
  if (paginated && url.searchParams.getAll('page').length > 1) return notFound
  const page = paginated ? catalogPage(url.searchParams) : 1
  if (page === null) return notFound
  const canonicalPath = catalogPageHref(pathname, page)
  if (url.pathname !== pathname || (paginated && url.searchParams.get('page') === '1')) {
    return { status: 308, location: canonicalPath }
  }

  if (isPrivate) return { status: 200, noindex: true, clientOnly: true, title: 'LiveChords' }

  const data = {}
  async function load(path) {
    const value = await read(path)
    if (value !== null) data[path] = value
    return value
  }

  let entity
  let label = ''
  let items
  if (kind) {
    entity = await load(`/api/${entityResources[kind]}/${id}`)
    if (!entity) return notFound
    if ((kind === 'song' || kind === 'album') && uuid.test(entity.artistId)) {
      const [, qualifier] = await Promise.all([
        load(`/api/artists/${entity.artistId}`).catch(() => null),
        kind === 'song' ? songLabel(entity, read) : '',
      ])
      label = qualifier
    }
  }

  const offset = (page - 1) * pageSize
  if (paginated) {
    const resource = kind === 'artist' ? `artists/${id}/songs` : pathname === '/musics' ? 'songs' : 'artists'
    const list = await load(catalogPath(resource, { offset }))
    if (list === null) throw new Error(`Missing public list: ${resource}`)
    items = list.items
    if (page > 1 && list.items.length === 0) return notFound
  }

  if (pathname === '/') await load('/api/home')

  return { status: 200, data, ...pageMetadata(pathname, page, kind, entity, label, items) }
}

export function renderHead(page) {
  const title = page.title === siteTitle ? siteTitle : `${page.title} | ${siteTitle}`
  const attr = escapeMarkup
  const tags = [`<title>${attr(title)}</title>`]
  if (page.noindex) tags.push('<meta name="robots" content="noindex">')
  if (page.canonical) {
    tags.push(
      `<meta name="description" content="${attr(page.description)}">`,
      `<link rel="canonical" href="${attr(page.canonical)}">`,
      '<meta property="og:type" content="website">',
      '<meta property="og:site_name" content="LiveChords">',
      '<meta property="og:locale" content="ru_RU">',
      `<meta property="og:title" content="${attr(title)}">`,
      `<meta property="og:description" content="${attr(page.description)}">`,
      `<meta property="og:url" content="${attr(page.canonical)}">`,
    )
    if (page.image) {
      try {
        const image = new URL(page.image, siteOrigin)
        if (image.protocol === 'https:' || image.protocol === 'http:') {
          tags.push(`<meta property="og:image" content="${attr(image.href)}">`)
        }
      } catch {
        // Некорректный адрес изображения не мешает отдавать страницу.
      }
    }
    const parent = page.parent ? [[staticPages[page.parent][0], absoluteUrl(page.parent)]] : []
    const trail = [['LiveChords', absoluteUrl('/')], ...parent, [page.name, page.canonical]]
    const structured = page.pathname === '/' ? {
      '@context': 'https://schema.org', '@type': 'WebSite', name: siteTitle, url: page.canonical,
    } : {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: trail.map(([name, item], index) => ({
        '@type': 'ListItem', position: index + 1, name, item,
      })),
    }
    tags.push(`<script type="application/ld+json">${embedJson(structured)}</script>`)
    const musicType = { song: 'MusicComposition', album: 'MusicAlbum' }[page.kind]
    if (musicType) {
      const music = { '@context': 'https://schema.org', '@type': musicType, name: page.name, url: page.canonical, description: page.description }
      tags.push(`<script type="application/ld+json">${embedJson(music)}</script>`)
    }
  }
  return tags.join('\n    ')
}

export const robots = `User-agent: *\nAllow: /\nSitemap: ${absoluteUrl('/sitemap.xml')}\n`

// A publication date, release year or sitemap generation time isn't a modification date.
function modificationDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)) return ''
  const date = new Date(value)
  const day = new Date(value.slice(0, 10))
  if (!Number.isFinite(date.getTime()) || date.getTime() > Date.now() ||
      day.toISOString().slice(0, 10) !== value.slice(0, 10)) return ''
  return value.length === 10 ? value : date.toISOString()
}

function sitemapXml(type, entries, dates = new Map()) {
  const item = type === 'sitemapindex' ? 'sitemap' : 'url'
  const lines = entries.map(url => {
    const date = dates.get(url)
    const lastmod = date ? `<lastmod>${date}</lastmod>` : ''
    return `  <${item}><loc>${escapeMarkup(url)}</loc>${lastmod}</${item}>`
  })
  return `<?xml version="1.0" encoding="UTF-8"?>\n<${type} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${lines.join('\n')}\n</${type}>\n`
}

async function sitemapList(read, resource, offset, limit) {
  const result = await read(catalogPath(resource, { limit, offset }))
  if (!Array.isArray(result?.items)) throw new Error(`Invalid data for sitemap: ${resource}`)
  return result
}

async function sitemapChunkCount(read, resource) {
  async function exists(chunk) {
    return (await sitemapList(read, resource, chunk * sitemapChunkSize, 1)).items.length > 0
  }
  if (!await exists(0)) return 0
  let low = 0
  let high = 1
  while (await exists(high)) {
    if (high >= sitemapChunkLimit) throw new Error('Sitemap limit exceeded')
    low = high
    high = Math.min(high * 2, sitemapChunkLimit)
  }
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2)
    if (await exists(middle)) low = middle
    else high = middle
  }
  return high
}

export async function generateSitemapIndex(read) {
  const counts = await Promise.all(Object.entries(entityResources).map(async ([kind, resource]) =>
    [kind, await sitemapChunkCount(read, resource)]))
  const paths = ['/sitemaps/pages.xml', ...counts.flatMap(([kind, count]) =>
    Array.from({ length: count }, (_, index) => `/sitemaps/${kind}-${index + 1}.xml`))]
  if (paths.length > 50_000) throw new Error('Sitemap index limit exceeded')
  return sitemapXml('sitemapindex', paths.map(absoluteUrl))
}

export async function generateSitemap(pathname, read) {
  if (pathname === '/sitemaps/pages.xml') {
    return sitemapXml('urlset', Object.keys(staticPages).map(absoluteUrl))
  }

  const match = /^\/sitemaps\/(song|artist|album)-([1-9]\d{0,4})\.xml$/.exec(pathname)
  if (!match) return null
  const [, kind, index] = match
  const resource = entityResources[kind]
  const start = (Number(index) - 1) * sitemapChunkSize
  const end = start + sitemapChunkSize
  const urls = new Map()

  for (let offset = start; offset < end; offset += sitemapApiLimit) {
    const { items, nextOffset } = await sitemapList(read, resource, offset, sitemapApiLimit)
    for (const { id, publicId, updatedAt } of items) {
      if (!uuid.test(id)) throw new Error(`Invalid ID for sitemap: ${resource}`)
      const slug = kind === 'song' && songPublicId.test(publicId) ? publicId : id.toLowerCase()
      const url = absoluteUrl(`/${kind}/${slug}`)
      urls.set(url, modificationDate(updatedAt) || urls.get(url))
    }
    if (nextOffset == null) break
    if (nextOffset !== offset + sitemapApiLimit) throw new Error(`Invalid pagination for sitemap: ${resource}`)
  }

  return urls.size ? sitemapXml('urlset', [...urls.keys()], urls) : null
}
