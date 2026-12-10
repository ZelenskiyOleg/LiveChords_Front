import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import App from './App.jsx'
import { PublicData } from './api/publicData.js'
import { createPublicApi, embedJson, generateSitemap, generateSitemapIndex, renderHead, resolvePage, robots, siteOrigin, unavailable } from './seo/server.js'

const template = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
const read = createPublicApi(process.env.LIVECHORDS_PUBLIC_API_ORIGIN || siteOrigin)

const sitemaps = new Map()
function getSitemap(pathname) {
  const now = Date.now()
  const cached = sitemaps.get(pathname)
  if (cached?.expires > now) return cached.body

  const result = pathname === '/sitemap.xml' ? generateSitemapIndex(read) : generateSitemap(pathname, read)
  const body = result.then(xml => {
    if (!xml && sitemaps.get(pathname)?.body === body) sitemaps.delete(pathname)
    return xml
  }).catch(error => {
    if (sitemaps.get(pathname)?.body === body) sitemaps.delete(pathname)
    throw error
  })
  if (sitemaps.size >= 64) sitemaps.delete(sitemaps.keys().next().value)
  sitemaps.set(pathname, { expires: now + 300_000, body })
  return body
}

function renderPage(page, url) {
  let html = template
    .replace(/\s*<meta name="description"[^>]*>/, '')
    .replace(/<title>[^<]*<\/title>/, () => renderHead(page))
  if (page.clientOnly) return html

  if (page.status === 503) {
    return html.replace('<div id="root"></div>', '<main><h1>Сервис временно недоступен</h1><p>Повторите попытку позже.</p></main>')
      .replace(/<script type="module"[^>]*><\/script>/, '')
  }

  const data = page.data ?? {}
  const location = page.status === 404 ? '/404' : url.pathname + url.search
  const body = renderToString(
    <StaticRouter location={location}>
      <PublicData.Provider value={data}>
        <App />
      </PublicData.Provider>
    </StaticRouter>,
  )
  html = html.replace('<div id="root"></div>', () => `<div id="root">${body}</div>`)
  return html.replace('</body>', () => `<script type="application/json" id="livechords-public-data">${embedJson(data)}</script></body>`)
}

function send(response, status, contentType, body, cacheControl = 'no-store') {
  response.writeHead(status, { 'Content-Type': `${contentType}; charset=utf-8`, 'Cache-Control': cacheControl })
  response.end(body)
}

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD')
    return send(response, 405, 'text/plain', 'Method Not Allowed')
  }
  let url
  try {
    url = new URL(request.url, siteOrigin)
  } catch {
    return send(response, 400, 'text/plain', 'Bad Request')
  }
  const isSitemap = url.pathname === '/sitemap.xml' || url.pathname.startsWith('/sitemaps/')
  try {
    if (url.pathname === '/robots.txt') return send(response, 200, 'text/plain', robots, 'public, max-age=3600')
    if (isSitemap) {
      const xml = await getSitemap(url.pathname)
      return xml ? send(response, 200, 'application/xml', xml, 'public, max-age=300')
        : send(response, 404, 'text/plain', 'Sitemap not found')
    }

    const page = await resolvePage(url, read)
    if (page.location) {
      response.writeHead(page.status, { Location: page.location })
      return response.end()
    }
    const html = renderPage(page, url)
    if (page.noindex) response.setHeader('X-Robots-Tag', 'noindex')
    return send(response, page.status, 'text/html', html)
  } catch (error) {
    console.error('LiveChords SSR', url.pathname, error)
    response.setHeader('Retry-After', '60')
    if (isSitemap) return send(response, 503, 'text/plain', 'Sitemap temporarily unavailable')
    return send(response, 503, 'text/html', renderPage(unavailable, url))
  }
})

server.listen(Number(process.env.LIVECHORDS_SSR_PORT || 3000), process.env.LIVECHORDS_SSR_HOST || '127.0.0.1')
