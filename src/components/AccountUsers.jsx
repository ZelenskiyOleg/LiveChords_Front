import {
  Alert, Button, Chip, Dropdown, DropdownItem, DropdownMenu, DropdownTrigger,
  Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, Select, SelectItem,
  Spinner, Table, TableBody, TableCell, TableColumn, TableHeader, TableRow,
} from '@heroui/react'
import { Ellipsis } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { request } from '../api/drafts.js'
import { lastPage } from '../api/catalogPages.js'
import PageNumbers from './PageNumbers.jsx'

const usersPath = '/api/admin/live-id/users'

function countPages(signal) {
  return lastPage(2, async page => {
    signal.throwIfAborted()
    const result = await request(`${usersPath}?page=${page}`, { fallback: 'Не удалось загрузить аккаунты' })
    return result.items.length > 0
  })
}

const roles = {
  user: 'Пользователь',
  editor: 'Редактор',
  moderator: 'Модератор',
  super_admin: 'Администратор',
}

const actions = {
  role: { title: 'Изменить роль', label: 'Сохранить роль' },
  block: {
    title: 'Заблокировать аккаунт',
    label: 'Заблокировать',
    description: 'Вход через Live ID будет заблокирован. Активные сессии аккаунта завершатся.',
    body: { action: 'setEnabled', enabled: false },
    danger: true,
  },
  unblock: {
    title: 'Разблокировать аккаунт',
    label: 'Разблокировать',
    description: 'Пользователь снова сможет войти через Live ID.',
    body: { action: 'setEnabled', enabled: true },
  },
  revoke: {
    title: 'Завершить сессии',
    label: 'Завершить сессии',
    description: 'Оставшиеся сессии заблокированного аккаунта будут завершены.',
    body: { action: 'revokeSessions' },
  },
  delete: {
    title: 'Удалить аккаунт',
    label: 'Удалить',
    description: 'Аккаунт будет удалён из Live ID. Восстановить его через этот раздел нельзя.',
    danger: true,
  },
}

function errorMessage(error) {
  switch (error.code) {
    case 'account_not_found':
      return 'Аккаунт больше недоступен. Обновите список.'
    case 'current_account_protected':
      return 'Изменения собственного аккаунта через этот раздел запрещены.'
    case 'account_operation_rejected':
      return 'Live ID отклонил изменение. Проверьте состояние профиля и настройки источника учётной записи в Keycloak.'
    case 'account_not_blocked':
      return 'Аккаунт уже разблокирован. Обновите список.'
    case 'account_sessions_not_revoked':
      return 'Аккаунт заблокирован, но Live ID не подтвердил завершение всех сессий. Повторите действие.'
    case 'live_account_unavailable':
      return 'Сервис управления аккаунтами Live ID сейчас недоступен. Проверьте состояние аккаунта перед повтором.'
    default:
      return error.message
  }
}

