import { Select, SelectItem, Button, Input, Textarea } from '@heroui/react'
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

      <div className="editor-form feedback-form">
        <section className="editor-main">
          <div className="editor-fields">
            <label>
              Ваше имя<Input classNames={{ inputWrapper: "ui-field-frame" }} aria-label="Ваше имя" placeholder="Например, Анна" />
            </label>
            <label>
              Email<Input classNames={{ inputWrapper: "ui-field-frame" }} type="email" aria-label="Email" placeholder="you@example.com" />
            </label>
            <label>
              Тема
              <Select aria-label="Тема" defaultSelectedKeys={["Вопрос по каталогу"]}>
                <SelectItem key="Вопрос по каталогу">Вопрос по каталогу</SelectItem>
                <SelectItem key="Ошибка в тексте или аккордах">Ошибка в тексте или аккордах</SelectItem>
                <SelectItem key="Права на произведение">Права на произведение</SelectItem>
                <SelectItem key="Другое">Другое</SelectItem>
              </Select>
            </label>
          </div>
          <Textarea disableAutosize classNames={{ inputWrapper: "ui-field-frame" }} aria-label="Сообщение" placeholder="Опишите ваше обращение" />
          <div className="editor-actions">
            <Button data-ui-plain className="primary-button" type="button" onClick={() => setSent(true)}>
              Отправить
            </Button>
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
