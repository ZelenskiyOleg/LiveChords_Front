import { useEffect, useRef } from 'react'

const counter = 115089861

function send(...args) {
  try {
    window.ym?.(counter, ...args)
  } catch {
    // Blocking analytics must never interrupt playback or navigation.
  }
}

export function goal(name) {
  send('reachGoal', name)
}

export function viewGoal(url, hasCanonical) {
  if (url.pathname === '/search' && url.searchParams.get('q')?.trim()) return 'lc_search'
  if (!hasCanonical) return
  if (/^\/song\/[^/]+\/?$/.test(url.pathname)) return 'lc_song_open'
  if (/^\/artist\/[^/]+\/?$/.test(url.pathname)) return 'lc_artist_open'
}

export function useMetrika(page) {
  const previous = useRef(null)
  useEffect(() => {
    const url = new URL(window.location.href)
    url.hash = ''
    const dynamic = /^\/(?:musics|artists|(?:artist|song|album)\/[^/]+)\/?$/.test(url.pathname)
    function report() {
      if (previous.current === url.href || location.pathname + location.search !== page) return
      const referer = previous.current ?? document.referrer
      previous.current = url.href
      send('hit', url.href, { title: document.title, referer })
      const name = viewGoal(url, !!document.head.querySelector('link[rel="canonical"]'))
      if (name) goal(name)
    }

    // Dynamic pages replace the placeholder title after loading public data.
    // Observe only until the first usable title or a bounded fallback.
    if (!dynamic || document.title !== 'LiveChords') {
      report()
      return
    }
    const observer = new MutationObserver(() => {
      if (document.title !== 'LiveChords') finish()
    })
    const timer = setTimeout(finish, 4000)
    function stop() {
      observer.disconnect()
      clearTimeout(timer)
    }
    function finish() {
      stop()
      report()
    }
    observer.observe(document.head, { childList: true, subtree: true })
    return stop
  }, [page])
}
