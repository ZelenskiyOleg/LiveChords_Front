import { Alert, Button, Link, Select, SelectItem, Spinner } from '@heroui/react'
import { useCallback, useEffect, useState } from 'react'
import { changeFeedbackStatus, listFeedback } from '../api/feedback.js'
import { lastPage } from '../api/catalogPages.js'
import PageNumbers from './PageNumbers.jsx'

const statuses = { new: 'Новое', in_progress: 'В работе', closed: 'Закрыто' }
const filters = { all: 'Все статусы', ...statuses }
const pageSize = 10

function FeedbackMessage({ message }) {
  const match = /^Песня «(.+)» — (https?:\/\/[^\s]+\/song\/[^\s/?#]+)\r?\n\r?\n/.exec(message)
  let songPath
  if (match && URL.canParse(match[2])) {
    const url = new URL(match[2])
    if (url.origin === window.location.origin && /^\/song\/[^/]+$/.test(url.pathname)) {
      songPath = url.pathname
    }
  }

  return (
    <>
      {songPath && (
        <Link className="mt-2 [overflow-wrap:anywhere]" href={songPath} isExternal showAnchorIcon rel="noopener noreferrer">
          Открыть песню «{match[1]}»
        </Link>
      )}
      <details className="mt-2">
        <summary className="cursor-pointer">Текст обращения</summary>
        <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{songPath ? message.slice(match[0].length) : message}</p>
      </details>
    </>
  )
}

export default function FeedbackInbox({ session, onAccessDenied }) {
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState(null)
  const [saving, setSaving] = useState(null)
  const [error, setError] = useState('')
  const key = `${filter}-${page}-${revision}`
  const current = result?.key === key ? result : null
  const countPages = useCallback(signal => lastPage(2, async number => {
    signal.throwIfAborted()
    const rows = await listFeedback(filter === 'all' ? '' : filter, (number - 1) * pageSize, 1)
    return rows.length > 0
  }), [filter])

  useEffect(() => {
    let active = true
    listFeedback(filter === 'all' ? '' : filter, (page - 1) * pageSize, pageSize + 1).then(rows => {
      if (!active) return
      if (!rows.length && page > 1) setPage(page - 1)
      else setResult({ key, rows })
    }, cause => {
      if (!active) return
      if ([401, 403].includes(cause.status)) onAccessDenied()
      setResult({ key, error: cause.message })
    })
    return () => { active = false }
  }, [key, filter, page, onAccessDenied])

  async function update(item, status) {
    if (!status || saving || item.status === status) return
    setSaving(item.id)
    setError('')
    try {
      const updated = await changeFeedbackStatus(item.id, status, session.csrfToken)
      if (filter === 'all') {
        setResult({ key, rows: current.rows.map(row => row.id === item.id ? updated : row) })
      } else setRevision(value => value + 1)
    } catch (cause) {
      if ([401, 403].includes(cause.status)) onAccessDenied()
      setError(cause.message)
    } finally {
      setSaving(null)
    }
  }

  return (
    <div className="grid min-w-0 gap-4 py-2">
      <div className="flex items-center gap-3">
        <Select className="max-w-xs" label="Статус" selectedKeys={[filter]} disallowEmptySelection
          isDisabled={!!saving} onChange={event => { setPage(1); setFilter(event.target.value); setError('') }}>
          {Object.entries(filters).map(([value, label]) => <SelectItem key={value}>{label}</SelectItem>)}
        </Select>
        <Button variant="flat" isDisabled={!current || !!saving}
          onPress={() => { setError(''); setRevision(value => value + 1) }}>Обновить</Button>
      </div>
      {!current && <Spinner label="Загрузка обращений…" />}
      {(error || current?.error) && <Alert color="danger" title={error || current.error} />}
      {current?.rows?.length === 0 && <p role="status">Обращений нет.</p>}
      {current?.rows?.slice(0, pageSize).map(item => (
        <article key={item.id} className="min-w-0 border-b border-divider pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <strong>{item.subject}</strong>
              <p>{item.name} · {item.email}</p>
              <time className="text-small text-default-500" dateTime={item.createdAt}>
                {new Date(item.createdAt).toLocaleString('ru-RU')}
              </time>
            </div>
            <Select className="max-w-48" label="Статус обращения" selectedKeys={[item.status]}
              disallowEmptySelection isDisabled={!!saving || !session.csrfToken} isLoading={saving === item.id}
              onChange={event => update(item, event.target.value)}>
              {Object.entries(statuses).map(([value, label]) => <SelectItem key={value}>{label}</SelectItem>)}
            </Select>
          </div>
          <FeedbackMessage message={item.message} />
        </article>
      ))}
      <PageNumbers key={revision} label="Страницы обращений" page={page} loadTotal={countPages}
        hasNext={current?.rows && current.rows.length > pageSize} disabled={!current || !!saving}
        onChange={value => { setError(''); setPage(value) }} />
    </div>
  )
}
