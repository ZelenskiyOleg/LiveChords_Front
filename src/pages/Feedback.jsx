import FeedbackForm from '../components/FeedbackForm.jsx'
import { SongPlaybackConsumer } from '../components/SongPlayback.jsx'

export default function Feedback() {
  return (
    <main className="page-container editor-page">
      <div className="page-title-row">
        <div>
          <h1>Обратная связь</h1>
          <p>Сообщите об ошибке, предложите песню или задайте вопрос.</p>
        </div>
      </div>

      <div className="editor-form">
        <SongPlaybackConsumer>
          {({ session, authLoading }) => <FeedbackForm csrfToken={session?.csrfToken} loading={authLoading} />}
        </SongPlaybackConsumer>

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
