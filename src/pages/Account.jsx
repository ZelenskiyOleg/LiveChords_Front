import { Button, Link } from '@heroui/react'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import useAuth from '../api/useAuth.js'
import SongImportForm from '../components/SongImportForm.jsx'

const tabs = ['Профиль', 'История просмотров', 'Мои заявки', 'Настройки аккаунта']

export default function Account() {
  const [tab, setTab] = useState('Профиль')
  const importFileRef = useRef(null)
  const { session, loading, error, login, logout, refresh } = useAuth()
  const accountName = session?.displayName || session?.email || 'Пользователь Live Account'

  return (
    <main className="page-container workspace-page">
      <div className="page-title-row">
        <div>
          <h1>Мой аккаунт</h1>
          <p>Управление профилем и заявками</p>
        </div>
      </div>

      <div className="workspace-layout">
        <nav className="account-sidebar" aria-label="Разделы аккаунта">
          {[...tabs, ...(session?.canPrepare ? ['Импорт песен'] : [])].map((item) => (
            <Button data-ui-plain key={item} className={tab === item ? 'active' : ''} onClick={() => {
              if (item === 'Импорт песен') {
                flushSync(() => setTab(item))
                importFileRef.current?.click()
              } else setTab(item)
            }}>
              {item}
            </Button>
          ))}
        </nav>

        <section className="workspace-content">
          {tab !== 'Импорт песен' && <h2>{tab}</h2>}
          {session?.canPrepare && <div hidden={tab !== 'Импорт песен'}><SongImportForm session={session} fileInputRef={importFileRef} /></div>}

          {tab === 'Профиль' && (
            <div className="profile-panel">
              <div className="avatar-initial">{accountName.slice(0, 1).toLocaleUpperCase('ru')}</div>
              <div>
                {loading ? (
                  <p>Проверяем сессию…</p>
                ) : session ? (
                  <>
                    <b>{accountName}</b>
                    {session.email && <p>{session.email}</p>}
                    <Button data-ui-plain className="primary-button" type="button" onClick={logout}>Выйти</Button>
                  </>
                ) : (
                  <>
                    <b>Вы не вошли</b>
                    <p>Войдите через Live Account, чтобы увидеть свой профиль.</p>
                    <Button data-ui-plain className="primary-button" type="button" onClick={() => login('/account')}>
                      Войти в Live Account
                    </Button>
                  </>
                )}
                {error && <p role="alert">{error}</p>}
                {!loading && error && !session && (
                  <Button data-ui-plain className="text-button" type="button" onClick={() => refresh()}>
                    Повторить проверку
                  </Button>
                )}
              </div>
            </div>
          )}

          {tab === 'История просмотров' && (
            <div className="empty-state">
              <b>История пуста</b>
              <p>Откройте песню, и она появится в этом разделе.</p>
              <Link href="/musics">Перейти в каталог</Link>
            </div>
          )}

          {tab === 'Мои заявки' && (
            <div className="empty-state">
              <b>Заявок пока нет</b>
              <p>Добавьте песню — заявка появится здесь после отправки на модерацию.</p>
              <Link href="/editor">Добавить песню</Link>
            </div>
          )}

          {tab === 'Настройки аккаунта' && (
            <div className="empty-state">
              <b>Настройки недоступны</b>
              <p>Демонстрационная версия не сохраняет параметры аккаунта.</p>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
