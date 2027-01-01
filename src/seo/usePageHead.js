import { useEffect, useLayoutEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { getPublic } from '../api/public.js'
import { catalogPage } from './pagination.js'
import { pageMetadata, renderHead, resolvePage } from './server.js'
import { songLabel } from './songLabel.js'

const selector = 'title,meta[name="description"],meta[name="robots"],link[rel="canonical"],meta[property^="og:"],script[type="application/ld+json"]'
let initial = typeof document !== 'undefined' && document.getElementById('livechords-public-data')
  ? location.pathname + location.search : null

function applyHead(page) {
  const head = new DOMParser().parseFromString(renderHead(page), 'text/html').head
  document.head.querySelectorAll(selector).forEach(tag => tag.remove())
  document.head.append(...head.querySelectorAll(selector))
}

// Keep the server-rendered head on first load. Clear stale canonical and
// robots tags synchronously on navigation, even while the next API call runs.
export function useRouteHead() {
  const { pathname, search } = useLocation()
  useLayoutEffect(() => {
    if (initial === pathname + search) return
    initial = null
    applyHead({ title: 'LiveChords' })
    if (/^\/(?:musics|artists|(?:artist|song|album)\/[^/]+)\/?$/i.test(pathname)) return
    let active = true
    resolvePage(new URL(location.href), async () => null).then(page => {
      if (active && page.title) applyHead(page)
    })
    return () => { active = false }
  }, [pathname, search])
}

export function usePageHead(kind, entity, list) {
  const { pathname, search } = useLocation()
  useEffect(() => {
    if (initial === pathname + search || (kind && !entity)) return
    const paginated = !kind || kind === 'artist'
    const page = paginated ? catalogPage(new URLSearchParams(search)) : 1
    if (paginated && !list) return
    if (!page || (page > 1 && !list.items.length)) {
      applyHead({ title: 'Страница не найдена', noindex: true })
      return
    }
    const path = pathname.toLowerCase().replace(/\/$/, '')
    let active = true
    function update(label) {
      if (active) applyHead(pageMetadata(path, page, kind, entity, label, list?.items))
    }
    update('')
    if (kind === 'song') void songLabel(entity, getPublic).then(update)
    return () => { active = false }
  }, [pathname, search, kind, entity, list])
}
