import { Check, X, Pencil, Plus, RefreshCw, CirclePause, RotateCcw, Search, ChevronDown, MoreVertical } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button, Input, Select, SelectItem, Table, TableHeader, TableColumn, TableBody, TableRow, TableCell, Spinner, Dropdown, DropdownTrigger, DropdownMenu, DropdownItem, Pagination } from '@heroui/react'
import { createTheme, themeOptions, themePermissions, updateTheme } from '../api/themes.js'

export function ThemeSelect({ catalog, ids = [], onChange, disabled }) {
  const options = themeOptions(catalog.items, ids)
  return <div>
    <Select label="Темы" labelPlacement="outside" placeholder="Выберите темы" selectionMode="multiple" isMultiline listboxProps={{ escapeKeyBehavior: 'none' }}
      classNames={{ trigger: 'ui-select-trigger' }} selectedKeys={new Set(ids)} isLoading={catalog.loading} isDisabled={disabled || catalog.loading || Boolean(catalog.error)}
      onSelectionChange={keys => { if (keys !== 'all') { const next = new Set(keys); onChange([...ids.filter(id => next.has(id)), ...[...next].filter(id => !ids.includes(id))]) } }}>
      {options.map(theme => <SelectItem key={theme.id} textValue={theme.name}>{theme.name}{!theme.active && ' (неактивна)'}</SelectItem>)}
    </Select>
    {!catalog.loading && !catalog.error && !options.length && <p role="status">Справочник тем пока пуст.</p>}
    {catalog.error && <p role="alert">{catalog.error}</p>}
  </div>
}

