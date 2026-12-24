import { useCallback, useEffect, useRef, useState } from 'react'
import { beginLogin, endSession, getSession } from './auth.js'

export default function useAuth() {
  const requestId = useRef(0)
  const loggingOut = useRef(false)
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadSession = useCallback((signal) => {
    const current = ++requestId.current
    const isCurrent = () => current === requestId.current && !signal?.aborted
    return getSession(signal).then(next => {
      if (isCurrent()) setSession(next)
    }).catch(cause => {
      if (isCurrent() && cause.name !== 'AbortError') {
        setSession(null)
        setError(cause.message)
      }
    }).finally(() => {
      if (isCurrent()) setLoading(false)
    })
  }, [])

  const refresh = useCallback((signal) => {
    setLoading(true)
    setError('')
    return loadSession(signal)
  }, [loadSession])

  useEffect(() => {
    const controller = new AbortController()
    loadSession(controller.signal)
    return () => controller.abort()
  }, [loadSession])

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
