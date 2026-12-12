import { useState } from 'react'
import { Button, Link } from '@heroui/react'
import { Copy, Music2, UserRound, FileCheck2 } from 'lucide-react'
import '../styles/rights.css'

const details = [
  [Music2, 'Песня и ссылка', 'Укажите название песни, исполнителя и ссылку на страницу в LiveChords. Опишите, что нужно проверить или исправить.'],
  [UserRound, 'Ваши контакты', 'Напишите, как к вам обращаться и на какую почту ответить. Если вы представляете правообладателя, укажите его имя или название организации.'],
  [FileCheck2, 'Подтверждение прав', 'Приложите подтверждение ваших прав на произведение или полномочий представителя. Это поможет быстрее рассмотреть обращение.'],
]

const template = `Здравствуйте! Прошу проверить публикацию песни «[название]» в LiveChords.
Исполнитель — [имя или группа].
Ссылка — [адрес страницы].

[Опишите ситуацию и укажите, что нужно изменить.]

Правообладатель — [имя или организация].
Подтверждение прав или полномочий — [документ или ссылка].

[Ваше имя и почта для ответа]`

export default function Rights() {
  const [status, setStatus] = useState('')
  async function copyTemplate() {
    try {
      await navigator.clipboard.writeText(template)
      setStatus('Шаблон скопирован')
    } catch {
      setStatus('Выделите и скопируйте текст вручную')
    }
  }

  return <main className="page-container rights-page">
    <header className="rights-banner">
      <h1>Правообладателям</h1>
      <p>Мы ценим труд авторов музыки и текстов. Если вашу песню опубликовали без разрешения или неверно указали авторство, расскажите нам об этом.</p>
    </header>
    <div className="rights-columns">
      <section>
        <h2>Что указать в обращении</h2>
        {details.map(([Icon, title, text]) => <div key={title} className="rights-item">
          <Icon aria-hidden="true" size={22} />
          <div><h3>{title}</h3><p>{text}</p></div>
        </div>)}
        <p className="rights-review">На время проверки мы можем временно скрыть песню из каталога.</p>
      </section>
      <section className="rights-letter">
        <h2>Шаблон обращения</h2>
        <p className="rights-example">{template}</p>
        <Button color="primary" className="rights-copy" onPress={copyTemplate} startContent={<Copy size={17} aria-hidden="true" />}>Скопировать шаблон</Button>
        <p role="status">{status}</p>
        <p className="rights-note"><Link href="/feedback">Форма обратной связи</Link> пока работает в демонстрационном режиме. Сообщения не отправляются.</p>
      </section>
    </div>
  </main>
}
