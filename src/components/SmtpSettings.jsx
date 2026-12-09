import { Alert, Button, Input, Select, SelectItem, Skeleton } from '@heroui/react'
import { useEffect, useRef, useState } from 'react'
import { request } from '../api/drafts.js'

const smtpPath = '/api/admin/live-id/smtp'

function errorText(error) {
  switch (error.code) {
    case 'smtp_host_not_allowed':
      return 'Этот SMTP-сервер отсутствует в списке разрешённых хостов.'
    case 'smtp_password_required':
      return 'Введите пароль для указанных настроек SMTP.'
    case 'invalid_smtp_settings':
      return 'Проверьте параметры SMTP и адрес отправителя.'
    case 'smtp_auth_unsupported':
      return 'Настроенный способ авторизации SMTP редактируется в Keycloak.'
    case 'live_account_unavailable':
      return 'Управление почтой Live ID недоступно. Проверьте подключение к Keycloak.'
    default:
      return error.message
  }
}

export default function SmtpSettings({ session, onAccessDenied }) {
  const [settings, setSettings] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [formKey, setFormKey] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const inFlight = useRef(false)

  useEffect(() => {
    let current = true
    request(smtpPath, { fallback: 'Не удалось загрузить настройки почты' }).then(
      result => { if (current) setSettings(result) },
      error => {
        if (!current) return
        if (error.status === 401 || error.status === 403) onAccessDenied()
        setLoadError(errorText(error))
      },
    )
    return () => { current = false }
  }, [attempt, onAccessDenied])

  async function submit(event) {
    event.preventDefault()
    if (!session.csrfToken || inFlight.current) return
    const values = new FormData(event.currentTarget)
    const password = values.get('password')
    inFlight.current = true
    setSaving(true)
    setSaved(false)
    setSaveError('')
    try {
      const updated = await request(smtpPath, {
        method: 'PUT',
        csrfToken: session.csrfToken,
        fallback: 'Не удалось сохранить настройки почты',
        body: {
          host: values.get('host'),
          port: Number(values.get('port')),
          encryption: values.get('encryption'),
          from: values.get('from'),
          username: values.get('username'),
          ...(password ? { password } : {}),
        },
      })
      setSettings(updated)
      setFormKey(value => value + 1)
      setSaved(true)
    } catch (error) {
      if (error.status === 401 || error.status === 403) onAccessDenied()
      setSaveError(errorText(error))
    } finally {
      inFlight.current = false
      setSaving(false)
    }
  }

  if (loadError) {
    return <Alert color="danger" title={loadError} endContent={
      <Button variant="light" onPress={() => { setLoadError(''); setAttempt(value => value + 1) }}>Повторить</Button>
    } />
  }
  if (!settings) {
    return <div className="grid max-w-lg gap-4" role="status" aria-label="Загрузка настроек почты">
      <Skeleton className="h-14 rounded-lg" />
      <Skeleton className="h-14 rounded-lg" />
    </div>
  }

  return (
    <form key={formKey} className="grid max-w-lg gap-4" onSubmit={submit}
      onChange={() => { setSaved(false); setSaveError('') }}>
      <Input name="host" label="SMTP-сервер" defaultValue={settings.host} maxLength={253} isRequired isDisabled={saving} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input name="port" label="Порт" type="number" min={1} max={65535} step={1}
          defaultValue={settings.port == null ? '' : String(settings.port)} isRequired isDisabled={saving} />
        <Select name="encryption" label="Шифрование" defaultSelectedKeys={settings.encryption ? [settings.encryption] : []}
          isRequired isDisabled={saving} onChange={() => { setSaved(false); setSaveError('') }}>
          <SelectItem key="starttls">STARTTLS</SelectItem>
          <SelectItem key="tls">TLS</SelectItem>
        </Select>
      </div>
      <Input name="from" label="Адрес отправителя" type="email" autoComplete="off"
        defaultValue={settings.from} maxLength={254} isRequired isDisabled={saving} />
      <Input name="username" label="Логин SMTP" autoComplete="off"
        description="Для SMTP без авторизации оставьте поле пустым."
        defaultValue={settings.username} maxLength={254} isDisabled={saving} />
      <Input name="password" label="Пароль SMTP" type="password" autoComplete="new-password" maxLength={1024}
        description={settings.passwordConfigured
          ? 'Пароль сохранён. При изменении параметров подключения или адреса отправителя введите его заново.'
          : undefined}
        isDisabled={saving} />
      {saveError && <Alert color="danger" title={saveError} />}
      {saved && <p role="status">Настройки почты сохранены.</p>}
      <div>
        <Button type="submit" color="primary" isLoading={saving} isDisabled={!session.csrfToken}>
          Сохранить настройки
        </Button>
      </div>
    </form>
  )
}
