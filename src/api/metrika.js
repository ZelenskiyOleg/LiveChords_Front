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
    function report() {
      if (previous.current === url.href || location.pathname + location.search !== page) return
      const referer = previous.current ?? document.referrer
      previous.current = url.href
      send('hit', url.href, { title: document.title, referer })
      const name = viewGoal(url, !!document.head.querySelector('link[rel="canonical"]'))
      if (name) goal(name)
    }

    return afterPageTitle(document, report)
  }, [page])
}

export function afterPageTitle(doc, report) {
  // У служебных страниц LiveChords остаётся итоговым заголовком.
  const ready = () => doc.title !== 'LiveChords' || doc.head.querySelector('meta[name="robots"][content="noindex"]')
  if (ready()) {
    report()
    return
  }
  const observer = new MutationObserver(() => {
    if (ready()) finish()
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
  observer.observe(doc.head, { childList: true, subtree: true })
  return stop
}
