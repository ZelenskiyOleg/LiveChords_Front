import assert from 'node:assert/strict'
import test from 'node:test'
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
    return path.includes('/songs/') ? song : { id: artistId, name: song.artistName }
  })
  assert.equal(page.status, 200)
  assert.equal(page.canonical, `${siteOrigin}/song/${songId}`)
  assert.deepEqual(paths, [`/api/songs/${songId}`, `/api/artists/${artistId}`])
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
  assert.match(page.title, /страница 2$/)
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
