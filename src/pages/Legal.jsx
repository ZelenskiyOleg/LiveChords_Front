const pages = {
  privacy: {
    title: 'Конфиденциальность',
    lead: 'Публичный каталог LiveChords загружает данные с сервера.',
    body: [
      'Аккаунт и отправка пользовательских форм пока не подключены.',
      'На этой странице пока нет полной информации о порядке обработки персональных данных.',
    ],
  },
  terms: {
    title: 'Пользовательское соглашение',
    lead: 'Использование публичного каталога LiveChords.',
    body: [
      'Каталог показывает опубликованные записи, полученные из LiveChords Backend.',
      'Аккаунт и отправка пользовательских материалов пока недоступны.',
    ],
  },
}

export default function Legal({ page }) {
  const content = pages[page]

  return (
    <main className="page-container legal-page">
      <span className="eyebrow">LIVECHORDS</span>
      <h1>{content.title}</h1>
      <p className="legal-lead">{content.lead}</p>
      {content.body.map((paragraph) => (
        <p key={paragraph.slice(0, 32)}>{paragraph}</p>
      ))}
    </main>
  )
}
