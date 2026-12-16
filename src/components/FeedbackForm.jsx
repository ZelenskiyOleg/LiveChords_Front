import { Alert, Form, Select, SelectItem, Button, Input, Textarea } from '@heroui/react'
import { Fragment, useState } from 'react'

import { submitFeedback } from '../api/feedback.js'
export default function FeedbackForm({ csrfToken, loading, song, onSent }) {
  const context = song ? `Песня «${song.title}» — ${window.location.origin}${window.location.pathname}\n\n` : ''
  const [sent, setSent] = useState(false)

  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)

  async function submit(event) {
    event.preventDefault()
    if (sending || loading) return
    const body = Object.fromEntries(new FormData(event.currentTarget))
    if (!body.message.trim()) {
      setError('Введите текст обращения.')
      return
    }
    body.message = context + body.message
    setSending(true)
    setError('')
    setSent(false)
    try {
      await submitFeedback(body, csrfToken)
      if (onSent) return onSent()
      setVersion(previous => previous + 1)
      setSent(true)
    } catch (cause) {
      setError(cause.status === 429 ? 'Слишком много обращений. Повторите через 10 минут.'
        : cause.status === 422 ? 'Проверьте имя, email, тему и текст обращения.' : cause.message)
    } finally {
      setSending(false)
    }
  }

  const FormRoot = song ? Form : 'form'
  const Field = song ? Fragment : 'label'
  const fieldClasses = song ? undefined : { inputWrapper: 'ui-field-frame' }

  return (
    <FormRoot key={version} className={song ? 'w-full min-w-0 gap-4' : 'editor-main'} onSubmit={submit} onChange={() => { setSent(false); setError('') }}>
      <div className={song ? 'grid w-full min-w-0 gap-4' : 'editor-fields'}>
        <Field>
          {!song && 'Ваше имя'}<Input autoFocus={Boolean(song && version)} name="name" maxLength={100} isRequired isDisabled={sending} classNames={fieldClasses} label={song ? "Ваше имя" : undefined} aria-label="Ваше имя" placeholder="Например, Анна" />
        </Field>
        <Field>
          {!song && 'Email'}<Input name="email" maxLength={254} isRequired isDisabled={sending} classNames={fieldClasses} type="email" label={song ? "Email" : undefined} aria-label="Email" placeholder="you@example.com" />
        </Field>
        <Field>
          {!song && 'Тема'}
          <Select name="subject" isRequired isDisabled={sending} label={song ? "Тема" : undefined} aria-label="Тема" defaultSelectedKeys={[song ? "Ошибка в тексте или аккордах" : "Вопрос по каталогу"]}>
            <SelectItem key="Вопрос по каталогу">Вопрос по каталогу</SelectItem>
            <SelectItem key="Ошибка в тексте или аккордах">Ошибка в тексте или аккордах</SelectItem>
            <SelectItem key="Права на произведение">Права на произведение</SelectItem>
            <SelectItem key="Другое">Другое</SelectItem>
          </Select>
        </Field>
      </div>
      <Textarea name="message" maxLength={5000 - context.length} isRequired isDisabled={sending} label={song ? 'Сообщение' : undefined} minRows={song ? 5 : undefined} disableAutosize={!song} classNames={fieldClasses} aria-label="Сообщение" placeholder="Опишите ваше обращение" />
      <div className={song ? "w-full" : "editor-actions"}>
        <Button {...(song ? { color: 'primary', fullWidth: true } : { 'data-ui-plain': true, className: 'primary-button' })} type="submit" isLoading={sending} isDisabled={loading || sending}>
          Отправить
        </Button>
      </div>
      {error && (song ? <Alert color="danger" role="alert" title={error} /> : <p role="alert">{error}</p>)}
      {sent && (song ? <Alert color="success" role="status" title="Обращение принято." /> : <p className="field-note" role="status">Обращение принято.</p>)}
    </FormRoot>
  )
}
