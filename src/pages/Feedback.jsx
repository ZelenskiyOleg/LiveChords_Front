import { Select, SelectItem, Button, Input, Textarea } from '@heroui/react'
import { useState } from 'react'

import { submitFeedback } from '../api/feedback.js'
import { SongPlaybackConsumer } from '../components/SongPlayback.jsx'

export default function Feedback() {
  return <SongPlaybackConsumer>
    {({ session, authLoading }) => <FeedbackForm csrfToken={session?.csrfToken} loading={authLoading} />}
  </SongPlaybackConsumer>
}

function FeedbackForm({ csrfToken, loading }) {
  const [sent, setSent] = useState(false)

  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)

  async function submit(event) {
    event.preventDefault()
    if (sending || loading) return
    const body = Object.fromEntries(new FormData(event.currentTarget))
    setSending(true)
    setError('')
    setSent(false)
    try {
      await submitFeedback(body, csrfToken)
      setVersion(previous => previous + 1)
      setSent(true)
    } catch (cause) {
      setError(cause.status === 429 ? 'Слишком много обращений. Повторите через 10 минут.'
        : cause.status === 422 ? 'Проверьте имя, email, тему и текст обращения.' : cause.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <main className="page-container editor-page">
      <div className="page-title-row">
        <div>
          <h1>Обратная связь</h1>
          <p>Сообщите об ошибке, предложите песню или задайте вопрос.</p>
        </div>
      </div>

      <div className="editor-form">
        <form key={version} className="editor-main" onSubmit={submit} onChange={() => { setSent(false); setError('') }}>
          <div className="editor-fields">
            <label>
              Ваше имя<Input name="name" maxLength={100} isRequired isDisabled={sending} classNames={{ inputWrapper: "ui-field-frame" }} aria-label="Ваше имя" placeholder="Например, Анна" />
            </label>
            <label>
              Email<Input name="email" maxLength={254} isRequired isDisabled={sending} classNames={{ inputWrapper: "ui-field-frame" }} type="email" aria-label="Email" placeholder="you@example.com" />
            </label>
            <label>
              Тема
              <Select name="subject" isRequired isDisabled={sending} aria-label="Тема" defaultSelectedKeys={["Вопрос по каталогу"]}>
                <SelectItem key="Вопрос по каталогу">Вопрос по каталогу</SelectItem>
                <SelectItem key="Ошибка в тексте или аккордах">Ошибка в тексте или аккордах</SelectItem>
                <SelectItem key="Права на произведение">Права на произведение</SelectItem>
                <SelectItem key="Другое">Другое</SelectItem>
              </Select>
            </label>
          </div>
          <Textarea name="message" maxLength={5000} isRequired isDisabled={sending} disableAutosize classNames={{ inputWrapper: "ui-field-frame" }} aria-label="Сообщение" placeholder="Опишите ваше обращение" />
          <div className="editor-actions">
            <Button data-ui-plain className="primary-button" type="submit" isLoading={sending} isDisabled={loading || sending}>
              Отправить
            </Button>
          </div>
          {error && <p role="alert">{error}</p>}
          {sent && <p className="field-note" role="status">Обращение принято.</p>}
        </form>

        <aside className="editor-settings">
          <h2>Контакты</h2>
          <p className="field-note">Ответы на обращения приходят в течение нескольких рабочих дней.</p>
          <p className="field-note">
            По вопросам прав на произведения используйте тему «Права на произведение».
          </p>
        </aside>
      </div>
    </main>
  )
}
