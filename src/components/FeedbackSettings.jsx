import { Button, Input } from '@heroui/react'
import { useEffect, useState } from 'react'
import { getFeedbackRecipient, saveFeedbackRecipient } from '../api/feedback.js'

export default function FeedbackSettings({ session, onAccessDenied }) {
  const [email, setEmail] = useState(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    getFeedbackRecipient().then(result => {
      if (active) setEmail(result.email)
    }, error => {
      if (!active) return
      if (error.status === 401 || error.status === 403) onAccessDenied()
      setNotice(error.message)
    })
    return () => { active = false }
  }, [onAccessDenied])

  async function save(event) {
    event.preventDefault()
    if (saving || !session.csrfToken) return
    setSaving(true)
    setNotice('')
    try {
      const result = await saveFeedbackRecipient(email.trim(), session.csrfToken)
      setEmail(result.email)
      setNotice('Адрес получателя сохранён.')
    } catch (error) {
      if (error.status === 401 || error.status === 403) onAccessDenied()
      setNotice(error.status === 422 ? 'Проверьте адрес получателя.' : error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="mb-6 grid max-w-lg gap-4" onSubmit={save}>
      <Input label="Получатель обращений с сайта" type="email" maxLength={254} value={email ?? ''}
        isRequired isDisabled={saving || email === null} onValueChange={value => { setEmail(value); setNotice('') }} />
      <Button type="submit" color="primary" isDisabled={email === null || !session.csrfToken || saving} isLoading={saving}>
        Сохранить получателя
      </Button>
      {notice && <p role="status">{notice}</p>}
    </form>
  )
}
