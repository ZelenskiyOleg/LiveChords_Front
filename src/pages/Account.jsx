import {
  Avatar, Button, Card, CardBody, Link, Tab, Tabs, User,
} from '@heroui/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ChevronRight, CircleHelp, CircleUserRound, ClipboardList, FileUp, House, LogOut, Mail, Settings, ShieldCheck } from 'lucide-react'
import { ThemeTable } from '../components/ThemeCatalog.jsx'
import { useThemeCatalog } from '../api/themes.js'
import useAuth from '../api/useAuth.js'
import { getPublic } from '../api/public.js'
import AlbumForm from '../components/AlbumForm.jsx'
import SongImportForm from '../components/SongImportForm.jsx'
import FeedbackInbox from '../components/FeedbackInbox.jsx'
import FeedbackSettings from '../components/FeedbackSettings.jsx'
import SmtpSettings from '../components/SmtpSettings.jsx'
import HomeSettings from '../components/HomeSettings.jsx'
import AccountUsers from '../components/AccountUsers.jsx'

const metricFormat = new Intl.NumberFormat('ru-RU')

function SiteSummary({ onAccessDenied }) {
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const { data, error } = result ?? {}
  const loading = result === null

  useEffect(() => {
    const controller = new AbortController()
    getPublic('/api/admin/site-summary', controller.signal).then(
      data => {
        if (!controller.signal.aborted) setResult({ data })
      },
      error => {
        if (controller.signal.aborted) return
        if (error.status === 401 || error.status === 403) {
          onAccessDenied()
          return
        }
        setResult({ error: error.status === 404
          ? 'Сводка недоступна на сервере.'
          : 'Не удалось загрузить аналитику' })
      },
    )
    return () => controller.abort()
  }, [attempt, onAccessDenied])

  const retry = () => {
    setResult(null)
    setAttempt(value => value + 1)
  }

  return (
    <section aria-label="Аналитика сайта" className="grid gap-4 py-4">
      {loading && <p role="status">Загружаем аналитику…</p>}
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <dl className="grid gap-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <dt>Опубликованные песни</dt>
              <dd className="font-semibold tabular-nums">{metricFormat.format(data.publishedSongs)}</dd>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <dt>Аккаунты онлайн</dt>
              <dd className="font-semibold tabular-nums">{metricFormat.format(data.onlineAccounts)}</dd>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <dt>Гостевые браузеры онлайн</dt>
              <dd className="font-semibold tabular-nums">{metricFormat.format(data.onlineGuests)}</dd>
            </div>
          </dl>
          <p>Активность за последние {data.activityWindowSeconds === 300 ? '5 минут' : `${metricFormat.format(data.activityWindowSeconds)} сек.`}</p>
        </>
      )}
      <Button data-ui-plain type="button" className="editor-outline-button justify-self-start" isDisabled={loading} onPress={retry}>
        {error ? 'Повторить' : 'Обновить'}
      </Button>
    </section>
  )
}

const accountSections = [
  { key: 'profile', title: 'Профиль', icon: CircleUserRound },
  { key: 'requests', title: 'Мои заявки', icon: ClipboardList },
  { key: 'settings', title: 'Настройки аккаунта', icon: Settings },
]
const adminTabs = ['themes', 'albums', 'users', 'analytics', 'feedback', 'smtp']

function accountRole(session) {
  if (!session) return 'Вход не выполнен'
  if (session.isSuperAdmin) return 'Администратор'
  if (session.canModerate) return 'Модератор'
  return session.canPrepare ? 'Редактор' : 'Пользователь'
}

export function AccountMenu({ session, active, onSelect, onLogout, loading }) {
  const name = loading ? 'Проверяем сессию…' : session?.displayName || session?.email || 'Гость'
  const items = [...accountSections]
  if (session?.canPrepare) items.push({ key: 'import', title: 'Импорт песен', icon: FileUp })
  if (session?.canModerate) items.push({ key: 'home', title: 'Главная страница', icon: House })
  if (session?.isSuperAdmin) items.push({ key: 'admin', title: 'Администрирование', icon: ShieldCheck })

  return (
    <nav className="account-sidebar account-menu" aria-label="Разделы аккаунта">
      <User
        name={name}
        description={accountRole(session)}
        classNames={{ base: 'account-menu-user', wrapper: 'account-menu-user-text', name: 'account-menu-name', description: 'account-menu-role' }}
        avatarProps={{ name, showFallback: true, className: 'account-menu-avatar' }}
      />
      <div className="account-menu-items">
        {items.map(({ key, title, icon: Icon }) => (
          <Button
            key={key}
            data-ui-plain
            type="button"
            aria-current={active === key ? 'page' : undefined}
            className={`account-menu-item${active === key ? ' is-active' : ''}`}
            onPress={() => onSelect(key)}
            startContent={<Icon size={21} aria-hidden="true" />}
          >
            <span className="account-menu-label">{title}</span>
            {active === key && <ChevronRight className="account-menu-indicator" size={17} fill="currentColor" aria-hidden="true" />}
          </Button>
        ))}
      </div>
      <div className="account-menu-bottom">
        <Link href="/feedback" className="account-menu-help"><CircleHelp size={21} aria-hidden="true" />Помощь и информация</Link>
        {session && (
          <Button data-ui-plain type="button" className="account-menu-logout" isDisabled={loading} onPress={onLogout} startContent={<LogOut size={21} aria-hidden="true" />}>
            Выйти из аккаунта
          </Button>
        )}
      </div>
    </nav>
  )
}

