import assert from 'node:assert/strict'
import test from 'node:test'
import { songLabel, songLabels } from './songLabel.js'
import { catalogPath } from '../api/public.js'
import { embedJson, generateSitemap, generateSitemapIndex, renderHead, resolvePage, robots, siteOrigin } from './server.js'

const songId = '36fe1d3f-e6fc-4a1e-a274-d95fd850b779'
const artistId = '87d8f191-0930-48c9-8126-046cbaa37c91'
const albumId = '55fe1d3f-e6fc-4a1e-a274-d95fd850b779'
const url = path => new URL(path, siteOrigin)

test('Карточка песни получает уникальные метаданные и безопасную разметку', async () => {
  const song = { id: songId, title: 'Песня </script>', artistId, artistName: 'А & Б' }
  const paths = []
  const page = await resolvePage(url(`/song/${songId}?from=catalog`), async path => {
    paths.push(path)
    if (path.includes('/songs?')) return { items: [song] }
    return path.includes('/songs/') ? song : { id: artistId, name: song.artistName }
  })
  assert.equal(page.status, 200)
  assert.equal(page.canonical, `${siteOrigin}/song/${songId}`)
  assert.deepEqual(paths, [`/api/songs/${songId}`, `/api/artists/${artistId}`, catalogPath(`artists/${artistId}/songs`, { limit: 100 })])
  assert.match(renderHead(page), /<title>Песня &lt;\/script&gt; — А &amp; Б — текст и аккорды/)
  const json = renderHead(page).match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]
  assert.equal(JSON.parse(json).itemListElement.at(-1).name, song.title)
  assert.equal(JSON.parse(embedJson(song)).title, song.title)
  assert.ok(!embedJson(song).includes('</script>'))
})

test('Ссылки по UUID и короткому коду указывают на одну каноническую страницу', async () => {
  const song = { id: songId, publicId: 58301427, title: 'Песня' }
  for (const id of [song.id, song.publicId]) {
    const page = await resolvePage(url(`/song/${id}`), async path => {
      assert.equal(path, `/api/songs/${id}`)
      return song
    })
    assert.equal(page.status, 200)
    assert.equal(page.canonical, `${siteOrigin}/song/${song.publicId}`)
  }
  assert.equal((await resolvePage(url('/song/58301428'), async () => null)).status, 404)
  const result = await generateSitemap('/sitemaps/song-1.xml', async () => ({ items: [song] }))
  assert.ok(result.includes(`<loc>${siteOrigin}/song/${song.publicId}</loc>`))
})

test('Каталог отдаёт отдельную страницу, а неверные номера возвращают 404', async () => {
  const read = async path => {
    assert.equal(path, catalogPath('songs', { offset: 24 }))
    return { items: [{ id: songId }], nextOffset: null }
  }
  const page = await resolvePage(url('/musics?page=2'), read)
  assert.equal(page.status, 200)
  assert.equal(page.canonical, `${siteOrigin}/musics?page=2`)
  assert.match(page.title, / \(2\)$/)
  assert.match(page.description, / \(2\)$/)
  assert.deepEqual(await resolvePage(url('/musics?page=1'), read), { status: 308, location: '/musics' })
  assert.equal((await resolvePage(url('/musics?page=0'), read)).status, 404)
  assert.equal((await resolvePage(url('/musics?page=99'), async () => ({ items: [] }))).status, 404)
})

test('Служебные маршруты закрыты от индексации, а неизвестные записи дают 404', async () => {
  const noRead = async () => assert.fail('API не требуется')
  assert.match(renderHead(await resolvePage(url('/search?q=test'), noRead)), /name="robots" content="noindex"/)
  assert.equal((await resolvePage(url('/unknown'), noRead)).status, 404)
  assert.equal((await resolvePage(url(`/song/${songId}`), async () => null)).status, 404)
  await assert.rejects(resolvePage(url(`/song/${songId}`), async () => { throw new Error('API unavailable') }))
})

test('Карта сайта проходит все страницы публичных списков', async () => {
  const ids = { songs: songId, artists: artistId, albums: albumId }
  const read = async path => {
    const request = url(path)
    const resource = request.pathname.split('/')[2]
    const offset = Number(request.searchParams.get('offset'))
    const limit = Number(request.searchParams.get('limit'))
    const count = resource === 'songs' ? 1001 : 1
    return {
      items: offset < count ? [{ id: ids[resource] }] : [],
      nextOffset: offset + limit < count ? offset + limit : null,
    }
  }
  const index = await generateSitemapIndex(read)
  assert.ok(index.includes('/sitemaps/song-2.xml'))
  assert.ok(!index.includes('/sitemaps/song-3.xml'))
  for (const [type, id] of [['song', songId], ['artist', artistId], ['album', albumId]]) {
    const result = await generateSitemap(`/sitemaps/${type}-1.xml`, read)
    assert.ok(result.includes(`<loc>${siteOrigin}/${type}/${id}</loc>`))
  }
  assert.ok(!(await generateSitemap('/sitemaps/pages.xml', read)).includes('/search'))
  assert.equal(await generateSitemap('/sitemaps/song-3.xml', read), null)
  assert.ok(robots.includes(`Sitemap: ${siteOrigin}/sitemap.xml`))
  await assert.rejects(generateSitemap('/sitemaps/song-1.xml', async () => ({ items: [], nextOffset: 0 })), /Invalid pagination/)
})