export function ThemeManager({ catalog, session, disabled }) {
  const rights = themePermissions(session)
  const [name, setName] = useState('')
  const [editing, setEditing] = useState(null)
  const [rename, setRename] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const lock = useRef(false)
  async function save(run) {
    if (lock.current || disabled) return
    lock.current = true; setBusy(true); setError(''); setMessage('')
    try { await run() } catch (cause) { setError(cause.message) } finally { lock.current = false; setBusy(false) }
  }
  if (!rights.create) return null
  return <details className="editor-accordion">
    <summary>Управление справочником тем</summary>
    <div className="editor-accordion-content">
      <form onSubmit={event => { event.preventDefault(); void save(async () => {
        const theme = await createTheme(name, session); catalog.changed(theme); setName(''); setMessage(`Тема «${theme.name}» создана.`)
      }) }}>
        <Input label="Название новой темы" value={name} onValueChange={setName} isDisabled={busy || disabled} classNames={{ inputWrapper: 'ui-field-frame' }} />
        <Button data-ui-plain type="submit" className="editor-outline-button" isDisabled={busy || disabled || !name.trim()}>Создать тему</Button>
      </form>
      {rights.edit && <>
        <Select label="Тема для изменения" selectedKeys={editing ? new Set([editing.id]) : new Set()} isDisabled={busy || disabled || catalog.loading}
          classNames={{ trigger: 'ui-select-trigger' }} onSelectionChange={keys => {
            if (keys === 'all') return
            const theme = catalog.items.find(item => item.id === [...keys][0])
            setEditing(theme ?? null); setRename(theme?.name ?? ''); setError(''); setMessage('')
          }}>
          {catalog.items.map(theme => <SelectItem key={theme.id} textValue={theme.name}>{theme.name}{!theme.active && ' (неактивна)'}</SelectItem>)}
        </Select>
        {editing && <div>
          <Input label="Новое название темы" value={rename} onValueChange={setRename} isDisabled={busy || disabled} classNames={{ inputWrapper: 'ui-field-frame' }} />
          <Button data-ui-plain type="button" className="editor-outline-button" isDisabled={busy || disabled || !rename.trim()} onPress={() => save(async () => {
            const theme = await updateTheme(editing.id, { name: rename }, session); catalog.changed(theme); setEditing(theme); setRename(theme.name); setMessage('Название темы обновлено.')
          })}>Переименовать тему</Button>
          <Button data-ui-plain type="button" className="editor-outline-button" isDisabled={busy || disabled} onPress={() => save(async () => {
            const theme = await updateTheme(editing.id, { active: !editing.active }, session); catalog.changed(theme); setEditing(theme); setMessage(theme.active ? 'Тема активирована.' : 'Тема деактивирована. Существующие назначения сохранены.')
          })}>{editing.active ? 'Деактивировать тему' : 'Активировать тему'}</Button>
        </div>}
      </>}
      {!rights.edit && <p>Переименование и изменение активности доступны только Super Admin.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </div>
  </details>
}


const THEME_COLUMNS = [{ key: 'name', label: 'Название' }, { key: 'status', label: 'Статус' }, { key: 'actions', label: 'Действия' }]

export function ThemeTable({ catalog, session }) {
  const rights = themePermissions(session)
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [query, setQuery] = useState('')
  const [statuses, setStatuses] = useState(new Set(['active', 'inactive']))
  const [columns, setColumns] = useState(new Set(['name', 'status', 'actions']))
  const [selection, setSelection] = useState(new Set())
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(5)
  const lock = useRef(false)
  const creating = editing?.id === 'new'
  const controlsDisabled = busy || Boolean(editing)
  const filtered = catalog.items.filter(theme => theme.name.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru')) && statuses.has(theme.active ? 'active' : 'inactive'))
  const pages = Math.max(1, Math.ceil(filtered.length / perPage))
  const currentPage = Math.min(page, pages)
  const items = filtered.slice((currentPage - 1) * perPage, currentPage * perPage)
  const rows = creating ? [{ id: 'new', name: '', active: true }, ...items] : items
  const visibleColumns = THEME_COLUMNS.filter(column => columns.has(column.key))
  const selectedCount = filtered.filter(theme => selection.has(theme.id)).length
  async function run(action) {
    if (lock.current) return
    lock.current = true; setBusy(true); setError(''); setMessage('')
    try { await action() } catch (cause) { setError(cause.message) } finally { lock.current = false; setBusy(false) }
  }
  function save() {
    if (!editing) return
    void run(async () => {
      const theme = creating ? await createTheme(editing.name, session) : await updateTheme(editing.id, { name: editing.name }, session)
      catalog.changed(theme); setEditing(null); setMessage(creating ? 'Тема добавлена.' : 'Название темы сохранено.')
      if (creating) { setQuery(''); setStatuses(new Set(['active', 'inactive'])); setPage(Math.ceil((catalog.items.length + 1) / perPage)) }
    })
  }
  function cell(theme, column) {
    if (column === 'name') return editing?.id === theme.id
      ? <Input aria-label={creating ? 'Название новой темы' : `Название темы ${theme.name}`} autoFocus value={editing.name} onValueChange={name => setEditing(current => ({ ...current, name }))} isDisabled={busy} variant="bordered" radius="sm"
          onKeyDown={event => { if (busy) return; if (event.key === 'Enter') { event.preventDefault(); save() } if (event.key === 'Escape') { setEditing(null); setError('') } }} />
      : <span className="account-theme-name">{theme.name}</span>
    if (column === 'status') return <span className={`account-theme-status${theme.active ? ' is-active' : ''}`}><span aria-hidden="true" />{theme.id === 'new' ? 'Новая' : theme.active ? 'Активна' : 'Неактивна'}</span>
    return <div className="account-theme-actions">
      {editing?.id === theme.id ? <>
        <Button isIconOnly variant="light" radius="sm" color="success" aria-label="Сохранить тему" isDisabled={busy || !editing.name.trim()} onPress={save}><Check size={19} aria-hidden="true" /></Button>
        <Button isIconOnly variant="light" radius="sm" aria-label="Отменить редактирование" isDisabled={busy} onPress={() => { setEditing(null); setError('') }}><X size={19} aria-hidden="true" /></Button>
      </> : rights.edit && <Dropdown placement="bottom-end">
        <DropdownTrigger><Button isIconOnly variant="light" radius="sm" aria-label={`Действия для темы ${theme.name}`} isDisabled={controlsDisabled}><MoreVertical size={20} aria-hidden="true" /></Button></DropdownTrigger>
        <DropdownMenu aria-label={`Управление темой ${theme.name}`} onAction={key => {
          if (key === 'edit') { setEditing({ id: theme.id, name: theme.name }); setError(''); setMessage('') }
          if (key === 'toggle') void run(async () => {
            const next = await updateTheme(theme.id, { active: !theme.active }, session)
            catalog.changed(next); setMessage(next.active ? 'Тема восстановлена.' : 'Тема деактивирована. Существующие назначения сохранены.')
          })
        }}>
          <DropdownItem key="edit" startContent={<Pencil size={17} aria-hidden="true" />}>Редактировать</DropdownItem>
          <DropdownItem key="toggle" startContent={theme.active ? <CirclePause size={17} aria-hidden="true" /> : <RotateCcw size={17} aria-hidden="true" />}>{theme.active ? 'Деактивировать' : 'Восстановить'}</DropdownItem>
        </DropdownMenu>
      </Dropdown>}
    </div>
  }
  return <section className="account-themes-table" aria-label="Справочник тем">
    <div className="account-themes-toolbar">
      <Input aria-label="Поиск по названию" placeholder="Поиск по названию…" isClearable value={query} onValueChange={value => { setQuery(value); setPage(1) }} onClear={() => { setQuery(''); setPage(1) }}
        isDisabled={controlsDisabled} startContent={<Search size={19} aria-hidden="true" />} className="account-themes-search" variant="bordered" radius="sm" />
      <div className="account-themes-filters">
        <Dropdown><DropdownTrigger><Button variant="light" radius="sm" endContent={<ChevronDown size={16} aria-hidden="true" />} isDisabled={controlsDisabled}>Статус</Button></DropdownTrigger>
          <DropdownMenu aria-label="Фильтр по статусу" selectionMode="multiple" closeOnSelect={false} selectedKeys={statuses} onSelectionChange={keys => { setStatuses(keys === 'all' ? new Set(['active', 'inactive']) : new Set(keys)); setPage(1) }}>
            <DropdownItem key="active">Активные</DropdownItem><DropdownItem key="inactive">Неактивные</DropdownItem>
          </DropdownMenu>
        </Dropdown>
        <Dropdown><DropdownTrigger><Button variant="light" radius="sm" endContent={<ChevronDown size={16} aria-hidden="true" />} isDisabled={controlsDisabled}>Столбцы</Button></DropdownTrigger>
          <DropdownMenu aria-label="Видимые столбцы" selectionMode="multiple" closeOnSelect={false} disallowEmptySelection selectedKeys={columns} disabledKeys={['name', 'actions']} onSelectionChange={keys => setColumns(new Set(['name', 'actions', ...(keys === 'all' ? THEME_COLUMNS.map(column => column.key) : keys)]))}>
            {THEME_COLUMNS.map(column => <DropdownItem key={column.key}>{column.label}</DropdownItem>)}
          </DropdownMenu>
        </Dropdown>
        <Button color="primary" radius="sm" type="button" startContent={<Plus size={17} aria-hidden="true" />} isDisabled={!rights.create || controlsDisabled} onPress={() => { setEditing({ id: 'new', name: '' }); setError(''); setMessage('') }}>Добавить тему</Button>
        <Button isIconOnly variant="light" radius="sm" aria-label="Обновить темы" isDisabled={controlsDisabled || catalog.loading} onPress={catalog.refresh}><RefreshCw size={17} aria-hidden="true" /></Button>
      </div>
    </div>
    <div className="account-themes-summary">
      <span>Всего тем: {catalog.items.length}{filtered.length !== catalog.items.length && ` · Найдено: ${filtered.length}`}</span>
      <Select aria-label="Строк на странице" label="Строк на странице" labelPlacement="outside-left" selectedKeys={new Set([String(perPage)])} isDisabled={controlsDisabled} className="account-themes-page-size" variant="bordered" radius="sm" size="sm"
        onSelectionChange={keys => { const count = Number([...keys][0]); if ([5, 10, 20].includes(count)) { setPerPage(count); setPage(1) } }}>
        {[5, 10, 20].map(size => <SelectItem key={String(size)}>{String(size)}</SelectItem>)}
      </Select>
    </div>
    {catalog.error && <p role="alert" className="form-error">{catalog.error}</p>}
    <div className="account-themes-grid">
      <Table aria-label="Темы песен" removeWrapper radius="none" selectionMode="multiple" selectedKeys={selection} disabledKeys={creating ? ['new'] : []} disabledBehavior="selection"
        onSelectionChange={keys => { if (!controlsDisabled) setSelection(keys === 'all' ? new Set(filtered.map(theme => theme.id)) : new Set(keys)) }}>
        <TableHeader>{visibleColumns.map(column => <TableColumn key={column.key} align={column.key === 'actions' ? 'end' : 'start'}>{column.label}</TableColumn>)}</TableHeader>
        <TableBody emptyContent={catalog.items.length ? 'Темы не найдены.' : 'Темы пока не добавлены.'} isLoading={catalog.loading} loadingContent={<Spinner label="Загрузка тем…" />}>
          {rows.map(theme => <TableRow key={theme.id}>{visibleColumns.map(column => <TableCell key={column.key}>{cell(theme, column.key)}</TableCell>)}</TableRow>)}
        </TableBody>
      </Table>
    </div>
    <div className="account-themes-footer">
      <Pagination aria-label="Пагинация тем" variant="light" radius="sm" showControls total={pages} page={currentPage} onChange={setPage} isDisabled={controlsDisabled || catalog.loading} />
      <span>Выбрано: {selectedCount} из {filtered.length}</span>
    </div>
    {error && <p role="alert" className="form-error">{error}</p>}
    {message && <p role="status">{message}</p>}
  </section>
}
