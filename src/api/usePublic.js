import { useContext, useEffect, useState } from 'react'
import { getPublic } from './public.js'
import { PublicData } from './publicData.js'

export default function usePublic(path, delay = 0, load = getPublic) {
  const initialData = useContext(PublicData)
  const [result, setResult] = useState({ path: null, data: null, error: null, loading: false })
  const [attempt, setAttempt] = useState(0)
  const hasInitial = attempt === 0 && load === getPublic && Object.hasOwn(initialData, path)
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      if (!hasInitial) setResult({ path, data: null, error: null, loading: true })
      load(path, controller.signal).then(
        (data) => { if (!controller.signal.aborted) setResult({ path, data, error: null, loading: false }) },
        (error) => { if (!controller.signal.aborted) setResult({ path, data: null, error, loading: false }) },
      )
    }, delay)
    return () => { clearTimeout(timer); controller.abort() }
  }, [path, delay, load, attempt, hasInitial])
  const initial = hasInitial
    ? { data: initialData[path], error: null, loading: false }
    : { data: null, error: null, loading: Boolean(path) }
  const current = path && result.path === path ? result : initial
  return { ...current, retry: () => setAttempt((value) => value + 1) }
}