test('Две Аллилуйя различаются по тональности, список кэшируется и не попадает в HTML', async () => {
  const songs = [44050965, 18242515].map((publicId, i) => ({
    publicId, id: i ? albumId : songId, title: 'Аллилуйя', artistName: 'Слово Жизни Music',
    artistId, musicalKey: i ? 'G' : 'Bb', bpm: i ? 154 : 125, timeSignature: '4/4',
  }))
  let calls = 0
  const read = async path => {
    if (path.includes('/songs?')) {
      calls++
      return { items: songs }
    }
    return songs.find(song => path === `/api/songs/${song.publicId}`) ?? { id: artistId }
  }
  for (const song of songs) {
    const page = await resolvePage(url(`/song/${song.publicId}`), read)
    assert.equal(page.title, `Аллилуйя (${song.musicalKey}) — Слово Жизни Music — текст и аккорды`)
    assert.ok(page.description.includes(`тональность ${song.musicalKey}, темп ${song.bpm} BPM, размер 4/4`))
    assert.equal(page.name, song.title)
    assert.equal(Object.keys(page.data).length, 2)
    assert.ok(renderHead(page).includes(`property="og:description" content="${page.description}"`))
  }
  assert.equal(calls, 1)
})

test('Уточнение названия учитывает альбом, ключ, темп, год и редакторскую подпись', async () => {
  const song = { id: songId, artistId, title: 'Песня', musicalKey: 'G', bpm: 120, metadata: { releaseYear: 2020 } }
  const peer = { ...song, title: ' ПЕСНЯ ', id: albumId, musicalKey: 'D', bpm: 90, metadata: { releaseYear: 2018 } }
  const label = () => songLabel(song, async path => path.includes('/songs?') ? { items: [peer] } : peer)
  song.albums = [{ title: 'Первый' }]
  assert.equal(await label(), 'альбом «Первый»')
  peer.albums = song.albums
  assert.equal(await label(), 'G')
  peer.musicalKey = 'G'
  assert.equal(await label(), '120 BPM')
  peer.bpm = 120
  assert.equal(await label(), 2020)
  songLabels.set(song.id, 'Концертная запись')
  try {
    assert.equal(await label(), 'Концертная запись')
  } finally {
    songLabels.delete(song.id)
  }
  peer.title = 'Другая песня'
  assert.equal(await label(), '')
  assert.equal(await songLabel(song, async () => { throw new Error('timeout') }), 'G')
})

test('На всех списках страницы имеют разные описания, примеры и canonical', async () => {
  for (const path of ['/musics', '/artists', `/artist/${artistId}`]) {
    const read = async request => request.includes('?')
      ? { items: [{ name: request.includes('offset=24') ? 'Б' : 'А' }] } : { name: 'Группа' }
    const first = await resolvePage(url(path), read)
    const second = await resolvePage(url(path + '?page=2'), read)
    assert.match(first.description, /«А»/)
    assert.match(second.description, /«Б»\. \(2\)$/)
    assert.equal(second.title, first.title + ' (2)')
    assert.doesNotMatch(first.description, /\(1\)$/)
    assert.doesNotMatch(renderHead(second), /страница 2/i)
    if (path.startsWith('/artist/')) assert.match(second.description, /^Песни исполнителя «Группа»\./)
    assert.equal(second.canonical, siteOrigin + path + '?page=2')
    assert.notEqual(first.title, second.title)
  }
})

test('Без аккордов и музыкальных параметров нет обещания транспонирования', async () => {
  const page = await resolvePage(url('/song/12345678'), async () => ({
    title: 'Тест', document: { sections: [{ lines: [{ chords: [] }] }] },
  }))
  assert.equal(page.description, '«Тест». Текст песни.')
  assert.equal(page.title, 'Тест — текст песни')
})

test('Большой каталог проверяется через поиск по названию с точным сравнением', async () => {
  const song = { id: songId, artistId, title: 'Песня', musicalKey: 'G' }
  const paths = []
  const read = async path => {
    const params = url(path).searchParams
    paths.push(params.get('q'))
    if (!params.get('q')) return { items: [], nextOffset: 100 }
    return { items: [{ id: albumId, title: 'Песня', musicalKey: 'D' }, { title: 'Песня друга', musicalKey: 'G' }] }
  }
  assert.equal(await songLabel(song, read), 'G')
  assert.deepEqual(paths, ['', 'Песня'])
})

test('Sitemap выводит только достоверное updatedAt из списка без чтения карточек', async () => {
  for (const kind of ['song', 'album', 'artist']) {
    const xml = await generateSitemap('/sitemaps/' + kind + '-1.xml', async path => {
      assert.ok(path.startsWith('/api/' + kind + 's?'))
      return { items: [
        { id: songId, updatedAt: '2024-12-11T09:30:00+03:00' },
        { id: artistId, updatedAt: '2024-02-29' },
        { id: albumId, addedAt: '2024-01-01' },
      ] }
    })
    assert.deepEqual([...xml.matchAll(/<lastmod>(.*?)<\/lastmod>/g)].map(m => m[1]),
      ['2024-12-11T06:30:00.000Z', '2024-02-29'])
  }
  for (const updatedAt of ['2024-02-31', '2999-01-01', 'bad', null, '2024-10-10T12:00:00']) {
    const xml = await generateSitemap('/sitemaps/song-1.xml', async () => ({ items: [{ id: songId, updatedAt }] }))
    assert.doesNotMatch(xml, /lastmod/)
  }
})
