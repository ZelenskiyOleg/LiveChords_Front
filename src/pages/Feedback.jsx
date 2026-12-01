import { useState } from 'react'

export default function Feedback() {
  const [sent, setSent] = useState(false)

  return (
    <main className="page-container editor-page">
      <div className="page-title-row">
        <div>
          <h1>Обратная связь</h1>
          <p>Сообщите об ошибке, предложите песню или задайте вопрос.</p>
        </div>
      </div>

      <div className="editor-form">
        <section className="editor-main">
          <div className="editor-fields">
            <label>
              Ваше имя<input placeholder="Например, Анна" />
            </label>
            <label>
              Email<input type="email" placeholder="you@example.com" />
            </label>
            <label>
              Тема
              <select>
                <option>Вопрос по каталогу</option>
                <option>Ошибка в тексте или аккордах</option>
                <option>Права на произведение</option>
                <option>Другое</option>
              </select>
            </label>
          </div>
          <textarea aria-label="Сообщение" placeholder="Опишите ваше обращение" />
          <div className="editor-actions">
            <button className="primary-button" type="button" onClick={() => setSent(true)}>
              Отправить
            </button>
          </div>
          {sent && <p className="field-note">Это демонстрационная версия — сообщения никуда не отправляются.</p>}
        </section>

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
