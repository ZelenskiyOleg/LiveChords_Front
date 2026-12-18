import { Alert, Button, Spinner } from '@heroui/react'
import { Link as RouterLink, useLocation } from 'react-router-dom'
import { catalogPageHref, pageSize } from '../seo/pagination.js'

export default function ApiState({ state, empty = false, emptyText = 'Каталог пока пуст.' }) {
  if (state.loading) return <Spinner label="Загрузка…" size="sm" />
  if (state.error) {
    return (
      <Alert color="danger" description={state.error.message}
        endContent={<Button variant="light" onPress={state.retry}>Повторить</Button>} />
    )
  }
  return empty ? <p role="status">{emptyText}</p> : null
}

export function Pagination({ offset, nextOffset, onChange, loading, hidePageLabel = false }) {
  const { pathname } = useLocation()
  const page = Math.floor(offset / pageSize) + 1
  const previous = Math.max(0, offset - pageSize)
  function buttonProps(target, disabled) {
    return onChange || disabled
      ? { type: 'button', isDisabled: disabled, onPress: () => onChange?.(target) }
      : { as: RouterLink, to: catalogPageHref(pathname, Math.floor(target / pageSize) + 1) }
  }
  return (
    <div className="pagination">
      <Button data-ui-plain aria-label="Предыдущая страница" {...buttonProps(previous, loading || offset === 0)}>‹</Button>
      <span>{hidePageLabel ? page : `Страница ${page}`}</span>
      <Button data-ui-plain aria-label="Следующая страница" {...buttonProps(nextOffset, loading || nextOffset == null)}>›</Button>
    </div>
  )
}