export default function AccountUsers({ session, onAccessDenied }) {
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [role, setRole] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const inFlight = useRef(false)

  useEffect(() => {
    let current = true
    request(`${usersPath}?page=${page}`, { fallback: 'Не удалось загрузить аккаунты' }).then(
      data => {
        if (current) setResult({ data, page, attempt })
      },
      error => {
        if (!current) return
        if (error.status === 401 || error.status === 403) onAccessDenied()
        setResult({ error: errorMessage(error), page, attempt })
      },
    )
    return () => { current = false }
  }, [page, attempt, onAccessDenied])

  function loadPage(nextPage = page) {
    setPage(nextPage)
    setAttempt(value => value + 1)
  }

  function openDialog(action, user) {
    setNotice('')
    setSaveError('')
    setRole(user.role)
    setDialog({ action, user })
  }

  function closeDialog() {
    if (inFlight.current) return
    setDialog(null)
    if (saveError) loadPage()
  }

  async function save() {
    if (!dialog || !session.csrfToken || inFlight.current) return
    const { user, action } = dialog
    const deleting = action === 'delete'
    const body = action === 'role' ? { action: 'setRole', role } : actions[action].body
    inFlight.current = true
    setSaving(true)
    setSaveError('')
    try {
      await request(`${usersPath}/${encodeURIComponent(user.id)}`, {
        method: deleting ? 'DELETE' : 'PATCH',
        csrfToken: session.csrfToken,
        fallback: 'Не удалось изменить аккаунт',
        body,
      })
      setDialog(null)
      setNotice(deleting ? 'Аккаунт удалён.' : 'Изменения сохранены.')
      if (deleting) setRevision(value => value + 1)
      loadPage(deleting && data.items.length === 1 ? Math.max(1, page - 1) : page)
    } catch (error) {
      if (error.status === 401 || error.status === 403) onAccessDenied()
      setSaveError(errorMessage(error))
    } finally {
      inFlight.current = false
      setSaving(false)
    }
  }

  const editingRole = dialog?.action === 'role'
  const operation = dialog && actions[dialog.action]
  const data = result?.page === page ? result.data : null
  const loading = result?.page !== page || result.attempt !== attempt

  if (!loading && result?.error) {
    return <Alert color="danger" title={result.error} endContent={
      <Button variant="light" onPress={() => loadPage()}>Повторить</Button>
    } />
  }

  return (
    <div className="grid min-w-0 gap-4 py-2">
      <div className="overflow-x-auto">
        <Table aria-label="Аккаунты Live ID" removeWrapper>
          <TableHeader>
            <TableColumn isRowHeader>Аккаунт</TableColumn>
            <TableColumn className="hidden sm:table-cell">Роль</TableColumn>
            <TableColumn className="hidden sm:table-cell">Статус</TableColumn>
            <TableColumn align="end">Действия</TableColumn>
          </TableHeader>
          <TableBody
            items={data?.items ?? []}
            isLoading={loading}
            loadingContent={<Spinner label="Загрузка аккаунтов…" />}
            emptyContent={page === 1 ? 'Зарегистрированных аккаунтов пока нет.' : 'На этой странице нет аккаунтов.'}
          >
            {user => {
              const status = (
                <Chip size="sm" variant="flat" color={user.enabled ? 'success' : 'default'}>
                  {user.enabled ? 'Активен' : 'Заблокирован'}
                </Chip>
              )
              return <TableRow key={user.id}>
                <TableCell>
                  <span className="block font-medium [overflow-wrap:anywhere]">{user.username}</span>
                  {user.email && <span className="block text-xs [overflow-wrap:anywhere]">{user.email}</span>}
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:hidden">
                    <span>{roles[user.role]}</span>
                    {status}
                  </div>
                </TableCell>
                <TableCell className="hidden sm:table-cell">{roles[user.role]}</TableCell>
                <TableCell className="hidden sm:table-cell">{status}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {user.isCurrentUser ? <span className="text-xs sm:text-sm">Ваш аккаунт</span> : (
                    <Dropdown>
                      <DropdownTrigger>
                        <Button isIconOnly size="sm" variant="light" aria-label={`Действия для ${user.username}`}
                          isDisabled={!session.csrfToken || loading || saving}>
                          <Ellipsis size={19} aria-hidden="true" />
                        </Button>
                      </DropdownTrigger>
                      <DropdownMenu aria-label={`Управление аккаунтом ${user.username}`} onAction={action => openDialog(action, user)}>
                        <DropdownItem key="role">Изменить роль</DropdownItem>
                        <DropdownItem key={user.enabled ? 'block' : 'unblock'}>{user.enabled ? 'Заблокировать' : 'Разблокировать'}</DropdownItem>
                        {!user.enabled && <DropdownItem key="revoke">Завершить сессии</DropdownItem>}
                        <DropdownItem key="delete" color="danger" className="text-danger">Удалить аккаунт</DropdownItem>
                      </DropdownMenu>
                    </Dropdown>
                  )}
                </TableCell>
              </TableRow>
            }}
          </TableBody>
        </Table>
      </div>
      <PageNumbers key={revision} label="Страницы списка аккаунтов" page={page} total={data?.totalPages}
        hasNext={data?.hasMore} loadTotal={countPages} disabled={loading || saving} onChange={loadPage} />
      <span className="sr-only" role="status">{notice}</span>
      {dialog && (
        <Modal isOpen placement="center" hideCloseButton isDismissable={!saving} isKeyboardDismissDisabled={saving}
          onOpenChange={open => { if (!open) closeDialog() }}>
          <ModalContent>
            <ModalHeader>{operation.title}</ModalHeader>
            <ModalBody>
              <p className="break-all font-medium">{dialog.user.username}</p>
              {editingRole ? (
                <Select label="Роль в LiveChords" selectedKeys={[role]} disallowEmptySelection
                  onChange={event => { if (event.target.value) setRole(event.target.value) }}
                  isDisabled={saving}>
                  {Object.entries(roles).map(([key, label]) => <SelectItem key={key}>{label}</SelectItem>)}
                </Select>
              ) : <p>{operation.description}</p>}
              {saveError && <Alert color="danger" title={saveError} />}
            </ModalBody>
            <ModalFooter>
              <Button variant="light" autoFocus isDisabled={saving} onPress={closeDialog}>Отмена</Button>
              <Button color={operation.danger ? 'danger' : 'primary'}
                isDisabled={editingRole && role === dialog.user.role} isLoading={saving} onPress={save}>
                {operation.label}
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      )}
    </div>
  )
}
