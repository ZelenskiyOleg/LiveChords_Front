import { useEffect, useState } from 'react'
import { getPublic } from './public.js'

export default function usePublic(path, delay = 0, load = getPublic) {
  const [result, setResult] = useState({ path: null, data: null, error: null, loading: false })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      setResult({ path, data: null, error: null, loading: true })
      load(path, controller.signal).then(
        (data) => { if (!controller.signal.aborted) setResult({ path, data, error: null, loading: false }) },
        (error) => { if (!controller.signal.aborted) setResult({ path, data: null, error, loading: false }) },
      )
    }, delay)
    return () => { clearTimeout(timer); controller.abort() }
  }, [path, delay, load, attempt])
  const current = path && result.path === path ? result : { data: null, error: null, loading: Boolean(path) }
  return { ...current, retry: () => setAttempt((value) => value + 1) }
}
