import { useCallback, useEffect, useRef, useState } from 'react'
import { beginLogin, endSession, getSession } from './auth.js'

export default function useAuth() {
  const requestId = useRef(0)
  const loggingOut = useRef(false)
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refresh = useCallback(async (signal) => {
    const current = ++requestId.current
    setLoading(true)
    setError('')
    try {
      const next = await getSession(signal)
      if (current === requestId.current && !signal?.aborted) setSession(next)
    } catch (cause) {
      if (current === requestId.current && cause.name !== 'AbortError') { setSession(null); setError(cause.message) }
    } finally {
      if (current === requestId.current && !signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    refresh(controller.signal)
    return () => controller.abort()
  }, [refresh])

  useEffect(() => {
    const clear = () => { requestId.current += 1; setSession(null); setLoading(false); setError('') }
    const storage = (event) => { if (event.key === 'livechords.auth.logout') clear() }
    window.addEventListener('livechords:logout', clear)
    window.addEventListener('storage', storage)
    return () => { window.removeEventListener('livechords:logout', clear); window.removeEventListener('storage', storage) }
  }, [])

  const login = useCallback((returnTo) => beginLogin(returnTo), [])
  const logout = useCallback(async () => {
    if (!session?.csrfToken || loggingOut.current) return
    loggingOut.current = true
    requestId.current += 1
    setLoading(true)
    setError('')
    try {
      const target = await endSession(session.csrfToken)
      window.dispatchEvent(new Event('livechords:logout'))
      try { window.localStorage.setItem('livechords.auth.logout', String(Date.now())) } catch { /* Выход в текущей вкладке работает без localStorage. */ }
      const url = target ? new URL(target, window.location.origin) : null
      window.location.assign(url?.origin === window.location.origin && url.pathname.startsWith('/auth/') ? url.href : '/account')
    } catch (cause) {
      setError(cause.message)
    } finally { loggingOut.current = false; setLoading(false) }
  }, [session])

  return { session, loading, error, login, logout, refresh }
}