export function AccountProfile({ session, loading, error, onLogin, onLogout, onRefresh }) {
  const name = session?.displayName || session?.email || 'Пользователь Live ID'

  return (
    <section aria-labelledby="account-profile-title">
      <Card shadow="none" radius="lg" className="account-profile-card">
        <div className="account-profile-cover" aria-hidden="true" />
        <CardBody className="account-profile-body">
          <div className="account-profile-bar">
            <Avatar
              name={session ? name : undefined}
              showFallback
              aria-hidden="true"
              className="account-profile-avatar"
            />
            <div className="account-profile-actions">
              {session && (
                <Button
                  type="button"
                  variant="bordered"
                  isDisabled={loading}
                  startContent={<LogOut size={16} aria-hidden="true" />}
                  onPress={onLogout}
                >
                  Выйти
                </Button>
              )}
            </div>
          </div>
          <div className="account-profile-info">
            <h1 id="account-profile-title">{session ? name : 'Профиль'}</h1>
            {session ? (
              <>
                <p>{accountRole(session)}</p>
                {session.email && session.email !== name && (
                  <p className="account-profile-email"><Mail size={16} aria-hidden="true" />{session.email}</p>
                )}
              </>
            ) : loading ? (
              <p role="status">Проверяем сессию…</p>
            ) : (
              <>
                <p>Войдите через Live ID, чтобы увидеть свой профиль.</p>
                <Button color="primary" type="button" onPress={onLogin}>Войти в Live ID</Button>
              </>
            )}
            {error && <p role="alert" className="form-error">{error}</p>}
            {!loading && error && !session && (
              <Button variant="light" type="button" onPress={() => onRefresh()}>Повторить проверку</Button>
            )}
          </div>
        </CardBody>
      </Card>
    </section>
  )
}

export default function Account() {
  const [section, setSection] = useState('profile')
  const importFileRef = useRef(null)
  const { session, loading, error, login, logout, refresh } = useAuth()
  const isAdminTab = adminTabs.includes(section)
  const needsPrepare = section === 'import' || section === 'albums'
  const activeSection = (needsPrepare && !session?.canPrepare) ||
    (section === 'home' && !session?.canModerate) ||
    (isAdminTab && !session?.isSuperAdmin) ? 'profile' : section
  const menuSection = isAdminTab && activeSection === section ? 'admin' : activeSection
  const catalog = useThemeCatalog(menuSection === 'admin')

  const onAccessDenied = useCallback(() => {
    setSection(current => adminTabs.includes(current) ? 'themes' : current)
    refresh()
  }, [refresh])

  const selectSection = (key) => {
    if (key === 'import') {
      flushSync(() => setSection(key))
      importFileRef.current?.click()
      return
    }
    setSection(key === 'admin' ? 'themes' : key)
  }

  return (
    <main className="page-container workspace-page">
      <div className="workspace-layout">
        <AccountMenu session={session} active={menuSection} loading={loading} onSelect={selectSection} onLogout={logout} />
        <section className="workspace-content">
          {activeSection === 'profile' && (
            <AccountProfile
              session={session}
              loading={loading}
              error={error}
              onLogin={() => login('/account')}
              onLogout={logout}
              onRefresh={refresh}
            />
          )}
          {activeSection === 'home' && <HomeSettings session={session} />}
          {activeSection === 'settings' && (
            <div className="empty-state">
              <b>Настройки недоступны</b>
              <p>Демонстрационная версия не сохраняет параметры аккаунта.</p>
            </div>
          )}
          {session?.canPrepare && (
            <div hidden={activeSection !== 'import'}>
              <SongImportForm session={session} fileInputRef={importFileRef} />
            </div>
          )}
          {menuSection === 'admin' && (
            <div className="account-admin">
              <Tabs
                aria-label="Разделы администрирования"
                variant="underlined"
                selectedKey={activeSection}
                onSelectionChange={setSection}
                keyboardActivation="manual"
                disableAnimation
                classNames={{ base: 'account-tabs', tabList: 'account-tab-list', tab: 'account-tab', panel: 'account-admin-content' }}
              >
                <Tab key="themes" title="Темы">
                  <ThemeTable catalog={catalog} session={session} />
                </Tab>
                {session.canPrepare && (
                  <Tab key="albums" title="Альбомы">
                    <AlbumForm session={session} />
                  </Tab>
                )}
                <Tab key="users" title="Аккаунты">
                  <AccountUsers session={session} onAccessDenied={onAccessDenied} />
                </Tab>
                <Tab key="analytics" title="Аналитика">
                  <SiteSummary onAccessDenied={onAccessDenied} />
                </Tab>
                <Tab key="feedback" title="Обратная связь">
                  <FeedbackInbox session={session} onAccessDenied={onAccessDenied} />
                </Tab>
                <Tab key="smtp" title="Почта Live ID">
                  <FeedbackSettings session={session} onAccessDenied={onAccessDenied} />
                  <SmtpSettings session={session} onAccessDenied={onAccessDenied} />
                </Tab>
              </Tabs>
            </div>
          )}
          {activeSection === 'requests' && (
            <div className="empty-state">
              <b>Заявок пока нет</b>
              <p>Добавьте песню — заявка появится здесь после отправки на модерацию.</p>
              <Link href="/editor">Добавить песню</Link>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
